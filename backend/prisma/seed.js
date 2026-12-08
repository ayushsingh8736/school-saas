// Idempotent database seed for Phase 2.
// Reads the single source of truth in src/domain/catalog.js so the database
// cannot drift from the domain rules. Safe to run repeatedly.
//
// Usage (from backend/):  npm run db:seed
import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import {
  ADDONS,
  ALL_ROLES,
  DEFAULT_PLANS,
  ROLES,
  ROLE_PERMISSIONS,
} from '../src/domain/catalog.js';

const prisma = new PrismaClient();

const BCRYPT_COST = 12;
const PLATFORM_ADMIN_LOGIN_ID = 'PLATFORM-ADMIN-0001';

function label(key) {
  return key
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

function permissionCatalog() {
  const keys = new Set();
  for (const permissions of Object.values(ROLE_PERMISSIONS)) {
    for (const key of permissions) keys.add(key);
  }
  return [...keys].sort();
}

async function seedPermissions() {
  const keys = permissionCatalog();
  for (const key of keys) {
    const [module, action] = key.split(':');
    await prisma.permission.upsert({
      where: { key },
      update: { module, action },
      create: { key, module, action },
    });
  }
  console.log(`[seed] Permissions ensured: ${keys.length}`);
  return keys;
}

async function seedRoles() {
  const roles = {};
  for (const key of ALL_ROLES) {
    roles[key] = await prisma.role.upsert({
      where: { key },
      update: {
        name: label(key),
        isTenantRole: key !== ROLES.PLATFORM_ADMIN,
      },
      create: {
        key,
        name: label(key),
        isTenantRole: key !== ROLES.PLATFORM_ADMIN,
      },
    });
  }
  console.log(`[seed] Roles ensured: ${ALL_ROLES.length}`);
  return roles;
}

async function seedRolePermissions(roles, permissionKeys) {
  const permissions = await prisma.permission.findMany({
    where: { key: { in: permissionKeys } },
    select: { id: true, key: true },
  });
  const idByKey = new Map(permissions.map((p) => [p.key, p.id]));

  for (const roleKey of ALL_ROLES) {
    const role = roles[roleKey];
    const desiredKeys = ROLE_PERMISSIONS[roleKey];
    const desiredIds = desiredKeys.map((key) => {
      const id = idByKey.get(key);
      if (!id) throw new Error(`Permission not seeded: ${key}`);
      return id;
    });

    for (const permissionId of desiredIds) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId } },
        update: {},
        create: { roleId: role.id, permissionId },
      });
    }
  }
  console.log('[seed] Role permissions ensured');
}

async function seedPlans() {
  const planKeys = Object.keys(DEFAULT_PLANS);
  for (const [index, key] of planKeys.entries()) {
    const plan = await prisma.plan.upsert({
      where: { key },
      // Preserve Platform Admin edits (name, price, limits, active flag) on re-run.
      update: {},
      create: {
        key,
        name: label(key),
        description: `${label(key)} plan`,
        currency: 'INR',
        isActive: true,
        sortOrder: index,
      },
    });

    for (const featureKey of DEFAULT_PLANS[key].features) {
      await prisma.planFeature.upsert({
        where: { planId_featureKey: { planId: plan.id, featureKey } },
        update: {},
        create: { planId: plan.id, featureKey },
      });
    }
  }
  console.log(`[seed] Plans ensured: ${planKeys.join(', ')}`);
}

async function seedAddOns() {
  const entries = Object.entries(ADDONS);
  for (const [index, [key, featureKey]] of entries.entries()) {
    await prisma.addOn.upsert({
      where: { key },
      // Keep display/pricing edits; only the catalog-owned feature mapping is refreshed.
      update: { featureKey },
      create: {
        key,
        name: label(key),
        description: `${label(key)} add-on`,
        featureKey,
        currency: 'INR',
        isActive: true,
        sortOrder: index,
      },
    });
  }
  console.log(`[seed] Add-ons ensured: ${entries.length}`);
}

async function bootstrapPlatformAdmin(roles) {
  const email = process.env.PLATFORM_ADMIN_EMAIL?.trim();
  if (!email) {
    console.log('[seed] PLATFORM_ADMIN_EMAIL not set; skipping platform admin bootstrap.');
    return;
  }

  const isProduction = process.env.NODE_ENV === 'production';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('PLATFORM_ADMIN_EMAIL must be a valid email address.');
  }
  if (isProduction && /@example\.(com|org|net)$/i.test(email)) {
    throw new Error('Refusing to bootstrap a platform admin with an example.com email in production.');
  }

  const role = roles[ROLES.PLATFORM_ADMIN];
  if (!role) throw new Error('PLATFORM_ADMIN role was not seeded');

  const existing = await prisma.user.findFirst({
    where: { OR: [{ loginId: PLATFORM_ADMIN_LOGIN_ID }, { schoolId: null, email }] },
    select: { id: true, email: true, loginId: true },
  });
  if (existing) {
    console.log(`[seed] Platform admin already exists (${existing.email ?? existing.loginId}); unchanged.`);
    return;
  }

  const providedPassword = process.env.PLATFORM_ADMIN_PASSWORD;
  let password = providedPassword;
  let generated = false;

  if (!password) {
    if (isProduction) {
      throw new Error('PLATFORM_ADMIN_PASSWORD is required when NODE_ENV=production.');
    }
    password = randomBytes(18).toString('base64url');
    generated = true;
  } else if (password.length < 12) {
    throw new Error('PLATFORM_ADMIN_PASSWORD must be at least 12 characters.');
  }

  const name = process.env.PLATFORM_ADMIN_NAME?.trim() || 'Platform Admin';
  const [firstName, ...rest] = name.split(/\s+/);
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

  const admin = await prisma.user.create({
    data: {
      schoolId: null,
      roleId: role.id,
      loginId: PLATFORM_ADMIN_LOGIN_ID,
      email,
      passwordHash,
      firstName,
      lastName: rest.join(' ') || 'Admin',
      status: 'ACTIVE',
      // Force a private password on first login. No short expiry on the bootstrap
      // credential so the owner cannot be locked out before first use.
      mustChangePassword: true,
      tempPasswordExpiresAt: null,
    },
  });

  console.log(`[seed] Created platform admin ${admin.email} (loginId: ${admin.loginId}).`);
  if (generated) {
    console.log('============================================================');
    console.log(' ONE-TIME PLATFORM ADMIN PASSWORD (shown once, store safely)');
    console.log(` ${password}`);
    console.log('============================================================');
  } else {
    console.log('[seed] Password was taken from PLATFORM_ADMIN_PASSWORD.');
  }
}

async function main() {
  console.log('[seed] Starting Phase 2 seed...');
  const permissionKeys = await seedPermissions();
  const roles = await seedRoles();
  await seedRolePermissions(roles, permissionKeys);
  await seedPlans();
  await seedAddOns();
  await bootstrapPlatformAdmin(roles);
  console.log('[seed] Done.');
}

main()
  .catch((error) => {
    console.error('[seed] Failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

