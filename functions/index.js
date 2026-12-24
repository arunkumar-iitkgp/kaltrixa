/**
 * Verifies Google Play purchases for kaltrixa.
 *
 * Callable from the app after Firebase sign-in. The function asks the Google
 * Play Developer API whether the purchase token is valid and active for our
 * package, then returns the entitlement details. It does not acknowledge the
 * purchase; the app acknowledges with finishTransaction after this succeeds.
 */
const { onCall, HttpsError } = require('firebase-functions/v2/https')
const { google } = require('googleapis')
const admin = require('firebase-admin')
const {
  isAllowlistedEmail,
  isOwnerEmail,
  isTrialActive,
  trialEndsAt,
  hasFullAccess,
  normalizeEmail,
} = require('./access')

if (!admin.apps.length) admin.initializeApp()

const PACKAGE_NAME = process.env.PLAY_PACKAGE_NAME || 'com.aruntechlabs.kaltrixa'
const MONTHLY_ID = 'monthly_pro_499'
const LIFETIME_ID = 'lifetime_pro_1499'
const ACTIVE_SUBSCRIPTION_STATES = new Set([
  'SUBSCRIPTION_STATE_ACTIVE',
  'SUBSCRIPTION_STATE_IN_GRACE_PERIOD',
  'SUBSCRIPTION_STATE_CANCELED',
])

const auth = new google.auth.GoogleAuth({
  scopes: ['https://www.googleapis.com/auth/androidpublisher'],
})
const publisher = google.androidpublisher({ version: 'v3', auth })

function statusOf(error) {
  return Number(error?.response?.status ?? error?.status ?? error?.code)
}

function apiError(error) {
  const status = statusOf(error)
  if (status === 400 || status === 404) {
    return new HttpsError('failed-precondition', 'Google Play could not verify this purchase.')
  }
  if (status === 401 || status === 403) {
    console.error('Google Play credentials were rejected', { status, message: error?.message })
    return new HttpsError('failed-precondition', 'Purchase verification is not available right now.')
  }
  console.error('Google Play verification failed', { status, message: error?.message })
  return new HttpsError('unavailable', 'Purchase verification is temporarily unavailable. Try again.')
}

async function verifyMonthly(purchaseToken) {
  let data
  try {
    const response = await publisher.purchases.subscriptionsv2.get({
      packageName: PACKAGE_NAME,
      token: purchaseToken,
    })
    data = response.data
  } catch (error) {
    throw apiError(error)
  }

  const lineItems = Array.isArray(data?.lineItems) ? data.lineItems : []
  const lineItem = lineItems.find((item) => item.productId === MONTHLY_ID)
  if (!lineItem) {
    throw new HttpsError('failed-precondition', 'This purchase does not match the monthly Pro plan.')
  }

  const expiryMs = Date.parse(lineItem.expiryTime)
  const hasExpiry = Number.isFinite(expiryMs)
  const active =
    ACTIVE_SUBSCRIPTION_STATES.has(data.subscriptionState) && hasExpiry && expiryMs > Date.now()

  return {
    valid: true,
    active,
    plan: active ? 'monthly' : null,
    productId: MONTHLY_ID,
    expiresAt: hasExpiry ? new Date(expiryMs).toISOString() : null,
  }
}

async function verifyLifetime(purchaseToken) {
  let data
  try {
    const response = await publisher.purchases.products.get({
      packageName: PACKAGE_NAME,
      productId: LIFETIME_ID,
      token: purchaseToken,
    })
    data = response.data
  } catch (error) {
    throw apiError(error)
  }

  const active = Number(data?.purchaseState) === 0
  return {
    valid: true,
    active,
    plan: active ? 'lifetime' : null,
    productId: LIFETIME_ID,
    expiresAt: null,
  }
}

async function accountAccess(request, paidActive = false) {
  const uid = request.auth.uid
  let user = null
  try {
    user = await admin.auth().getUser(uid)
  } catch (error) {
    console.error('Could not load account for access check', { uid, message: error?.message })
  }
  const email = user?.email || request.auth?.token?.email || ''
  const creationTime = user?.metadata?.creationTime || null
  const claims = user?.customClaims || {}
  const trialEnd = trialEndsAt(creationTime)
  return {
    uid,
    email: normalizeEmail(email),
    allowlisted: isAllowlistedEmail(email),
    owner: isOwnerEmail(email),
    claims,
    trialActive: isTrialActive(creationTime),
    trialEndsAt: trialEnd ? new Date(trialEnd).toISOString() : null,
    hasAccess: hasFullAccess({ email, createdAt: creationTime, paidActive, claims }),
  }
}

