import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import prisma from '../lib/prisma.js';
import { ROLES } from '../domain/catalog.js';
import { nextSequence } from '../lib/sequence.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { ApiError, asyncHandler } from '../middleware/error.js';

const router = Router();
const BCRYPT_COST = 12;
const TRIAL_DAYS = 14;

const createSchoolSchema = z.object({
  name: z.string().trim().min(2),
  code: z
    .string()
    .trim()
    .min(2, 'School code must be at least 2 characters')
    .max(12)
    .transform((v) => v.toUpperCase().replace(/[^A-Z0-9]/g, '')),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().trim().optional().or(z.literal('')),
  city: z.string().trim().optional().or(z.literal('')),
  state: z.string().trim().optional().or(z.literal('')),
  admin: z.object({
    firstName: z.string().trim().min(1),
    lastName: z.string().trim().min(1),
    email: z.string().email(),
    password: z.string().min(8, 'Admin password must be at least 8 characters'),
  }),
});

router.use(requireAuth, requireRole(ROLES.PLATFORM_ADMIN));

router.get(
  '/schools',
  asyncHandler(async (req, res) => {
    const schools = await prisma.school.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { users: true, students: true, teachers: true, departments: true } },
        subscriptions: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: { plan: { select: { key: true, name: true } } },
        },
      },
    });

    res.json({
      data: schools.map((s) => ({
        id: s.id,
        code: s.code,
        name: s.name,
        email: s.email,
        city: s.city,
        state: s.state,
        status: s.status,
        createdAt: s.createdAt,
        counts: s._count,
        subscription: s.subscriptions[0]
          ? {
              status: s.subscriptions[0].status,
              endsAt: s.subscriptions[0].endsAt,
              plan: s.subscriptions[0].plan,
            }
          : null,
      })),
    });
  }),
);

router.post(
  '/schools',
  asyncHandler(async (req, res) => {
    const input = createSchoolSchema.parse(req.body);
    if (!input.code) throw new ApiError(422, 'VALIDATION_ERROR', 'School code is required');

    const existing = await prisma.school.findUnique({ where: { code: input.code } });
    if (existing) throw new ApiError(409, 'DUPLICATE', `School code "${input.code}" is already in use`);

    const schoolAdminRole = await prisma.role.findUnique({ where: { key: ROLES.SCHOOL_ADMIN } });
    const plan = await prisma.plan.findUnique({ where: { key: 'BASIC' } });
    if (!schoolAdminRole) throw new ApiError(500, 'SEED_MISSING', 'SCHOOL_ADMIN role is not seeded');
    if (!plan) throw new ApiError(500, 'SEED_MISSING', 'BASIC plan is not seeded');

    const passwordHash = await bcrypt.hash(input.admin.password, BCRYPT_COST);

    const result = await prisma.$transaction(async (tx) => {
      const school = await tx.school.create({
        data: {
          code: input.code,
          name: input.name,
          email: input.email || null,
          phone: input.phone || null,
          city: input.city || null,
          state: input.state || null,
          status: 'ACTIVE',
        },
      });

      const seq = await nextSequence(tx, school.id, 'ADM', 'ADM');
      const loginId = `${school.code}-ADM-${seq.number}`;

      const admin = await tx.user.create({
        data: {
          schoolId: school.id,
          roleId: schoolAdminRole.id,
          loginId,
          email: input.admin.email,
          passwordHash,
          firstName: input.admin.firstName,
          lastName: input.admin.lastName,
          status: 'ACTIVE',
          mustChangePassword: false,
        },
      });

      const endsAt = new Date(Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000);
      await tx.subscription.create({
        data: {
          schoolId: school.id,
          planId: plan.id,
          status: 'TRIAL',
          startsAt: new Date(),
          endsAt,
          trialEndsAt: endsAt,
        },
      });

      return { school, admin };
    });

    res.status(201).json({
      school: {
        id: result.school.id,
        code: result.school.code,
        name: result.school.name,
        status: result.school.status,
      },
      admin: { loginId: result.admin.loginId, email: result.admin.email },
    });
  }),
);

export default router;
