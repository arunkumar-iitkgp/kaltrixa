/** Calls the Firebase Function that verifies purchases with Google Play. */
import { getFunctions, httpsCallable } from 'firebase/functions'
import { app } from './firebase.js'

const callVerifyPurchase = httpsCallable(getFunctions(app), 'verifyPurchase')

export async function verifyPurchaseOnServer({ productId, purchaseToken }) {
  const response = await callVerifyPurchase({ productId, purchaseToken })
  return response?.data ?? null
}
