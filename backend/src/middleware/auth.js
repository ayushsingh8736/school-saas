import prisma from '../lib/prisma.js';
import { verifyAccessToken } from '../lib/tokens.js';
import { ROLE_PERMISSIONS } from '../domain/catalog.js';
import { ApiError, asyncHandler } from './error.js';

export const requireAuth = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw new ApiError(401, 'UNAUTHENTICATED', 'Missing bearer token');
  }

  let decoded;
  try {
    decoded = verifyAccessToken(token);
  } catch {
    throw new ApiError(401, 'INVALID_TOKEN', 'Access token is invalid or expired');
  }

  const user = await prisma.user.findUnique({
    where: { id: decoded.sub },
    include: {
      role: true,
      school: { select: { id: true, code: true, name: true, status: true } },
      teacher: { select: { id: true } },
      student: { select: { id: true } },
    },
  });

  if (!user) throw new ApiError(401, 'UNAUTHENTICATED', 'User no longer exists');
  if (user.status !== 'ACTIVE') throw new ApiError(403, 'ACCOUNT_INACTIVE', 'Account is not active');
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    throw new ApiError(423, 'ACCOUNT_LOCKED', 'Account is temporarily locked');
  }

  req.user = {
    id: user.id,
    schoolId: user.schoolId,
    school: user.school,
    role: user.role.key,
    roleKey: user.role.key,
    loginId: user.loginId,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    status: user.status,
    mustChangePassword: user.mustChangePassword,
    permissions: ROLE_PERMISSIONS[user.role.key] ?? [],
    teacherId: user.teacher?.id ?? null,
    studentId: user.student?.id ?? null,
  };

  next();
});
