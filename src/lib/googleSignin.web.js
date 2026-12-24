/** Google sign-in for the web version (Chrome sign-in popup). */

import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth'
import { auth } from './firebase.js'

/** Returns the signed-in Firebase user, or null when the user closes the popup. */
export async function signInWithGoogleAccount() {
  try {
    const result = await signInWithPopup(auth, new GoogleAuthProvider())
    return result.user
  } catch (error) {
    if (error?.code === 'auth/popup-closed-by-user' || error?.code === 'auth/cancelled-popup-request') {
      return null
    }
    if (error?.code === 'auth/unauthorized-domain') {
      throw new Error('Add localhost to Firebase Authentication → Settings → Authorized domains.')
    }
    if (error?.code === 'auth/operation-not-allowed') {
      throw new Error('Turn on Google in Firebase Authentication → Sign-in method.')
    }
    throw error
  }
}

export async function signOutGoogleAccount() {}
