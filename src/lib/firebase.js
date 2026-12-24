/** Firebase app and auth. Values come from .env (EXPO_PUBLIC_ variables). */

import { Platform } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { getApp, getApps, initializeApp } from 'firebase/app'
import {
  GoogleAuthProvider,
  getAuth,
  initializeAuth,
  onAuthStateChanged,
  signInWithCredential,
  signOut,
  updateProfile,
} from 'firebase/auth'

export const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
}

for (const [key, value] of Object.entries(firebaseConfig)) {
  if (!value) throw new Error(`Missing ${key}. Copy .env.example to .env and fill it in.`)
}
if (!WEB_CLIENT_ID) throw new Error('Missing WEB_CLIENT_ID. Copy .env.example to .env and fill it in.')

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig)

function createAuth() {
  if (Platform.OS === 'web') return getAuth(app)
  // On Android/iOS the auth state must survive app restarts.
  const { getReactNativePersistence } = require('firebase/auth')
  return initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) })
}

export const auth = createAuth()

/** Sign in to Firebase with the Google id token from the native Google picker. */
export function signInWithGoogleIdToken(idToken) {
  const credential = GoogleAuthProvider.credential(idToken)
  return signInWithCredential(auth, credential)
}

/** Save the player name on the signed-in Firebase account. */
export async function saveAccountName(name) {
  const user = auth.currentUser
  if (!user || !name) return
  try {
    await updateProfile(user, { displayName: name })
  } catch {
    /* offline or network error — the local name still stays */
  }
}

export async function signOutAccount() {
  try {
    await signOut(auth)
  } catch {
    /* already signed out */
  }
}

export function watchAuthUser(callback) {
  return onAuthStateChanged(auth, async (user) => {
    if (!user) {
      callback(null)
      return
    }
    const creationTime = user?.metadata?.creationTime ?? null
    let claims = {}
    try {
      claims = (await user.getIdTokenResult()).claims || {}
    } catch {
      claims = {}
    }
    callback({
      uid: user.uid,
      email: user.email ?? '',
      displayName: user.displayName ?? '',
      createdAt: creationTime,
      creationTime,
      metadata: { creationTime },
      claims,
      customClaims: claims,
    })
  })
}
