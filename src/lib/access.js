/** Account access: every account gets a 3-day trial; one Gmail address is exempt. */

export const TRIAL_DAYS = 3
export const TRIAL_DURATION_MS = TRIAL_DAYS * 24 * 60 * 60 * 1000
export const TRIAL_PERIOD_MS = TRIAL_DURATION_MS
export const TRIAL_MS = TRIAL_DURATION_MS

export const ALLOWLISTED_EMAIL = 'arunkumar.m20.iitkgp@gmail.com'
export const ALLOWLIST_EMAIL = ALLOWLISTED_EMAIL
export const ALLOWED_EMAIL = ALLOWLISTED_EMAIL
export const EXEMPT_EMAIL = ALLOWLISTED_EMAIL
export const OWNER_EMAIL = ALLOWLISTED_EMAIL

export function normalizeEmail(email) {
  return String(email ?? '').trim().toLowerCase()
}
export const normalizeEmailAddress = normalizeEmail

export function isAllowlistedEmail(email) {
  return normalizeEmail(email) === normalizeEmail(ALLOWLISTED_EMAIL)
}
export const isAllowlisted = isAllowlistedEmail
export const isExemptEmail = isAllowlistedEmail
export function isOwnerEmail(email) {
  return normalizeEmail(email) === normalizeEmail(OWNER_EMAIL)
}

export function accountCreatedAt(value) {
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

export function trialEndsAt(createdAt) {
  const start = accountCreatedAt(createdAt)
  if (start == null) return null
  return start + TRIAL_DURATION_MS
}
export const getTrialEnd = trialEndsAt
export const trialExpiresAt = trialEndsAt

export function isTrialActive(createdAt, now = Date.now()) {
  const end = trialEndsAt(createdAt)
  if (end == null) return false
  return now < end
}
export const isInTrial = isTrialActive
export const trialActive = isTrialActive

export function isTrialExpired(createdAt, now = Date.now()) {
  const end = trialEndsAt(createdAt)
  if (end == null) return true
  return now >= end
}
export const trialExpired = isTrialExpired

function claimsOf(input, options = {}) {
  if (input && typeof input === 'object' && !(input instanceof Date)) {
    return input.customClaims || input.claims || input.tokenClaims || options.claims || {}
  }
  return options.claims || {}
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

export function hasFullAccess(input, createdAt, options = {}) {
  let email = input
  let created = createdAt
  let paidActive = options?.paidActive === true
  let now = options?.now ?? Date.now()
  let claims = {}

  if (input && typeof input === 'object' && !(input instanceof Date)) {
    email = input.email ?? input.userEmail ?? input.mail ?? ''
    created =
      input.createdAt ??
      input.creationTime ??
      input.created ??
      input.accountCreatedAt ??
      createdAt ??
      null
    paidActive = input.paidActive === true || input.paid === true || input.pro === true
    now = input.now ?? now
    claims = claimsOf(input, options)
  } else {
    claims = claimsOf({}, options)
  }

  if (isAllowlistedEmail(email)) return true
  if (hasUnlimitedOverride(claims)) return true
  if (paidActive) return true
  if (hasTrialOverride(claims)) return isTrialActive(created, now)
  return isTrialActive(created, now)
}
export const hasAccess = hasFullAccess
export const canAccess = hasFullAccess
export const isUnlocked = hasFullAccess
