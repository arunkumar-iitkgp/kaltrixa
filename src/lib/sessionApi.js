/** Revokes the current session on the server so a copied refresh token stops working. */
import { getFunctions, httpsCallable } from 'firebase/functions'
import { app } from './firebase.js'

const callRevokeSession = httpsCallable(getFunctions(app), 'revokeSession')

export async function revokeSessionOnServer() {
  try {
    await callRevokeSession({})
    return true
  } catch {
    return false
  }
}