async function requireOwner(request) {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Sign in again to manage account access.')
  }
  const caller = await admin.auth().getUser(request.auth.uid)
  const callerEmail = caller?.email || request.auth?.token?.email || ''
  if (!isOwnerEmail(callerEmail)) {
    throw new HttpsError('permission-denied', 'Only the owner can manage account access.')
  }
  return caller
}

exports.setAccountAccess = onCall(async (request) => {
  await requireOwner(request)

  const data = request.data ?? {}
  const mode = data.mode === 'unlimited' ? 'unlimited' : 'trial'
  const targetUidInput = typeof data.uid === 'string' ? data.uid.trim() : ''
  const targetEmailInput = typeof data.email === 'string' ? data.email.trim() : ''

  if (!targetUidInput && !targetEmailInput) {
    throw new HttpsError('invalid-argument', 'Provide an account email or UID.')
  }

  let targetUser
  try {
    targetUser = targetUidInput
      ? await admin.auth().getUser(targetUidInput)
      : await admin.auth().getUserByEmail(targetEmailInput)
  } catch (error) {
    throw new HttpsError('not-found', 'That account was not found.')
  }

  // Guard: never downgrade an allowlisted or owner account to trial.
  const targetIsAllowlisted = isAllowlistedEmail(targetUser.email || '')
  const targetIsOwner = isOwnerEmail(targetUser.email || '')
  if (targetIsAllowlisted || targetIsOwner) {
    // Always keep allowlisted/owner accounts on unlimited.
    nextClaims.accessOverride = 'unlimited'
    nextClaims.unlimitedAccess = true
    nextClaims.accessOverrideForce = true // marker for client-side read if needed
  } else {
    if (mode === 'unlimited') {
      nextClaims.accessOverride = 'unlimited'
      nextClaims.unlimitedAccess = true
    } else {
      nextClaims.accessOverride = 'trial'
      nextClaims.unlimitedAccess = false
    }
  }

  await admin.auth().setCustomUserClaims(targetUser.uid, nextClaims)

  return {
    uid: targetUser.uid,
    email: normalizeEmail(targetUser.email || ''),
    mode,
    claims: nextClaims,
  }
})


exports.revokeSession = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Sign in again to end this session.')
  }
  await admin.auth().revokeRefreshTokens(request.auth.uid)
  return { revoked: true }
})

exports.checkAccess = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Sign in again to check access.')
  }
  return accountAccess(request, false)
})

exports.listAccountAccess = onCall(async (request) => {
  await requireOwner(request)
  const result = await admin.auth().listUsers(1000)
  return {
    accounts: (result.users || []).map((user) => {
      const creationTime = user.metadata?.creationTime || null
      const trialEnd = trialEndsAt(creationTime)
      const claims = user.customClaims || {}
      return {
        uid: user.uid,
        displayName: user.displayName || '',
        email: normalizeEmail(user.email || ''),
        createdAt: creationTime,
        trialActive: isTrialActive(creationTime),
        trialEndsAt: trialEnd ? new Date(trialEnd).toISOString() : null,
        access: hasFullAccess({ email: user.email || '', createdAt: creationTime, claims }),
        unlimited: claims?.unlimitedAccess === true || claims?.accessOverride === 'unlimited',
        owner: isOwnerEmail(user.email || ''),
        claims,
      }
    }),
  }
})

exports.verifyPurchase = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Sign in again to verify this purchase.')
  }

  const { productId, purchaseToken } = request.data ?? {}
  if (typeof productId !== 'string' || !productId) {
    throw new HttpsError('invalid-argument', 'Missing product ID.')
  }
  if (typeof purchaseToken !== 'string' || !purchaseToken.trim()) {
    throw new HttpsError('invalid-argument', 'Missing purchase token.')
  }

  if (productId === MONTHLY_ID) {
    const result = await verifyMonthly(purchaseToken.trim())
    return { ...result, access: await accountAccess(request, result.active === true) }
  }
  if (productId === LIFETIME_ID) {
    const result = await verifyLifetime(purchaseToken.trim())
    return { ...result, access: await accountAccess(request, result.active === true) }
  }
  throw new HttpsError('invalid-argument', 'Unknown product.')
})
