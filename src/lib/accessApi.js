/** Calls the Firebase Functions that check and manage account access. */
import { getFunctions, httpsCallable } from 'firebase/functions'
import { app } from './firebase.js'

const callCheckAccess = httpsCallable(getFunctions(app), 'checkAccess')
const callSetAccountAccess = httpsCallable(getFunctions(app), 'setAccountAccess')

export async function checkAccessOnServer() {
  const response = await callCheckAccess({})
  return response?.data ?? null
}

export async function listAccountAccessOnServer() {
  const response = await httpsCallable(getFunctions(app), 'listAccountAccess')({})
  const data = response?.data
  if (data && Array.isArray(data.accounts)) return data.accounts
  return null
}

export async function setAccountAccessOnServer({ email = '', uid = '', mode = 'trial' } = {}) {
  const response = await callSetAccountAccess({ email, uid, mode })
  return response?.data ?? null
}
