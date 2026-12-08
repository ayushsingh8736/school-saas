import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import prisma from '../lib/prisma.js';
import { ROLE_PERMISSIONS } from '../domain/catalog.js';
import {
  generateRefreshToken,
  hashToken,
  refreshTokenExpiry,
  signAccessToken,
} from '../lib/tokens.js';
import { ApiError, asyncHandler } from '../middleware/error.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

const BCRYPT_COST = 12;
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'loginId or email is required'),
  password: z.string().min(1, 'password is required'),
});

const refreshSchema = z.object({ refreshToken: z.string().min(10) });

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, 'New password must be at least 8 characters'),
});

function publicUser(user) {
  const roleKey = user.role?.key ?? user.roleKey;
  return {
    id: user.id,
    schoolId: user.schoolId ?? null,
    school: user.school ?? null,
    role: roleKey,
    loginId: user.loginId,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    status: user.status,
    mustChangePassword: user.mustChangePassword,
    permissions: ROLE_PERMISSIONS[roleKey] ?? [],
  };
}

function clientMeta(req) {
  return {
    userAgent: (req.headers['user-agent'] || '').slice(0, 400) || null,
    ipAddress: (req.headers['x-forwarded-for']?.split(',')[0] || req.socket.remoteAddress || '').slice(0, 100) || null,
  };
}

async function issueRefreshToken(user, req) {
  const token = generateRefreshToken();
  const row = await prisma.refreshToken.create({
    data: {
      userId: user.id,
      schoolId: user.schoolId ?? null,
      tokenHash: hashToken(token),
      familyId: hashToken(generateRefreshToken()),
      expiresAt: refreshTokenExpiry(),
      ...clientMeta(req),
    },
  });
  return { token, row };
}

async function recordLogin({ user, schoolId, identifier, success, failureReason, req }) {
  try {
    await prisma.loginHistory.create({
      data: {
        userId: user?.id ?? null,
        schoolId: schoolId ?? user?.schoolId ?? null,
        loginIdAttempted: identifier,
        success,
        failureReason: failureReason ?? null,
        ...clientMeta(req),
      },
    });
  } catch (err) {
    console.error('[auth] failed to record login history', err.message);
  }
}

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { identifier, password } = loginSchema.parse(req.body);

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { loginId: { equals: identifier, mode: 'insensitive' } },
          { email: { equals: identifier, mode: 'insensitive' } },
        ],
      },
      include: { role: true, school: { select: { id: true, code: true, name: true, status: true } } },
    });

    if (!user) {
      await recordLogin({ identifier, success: false, failureReason: 'USER_NOT_FOUND', req });
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid login ID/email or password');
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      await recordLogin({ user, identifier, success: false, failureReason: 'LOCKED', req });
      throw new ApiError(423, 'ACCOUNT_LOCKED', 'Account is temporarily locked. Try again later.');
    }

    if (user.status !== 'ACTIVE') {
      await recordLogin({ user, identifier, success: false, failureReason: 'INACTIVE', req });
      throw new ApiError(403, 'ACCOUNT_INACTIVE', 'This account is not active');
    }

    if (user.mustChangePassword && user.tempPasswordExpiresAt && user.tempPasswordExpiresAt < new Date()) {
      await recordLogin({ user, identifier, success: false, failureReason: 'TEMP_PASSWORD_EXPIRED', req });
      throw new ApiError(403, 'TEMP_PASSWORD_EXPIRED', 'Temporary password has expired; ask an admin to reset it');
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      const attempts = user.failedLoginAttempts + 1;
      const lock = attempts >= MAX_FAILED_ATTEMPTS;
      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: attempts,
          lockedUntil: lock ? new Date(Date.now() + LOCK_MINUTES * 60 * 1000) : null,
        },
      });
      await recordLogin({ user, identifier, success: false, failureReason: lock ? 'LOCKED_OUT' : 'BAD_PASSWORD', req });
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid login ID/email or password');
    }

    const accessToken = signAccessToken(user);
    const { token: refreshToken } = await issueRefreshToken(user, req);

    await prisma.user.update({
      where: { id: user.id },
      data: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date() },
    });
    await recordLogin({ user, identifier, success: true, req });

    res.json({ accessToken, refreshToken, user: publicUser(user) });
  }),
);

router.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const { refreshToken } = refreshSchema.parse(req.body);
    const tokenHash = hashToken(refreshToken);

    const row = await prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: { include: { role: true, school: { select: { id: true, code: true, name: true, status: true } } } } },
    });

    if (!row) throw new ApiError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token is invalid');

    if (row.revokedAt) {
      // Reuse of a rotated token: revoke the whole family (theft detection).
      await prisma.refreshToken.updateMany({
        where: { familyId: row.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new ApiError(401, 'REFRESH_TOKEN_REUSED', 'Refresh token has already been used');
    }

    if (row.expiresAt < new Date()) {
      throw new ApiError(401, 'REFRESH_TOKEN_EXPIRED', 'Refresh token has expired');
    }

    if (!row.user || row.user.status !== 'ACTIVE') {
      throw new ApiError(403, 'ACCOUNT_INACTIVE', 'Account is not active');
    }

    const newToken = generateRefreshToken();
    const newHash = hashToken(newToken);

    const created = await prisma.refreshToken.create({
      data: {
        userId: row.userId,
        schoolId: row.schoolId,
        tokenHash: newHash,
        familyId: row.familyId,
        expiresAt: refreshTokenExpiry(),
        ...clientMeta(req),
      },
    });

    await prisma.refreshToken.update({
      where: { id: row.id },
      data: { revokedAt: new Date(), replacedById: created.id },
    });

    const accessToken = signAccessToken(row.user);
    res.json({ accessToken, refreshToken: newToken, user: publicUser(row.user) });
  }),
);

router.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const parsed = refreshSchema.safeParse(req.body);
    if (parsed.success) {
      await prisma.refreshToken.updateMany({
        where: { tokenHash: hashToken(parsed.data.refreshToken), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    res.json({ ok: true });
  }),
);

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

router.post(
  '/change-password',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);

    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: { role: true, school: { select: { id: true, code: true, name: true, status: true } } },
    });
    if (!user) throw new ApiError(404, 'NOT_FOUND', 'User not found');

    const ok = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!ok) throw new ApiError(400, 'INVALID_PASSWORD', 'Current password is incorrect');

    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_COST);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        mustChangePassword: false,
        tempPasswordExpiresAt: null,
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    });

    // Rotate all sessions after a password change.
    await prisma.refreshToken.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    const accessToken = signAccessToken(user);
    const { token: refreshToken } = await issueRefreshToken(user, req);

    user.mustChangePassword = false;
    res.json({ accessToken, refreshToken, user: publicUser(user) });
  }),
);

export default router;
