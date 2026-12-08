// Decides whether a school may use a feature RIGHT NOW. Pure function: no database, no clock of its own.
// The API middleware (Phase 3) loads the school, its subscription and add-ons, then calls this.
import { DEFAULT_PLANS } from './catalog.js';

export const DEFAULT_GRACE_DAYS = 3;
const DAY = 86_400_000;
const toDate = (v) => (v ? new Date(v) : null);

// ACTIVE | TRIAL | GRACE | EXPIRED | CANCELLED | NONE
export function subscriptionState(subscription, now = new Date(), graceDays = DEFAULT_GRACE_DAYS) {
  if (!subscription) return 'NONE';
  if (subscription.status === 'CANCELLED') return 'CANCELLED';
  const end = toDate(subscription.endsAt);
  if (!end) return 'EXPIRED';
  if (now <= end) return subscription.status === 'TRIAL' ? 'TRIAL' : 'ACTIVE';
  return now - end <= graceDays * DAY ? 'GRACE' : 'EXPIRED';
}

export function activeAddOnFeatures(addOns = [], now = new Date()) {
  return addOns
    .filter((a) => a.status === 'ACTIVE' && (!a.expiresAt || toDate(a.expiresAt) >= now))
    .map((a) => a.feature);
}

export function effectiveFeatures({ plan, planFeatures, addOns = [], now = new Date() }) {
  const base = planFeatures ?? DEFAULT_PLANS[plan]?.features ?? [];
  return new Set([...base, ...activeAddOnFeatures(addOns, now)]);
}

// Returns { allowed, reason?, upgrade? } so the UI can show an "Upgrade" button instead of a dead menu item.
export function checkFeature({ school, subscription, plan, planFeatures, addOns }, feature, now = new Date(), graceDays = DEFAULT_GRACE_DAYS) {
  if (!school || school.status !== 'ACTIVE') return { allowed: false, reason: 'SCHOOL_INACTIVE' };
  const state = subscriptionState(subscription, now, graceDays);
  if (!['ACTIVE', 'TRIAL', 'GRACE'].includes(state)) return { allowed: false, reason: 'SUBSCRIPTION_EXPIRED', state };
  if (!effectiveFeatures({ plan, planFeatures, addOns, now }).has(feature)) {
    return { allowed: false, reason: 'FEATURE_NOT_IN_PLAN', upgrade: true, state };
  }
  return { allowed: true, state };
}

export function checkLimit(current, limit) {
  return limit == null || current < limit ? { allowed: true } : { allowed: false, reason: 'PLAN_LIMIT_REACHED', limit };
}
