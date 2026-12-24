/** Native Google account picker (Android / iOS). */

import { GoogleSignin } from '@react-native-google-signin/google-signin'
import { WEB_CLIENT_ID, signInWithGoogleIdToken } from './firebase.js'

let configured = false

function configure() {
  if (configured) return
  GoogleSignin.configure({
    webClientId: WEB_CLIENT_ID,
    offlineAccess: false,
  })
  configured = true
}

/** Returns the signed-in Firebase user, or null when the user closes the picker. */
export async function signInWithGoogleAccount() {
  configure()
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true })
  const response = await GoogleSignin.signIn()
  if (response.type !== 'success') return null
  const idToken = response.data?.idToken
  if (!idToken) throw new Error('Google did not return a sign-in token.')
  const credential = await signInWithGoogleIdToken(idToken)
  return credential.user
}

export async function signOutGoogleAccount() {
  try {
    await GoogleSignin.signOut()
  } catch {
    /* no Google session */
  }
}
