import test from 'node:test';
import assert from 'node:assert/strict';
import { checkFeature, checkLimit, subscriptionState } from '../../src/domain/entitlements.js';

const now = new Date('2026-11-01T10:00:00Z');
const day = (n) => new Date(now.getTime() + n * 86_400_000).toISOString();
const school = { status: 'ACTIVE' };
const sub = (over = {}) => ({ status: 'ACTIVE', endsAt: day(10), ...over });

test('subscription states', () => {
  assert.equal(subscriptionState(null, now), 'NONE');
  assert.equal(subscriptionState(sub(), now), 'ACTIVE');
  assert.equal(subscriptionState(sub({ status: 'TRIAL' }), now), 'TRIAL');
  assert.equal(subscriptionState(sub({ endsAt: day(-2) }), now), 'GRACE');
  assert.equal(subscriptionState(sub({ endsAt: day(-4) }), now), 'EXPIRED');
  assert.equal(subscriptionState(sub({ status: 'CANCELLED' }), now), 'CANCELLED');
});

test('active school with the feature in its plan is allowed', () => {
  assert.equal(checkFeature({ school, subscription: sub(), plan: 'BASIC' }, 'attendance', now).allowed, true);
});

test('feature missing from the plan is denied with an upgrade hint', () => {
  const r = checkFeature({ school, subscription: sub(), plan: 'BASIC' }, 'examination', now);
  assert.deepEqual([r.allowed, r.reason, r.upgrade], [false, 'FEATURE_NOT_IN_PLAN', true]);
});

test('add-on unlocks a feature the plan does not include; an expired add-on does not', () => {
  const live = [{ feature: 'finance', status: 'ACTIVE', expiresAt: day(30) }];
  const dead = [{ feature: 'finance', status: 'ACTIVE', expiresAt: day(-1) }];
  assert.equal(checkFeature({ school, subscription: sub(), plan: 'BASIC', addOns: live }, 'finance', now).allowed, true);
  assert.equal(checkFeature({ school, subscription: sub(), plan: 'BASIC', addOns: dead }, 'finance', now).allowed, false);
});

test('expired subscription loses paid features (after the grace period)', () => {
  const r = checkFeature({ school, subscription: sub({ endsAt: day(-10) }), plan: 'PREMIUM' }, 'attendance', now);
  assert.deepEqual([r.allowed, r.reason], [false, 'SUBSCRIPTION_EXPIRED']);
});

test('grace period and trial still allow access', () => {
  assert.equal(checkFeature({ school, subscription: sub({ endsAt: day(-1) }), plan: 'BASIC' }, 'attendance', now).allowed, true);
  assert.equal(checkFeature({ school, subscription: sub({ status: 'TRIAL' }), plan: 'BASIC' }, 'attendance', now).allowed, true);
});

test('inactive, suspended or pending schools are always denied', () => {
  for (const status of ['INACTIVE', 'SUSPENDED', 'PENDING']) {
    const r = checkFeature({ school: { status }, subscription: sub(), plan: 'PREMIUM' }, 'attendance', now);
    assert.deepEqual([r.allowed, r.reason], [false, 'SCHOOL_INACTIVE']);
  }
  assert.equal(checkFeature({ school: null, subscription: sub(), plan: 'PREMIUM' }, 'attendance', now).allowed, false);
});

test('custom plan features (from the database) override the defaults', () => {
  const custom = { school, subscription: sub(), plan: 'CUSTOM', planFeatures: ['attendance', 'library'] };
  assert.equal(checkFeature(custom, 'library', now).allowed, true);
  assert.equal(checkFeature(custom, 'student_management', now).allowed, false);
});

test('student / teacher plan limits', () => {
  assert.equal(checkLimit(299, 300).allowed, true);
  assert.deepEqual(checkLimit(300, 300), { allowed: false, reason: 'PLAN_LIMIT_REACHED', limit: 300 });
  assert.equal(checkLimit(5000, null).allowed, true);
});
