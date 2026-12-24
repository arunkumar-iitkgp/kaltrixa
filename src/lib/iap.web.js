/** Store wrapper for web and other non-Android platforms. */

export const IAP_SUPPORTED = false

const unsupported = () => {
  throw new Error('Google Play purchases are available only in the Android app.')
}

export async function initStore() {
  unsupported()
}

export async function endStore() {}

export function subscribePurchases() {
  return () => {}
}

export async function fetchProProducts() {
  return { monthly: null, lifetime: null }
}

export async function requestMonthly() {
  unsupported()
}

export async function requestLifetime() {
  unsupported()
}

export async function getAvailableProPurchases() {
  return []
}

export async function acknowledgePurchase() {
  unsupported()
}

export function isUserCancelled(error) {
  return error?.code === 'E_USER_CANCELLED'
}
