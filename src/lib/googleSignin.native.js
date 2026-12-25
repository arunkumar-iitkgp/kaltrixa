/** Native Google account picker (Android / iOS). */

import { GoogleSignin } from '@react-native-google-signin/google-signin'
import { WEB_CLIENT_ID, signInWithGoogleIdToken } from './firebase.js'

let configured = false

// Android CommonStatusCodes.DEVELOPER_ERROR: the app's package + signing SHA-1
// is not registered as an Android OAuth client in the Firebase project.
const DEVELOPER_ERROR_CODE = '10'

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
  let response
  try {
    response = await GoogleSignin.signIn()
  } catch (error) {
    if (error?.code === DEVELOPER_ERROR_CODE) {
      throw new Error(
        'Google sign-in is not configured for this app build. Add this build SHA-1 fingerprint to the Firebase Android app (com.aruntechlabs.kaltrixa), then rebuild and reinstall the app.',
      )
    }
    throw error
  }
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
