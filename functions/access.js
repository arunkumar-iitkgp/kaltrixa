/** Account access: every account gets a 3-day trial; one Gmail address is exempt. */

const TRIAL_DAYS = 3
const TRIAL_DURATION_MS = TRIAL_DAYS * 24 * 60 * 60 * 1000
const ALLOWLISTED_EMAIL = 'arunkumar.m20.iitkgp@gmail.com'
const OWNER_EMAIL = ALLOWLISTED_EMAIL

function normalizeEmail(email) {
  return String(email ?? '').trim().toLowerCase()
}

function isAllowlistedEmail(email) {
  return normalizeEmail(email) === normalizeEmail(ALLOWLISTED_EMAIL)
}

function isOwnerEmail(email) {
  return normalizeEmail(email) === normalizeEmail(OWNER_EMAIL)
}

function accountCreatedAt(value) {
  if (value == null) return null
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (value instanceof Date) {
    const time = value.getTime()
    return Number.isFinite(time) ? time : null
  }
  if (typeof value === 'object') {
    const nested =
      value.creationTime ?? value.createdAt ?? value.creation_time ?? value.timestamp ?? null
    if (nested != null && nested !== value) return accountCreatedAt(nested)
    return null
  }
  const parsed = Date.parse(value)
  return Number.isFinite(parsed) ? parsed : null
}

function trialEndsAt(createdAt) {
  const start = accountCreatedAt(createdAt)
  if (start == null) return null
  return start + TRIAL_DURATION_MS
}

function isTrialActive(createdAt, now = Date.now()) {
  const end = trialEndsAt(createdAt)
  if (end == null) return false
  return now < end
}

function isTrialExpired(createdAt, now = Date.now()) {
  const end = trialEndsAt(createdAt)
  if (end == null) return true
  return now >= end
}

function claimsOf(value) {
  if (value && typeof value === 'object') {
    return value.customClaims || value.custom_claims || value.claims || {}
  }
  return {}
}

function hasUnlimitedOverride(claims) {
  return (
    claims?.unlimitedAccess === true ||
    claims?.accessOverride === 'unlimited' ||
    claims?.unlimited === true
  )
}

function hasTrialOverride(claims) {
  return claims?.accessOverride === 'trial'
}

function hasFullAccess({ email, createdAt, creationTime, paidActive = false, claims, now = Date.now() } = {}) {
  const created = createdAt ?? creationTime
  const resolvedClaims = claimsOf(claims)
  if (isAllowlistedEmail(email)) return true
  if (hasUnlimitedOverride(resolvedClaims)) return true
  if (paidActive === true) return true
  if (hasTrialOverride(resolvedClaims)) return isTrialActive(created, now)
  return isTrialActive(created, now)
}

module.exports = {
  TRIAL_DAYS,
  TRIAL_DURATION_MS,
  TRIAL_PERIOD_MS: TRIAL_DURATION_MS,
  TRIAL_MS: TRIAL_DURATION_MS,
  ALLOWLISTED_EMAIL,
  ALLOWLIST_EMAIL: ALLOWLISTED_EMAIL,
  ALLOWED_EMAIL: ALLOWLISTED_EMAIL,
  EXEMPT_EMAIL: ALLOWLISTED_EMAIL,
  OWNER_EMAIL,
  normalizeEmail,
  normalizeEmailAddress: normalizeEmail,
  isAllowlistedEmail,
  isAllowlisted: isAllowlistedEmail,
  isExemptEmail: isAllowlistedEmail,
  isOwnerEmail,
  accountCreatedAt,
  trialEndsAt,
  getTrialEnd: trialEndsAt,
  trialExpiresAt: trialEndsAt,
  isTrialActive,
  isInTrial: isTrialActive,
  trialActive: isTrialActive,
  isTrialExpired,
  trialExpired: isTrialExpired,
  hasFullAccess,
  hasAccess: hasFullAccess,
  canAccess: hasFullAccess,
  isUnlocked: hasFullAccess,
  claimsOf,
}
