/**
 * Google Play billing wrapper (Android).
 *
 * react-native-iap is loaded lazily so Expo Go and web previews do not crash
 * when the native module is missing. Only Android is enabled because the Play
 * Console products and the backend verifier are configured for Google Play.
 */
import { Platform } from 'react-native'
import { PRODUCT_IDS, isProProductId } from './products.js'

export const IAP_SUPPORTED = Platform.OS === 'android'

let sdk = null

function getSdk() {
  if (!IAP_SUPPORTED) {
    throw new Error('Google Play purchases are available only in the Android app.')
  }
  if (!sdk) {
    try {
      sdk = require('react-native-iap')
    } catch {
      throw new Error('In-app purchases need a development or production build. Expo Go does not include the store module.')
    }
  }
  return sdk
}

export async function initStore() {
  const iap = getSdk()
  const connected = await iap.initConnection()
  if (connected === false) {
    throw new Error('Google Play billing is not available on this device.')
  }
}

export async function endStore() {
  if (!sdk) return
  try {
    await sdk.endConnection()
  } catch {
    /* connection already closed */
  }
}

export function subscribePurchases({ onPurchase, onError }) {
  const iap = getSdk()
  const updated = iap.purchaseUpdatedListener(onPurchase)
  let failed
  try {
    failed = iap.purchaseErrorListener(onError)
  } catch (error) {
    updated.remove()
    throw error
  }
  return () => {
    try {
      updated.remove()
    } catch {
      /* listener already removed */
    }
    try {
      failed.remove()
    } catch {
      /* listener already removed */
    }
  }
}

function subscriptionOfferToken(product) {
  const offers = Array.isArray(product?.subscriptionOffers) ? product.subscriptionOffers : []
  const offer = offers.find((item) => typeof item?.offerTokenAndroid === 'string' && item.offerTokenAndroid)
  if (offer) return offer.offerTokenAndroid

  const legacy = Array.isArray(product?.subscriptionOfferDetailsAndroid)
    ? product.subscriptionOfferDetailsAndroid
    : []
  const legacyOffer = legacy.find((item) => typeof item?.offerToken === 'string' && item.offerToken)
  return legacyOffer?.offerToken ?? null
}

export async function fetchProProducts() {
  const iap = getSdk()
  const [subscriptions, products] = await Promise.allSettled([
    iap.fetchProducts({ skus: [PRODUCT_IDS.monthly], type: 'subs' }),
    iap.fetchProducts({ skus: [PRODUCT_IDS.lifetime], type: 'in-app' }),
  ])

  const subs = subscriptions.status === 'fulfilled' && Array.isArray(subscriptions.value)
    ? subscriptions.value
    : []
  const inApps = products.status === 'fulfilled' && Array.isArray(products.value)
    ? products.value
    : []

  const monthly = subs.find((product) => product.id === PRODUCT_IDS.monthly)
  const lifetime = inApps.find((product) => product.id === PRODUCT_IDS.lifetime)

  return {
    monthly: monthly
      ? {
          id: monthly.id,
          displayPrice: monthly.displayPrice || null,
          offerToken: subscriptionOfferToken(monthly),
        }
      : null,
    lifetime: lifetime
      ? {
          id: lifetime.id,
          displayPrice: lifetime.displayPrice || null,
        }
      : null,
  }
}

export async function requestMonthly(offerToken) {
  const iap = getSdk()
  if (!offerToken) throw new Error('The monthly plan has no Google Play offer yet.')
  await iap.requestPurchase({
    type: 'subs',
    request: {
      google: {
        skus: [PRODUCT_IDS.monthly],
        subscriptionOffers: [{ sku: PRODUCT_IDS.monthly, offerToken }],
      },
    },
  })
}

export async function requestLifetime() {
  const iap = getSdk()
  await iap.requestPurchase({
    type: 'in-app',
    request: {
      google: {
        skus: [PRODUCT_IDS.lifetime],
      },
    },
  })
}

export async function getAvailableProPurchases() {
  const iap = getSdk()
  const purchases = await iap.getAvailablePurchases()
  return (purchases ?? []).filter((purchase) => isProProductId(purchase?.productId))
}

/** Acknowledge a verified purchase. Non-consumable products are kept for restore. */
export async function acknowledgePurchase(purchase) {
  const iap = getSdk()
  if (purchase?.isAcknowledgedAndroid === true) return
  await iap.finishTransaction({ purchase, isConsumable: false })
}

export function isUserCancelled(error) {
  try {
    return getSdk().isUserCancelledError(error)
  } catch {
    return error?.code === 'E_USER_CANCELLED'
  }
}
