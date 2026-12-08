import test from 'node:test';
import assert from 'node:assert/strict';
import { ADDONS, ALL_ROLES, DEFAULT_PLANS, FEATURES, MODULE_FEATURE, ROLES, ROLE_PERMISSIONS, TENANT_ROLES, can } from '../../src/domain/catalog.js';

test('exactly the 9 roles from the specification exist', () => {
  assert.equal(ALL_ROLES.length, 9);
  assert.equal(TENANT_ROLES.length, 8);
  assert.ok(!TENANT_ROLES.includes(ROLES.PLATFORM_ADMIN));
});

test('every role has permissions and every permission is well-formed', () => {
  for (const role of ALL_ROLES) {
    const perms = ROLE_PERMISSIONS[role];
    assert.ok(perms && perms.length > 0, `${role} has no permissions`);
    assert.equal(new Set(perms).size, perms.length, `${role} has duplicate permissions`);
    for (const p of perms) assert.match(p, /^[a-z_]+:[a-z_]+$/, `bad permission ${p}`);
  }
});

test('plans are nested: BASIC is inside STANDARD is inside PREMIUM, all keys are valid', () => {
  const { BASIC, STANDARD, PREMIUM } = DEFAULT_PLANS;
  for (const f of BASIC.features) assert.ok(STANDARD.features.includes(f), `${f} missing from STANDARD`);
  for (const f of STANDARD.features) assert.ok(PREMIUM.features.includes(f), `${f} missing from PREMIUM`);
  for (const plan of Object.values(DEFAULT_PLANS)) for (const f of plan.features) assert.ok(FEATURES.includes(f), `unknown feature ${f}`);
  assert.ok(!BASIC.features.includes('examination') && STANDARD.features.includes('examination'));
  assert.ok(!STANDARD.features.includes('finance') && PREMIUM.features.includes('finance'));
});

test('add-ons and module mapping only reference known features', () => {
  for (const f of Object.values(ADDONS)) assert.ok(FEATURES.includes(f), `add-on feature ${f} unknown`);
  for (const f of Object.values(MODULE_FEATURE)) assert.ok(FEATURES.includes(f), `module feature ${f} unknown`);
});

test('tenant isolation by design: Platform Admin cannot read student, attendance, marks or fee data', () => {
  for (const p of ['student:read', 'attendance:read', 'marks:read', 'result:read', 'student_fee:read', 'teacher:read']) {
    assert.equal(can(ROLES.PLATFORM_ADMIN, p), false, `PLATFORM_ADMIN must not have ${p}`);
  }
  assert.equal(can(ROLES.PLATFORM_ADMIN, 'school:create'), true);
});

test('separation of duties', () => {
  assert.equal(can(ROLES.ACCOUNTANT, 'attendance:mark'), false);
  assert.equal(can(ROLES.ACCOUNTANT, 'marks:enter'), false);
  assert.equal(can(ROLES.TEACHER, 'fee_payment:create'), false);
  assert.equal(can(ROLES.TEACHER, 'result:publish'), false);
  assert.equal(can(ROLES.ACADEMIC_COORDINATOR, 'result:publish'), false);
  assert.equal(can(ROLES.SCHOOL_ADMIN, 'result:publish'), true);
  assert.equal(can(ROLES.TEACHER, 'attendance:mark'), true);
  assert.equal(can(ROLES.ATTENDANCE_OPERATOR, 'marks:enter'), false);
});

test('students and parents only get own/child scoped modules', () => {
  for (const p of ROLE_PERMISSIONS.STUDENT) assert.match(p, /^(own_|notice:)/, `STUDENT permission ${p} is not own-scoped`);
  for (const p of ROLE_PERMISSIONS.PARENT) assert.match(p, /^(child_|notice:)/, `PARENT permission ${p} is not child-scoped`);
});

test('unknown role or permission is denied', () => {
  assert.equal(can('HACKER', 'school:read'), false);
  assert.equal(can(ROLES.SCHOOL_ADMIN, 'school:delete'), false);
});
