import { useEffect, useRef, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { signOutAccount, watchAuthUser } from '../lib/firebase.js'
import { signInWithGoogleAccount, signOutGoogleAccount } from '../lib/googleSignin'
import { COLORS, TYPE, radii } from '../theme.js'
import { GhostButton } from '../ui.jsx'
import { isOwnerEmail, normalizeEmail } from '../lib/access.js'
import { listAccountAccessOnServer, setAccountAccessOnServer } from '../lib/accessApi.js'
import BottomNav from './BottomNav.jsx'

export default function AccountsScreen({ user: initialUser, pro, onHome, onCheatSheet, onSettings }) {
  const [user, setUser] = useState(initialUser)
  const [authBusy, setAuthBusy] = useState(false)
  const [authError, setAuthError] = useState('')
  const [accessEmail, setAccessEmail] = useState('')
  const [accessStatus, setAccessStatus] = useState('')
  const [accessBusy, setAccessBusy] = useState(false)
  const [accounts, setAccounts] = useState([])
  const [accountsBusy, setAccountsBusy] = useState(false)
  const [accountsStatus, setAccountsStatus] = useState('')
  const [updating, setUpdating] = useState(null) // email being updated, for scoped loading
  const mountedRef = useRef(true)
  const loadRequestIdRef = useRef(0)

  useEffect(() => {
    watchAuthUser(setUser)
    return () => {
      mountedRef.current = false
    }
  }, [])

  const isOwner = isOwnerEmail(user?.email)

  const handleSignIn = async () => {
    if (authBusy) return
    setAuthBusy(true)
    setAuthError('')
    try {
      await signInWithGoogleAccount()
    } catch (error) {
      setAuthError(error?.message || 'Sign in failed. Try again.')
    } finally {
      setAuthBusy(false)
    }
  }

  const handleSignOut = async () => {
    if (authBusy) return
    setAuthBusy(true)
    setAuthError('')
    try {
      await signOutGoogleAccount()
      await signOutAccount()
    } catch (error) {
      setAuthError(error?.message || 'Sign out failed. Try again.')
    } finally {
      setAuthBusy(false)
    }
  }

  const handleAccessUpdate = async (mode, emailOverride) => {
    const targetEmail = (emailOverride || accessEmail).trim()
    if (!targetEmail) {
      setAccessStatus('Enter an account email.')
      return
    }
    if (accessBusy) return
    setAccessBusy(true)
    setAccessStatus('')
    setUpdating(targetEmail)
    // 10‑second timeout so the UI doesn’t stay stuck on «Updating…» forever.
    const timeoutId = setTimeout(() => {
      if (accessBusy) {
        setAccessStatus('Grant Unlimited request timed out.')
        setAccessBusy(false)
        setUpdating(null)
      }
    }, 10_000)
    try {
      const result = await setAccountAccessOnServer({ email: targetEmail, mode })
      clearTimeout(timeoutId)
      setAccessBusy(false)
      const resolved = result?.email || targetEmail
      // Optimistically merge the updated record into local state (if present).
      if (mountedRef.current) {
        setAccounts((prev) =>
          prev.map((account) =>
            account.email && normalizeEmail(account.email) === normalizeEmail(resolved)
              ? {
                  ...account,
                  unlimited: mode === 'unlimited' ? true : false,
                  access: mode === 'unlimited',
                }
              : account,
          ),
        )
      }
      setAccessStatus(
        mode === 'unlimited'
          ? `Done: unlimited access granted to ${resolved}.`
          : `Done: trial lock restored for ${resolved}.`,
      )
      // Immediately refresh the full accounts list so UI stays in sync.
      if (isOwner) await loadAccounts()
    } catch (error) {
      clearTimeout(timeoutId)
      setAccessBusy(false)
      setAccessStatus(error?.message || 'Could not update account access.')
    } finally {
      if (mountedRef.current) {
        setUpdating(null)
      }
    }
  }

  const loadAccounts = async () => {
    if (accountsBusy) return
    // Increment request ID so any later setAccounts check knows it's fresh.
    const reqId = ++loadRequestIdRef.current
    setAccountsBusy(true)
    setAccountsStatus('')
    try {
      const list = await listAccountAccessOnServer()
      // Only update state if this request is still the latest.
      if (reqId !== loadRequestIdRef.current) return
      // Guard: only accept a non-empty array; otherwise keep previous rows.
      if (!mountedRef.current) return
      if (Array.isArray(list) && list.length > 0) {
        setAccounts(list)
        setAccountsStatus(`${list.length} accounts loaded.`)
      } else if (Array.isArray(list)) {
        // Empty response from server; keep existing rows, don't wipe.
        setAccountsStatus('No accounts found on server; keeping previous list.')
      } else {
        // Unexpected shape; keep previous rows.
        setAccountsStatus('Unexpected response; keeping previous list.')
      }
    } catch (error) {
      setAccountsStatus(error?.message || 'Could not load accounts.')
      // Keep previous valid rows; do not replace with [].
    } finally {
      if (reqId === loadRequestIdRef.current) setAccountsBusy(false)
    }
  }

  useEffect(() => {
    if (isOwner) loadAccounts()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOwner])

  const accessLabel = pro?.active
    ? pro.entitlement?.plan === 'trial'
      ? '3-day trial active'
      : pro.entitlement?.plan === 'allowlisted' || pro.entitlement?.plan === 'lifetime'
        ? 'Unlimited access'
        : 'Access active'
    : 'Trial expired (locked)'

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>Accounts</Text>

        {!user ? (
          <View style={styles.card}>
            <Text style={styles.body}>Sign in with Google to manage your account.</Text>
            <Pressable
              onPress={handleSignIn}
              disabled={authBusy}
              style={({ pressed }) => [styles.button, pressed && { opacity: 0.8 }]}
            >
              <Text style={styles.buttonText}>{authBusy ? 'Signing in…' : 'Sign in with Google'}</Text>
            </Pressable>
            {authError ? <Text style={styles.error}>{authError}</Text> : null}
          </View>
        ) : (
          <>
            <View style={styles.card}>
              <Text style={styles.label}>Signed in account</Text>
              <Text style={styles.email} numberOfLines={1}>{user.email || 'Signed in'}</Text>
              <Text style={styles.sub}>Signed in with Google</Text>
              <Text style={styles.sub}>Access: {accessLabel}</Text>
              <GhostButton
                label={authBusy ? '…' : 'Sign out'}
                onPress={handleSignOut}
                disabled={authBusy}
              />
              {authError ? <Text style={styles.error}>{authError}</Text> : null}
            </View>

            {isOwner && (
              <View style={styles.card}>
                <Text style={styles.label}>Owner access</Text>
                <TextInput
                  value={accessEmail}
                  onChangeText={setAccessEmail}
                  placeholder="account@gmail.com"
                  placeholderTextColor={COLORS.muted}
                  style={styles.input}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                />
                <View style={styles.row}>
                  <GhostButton
                    label={accessBusy ? 'Updating…' : 'Grant unlimited'}
                    onPress={() => handleAccessUpdate('unlimited')}
                    disabled={accessBusy}
                  />
                  <GhostButton
                    label={accessBusy ? 'Updating…' : 'Reset to trial'}
                    onPress={() => handleAccessUpdate('trial')}
                    disabled={accessBusy}
                  />
                </View>
                {accessStatus ? <Text style={styles.status}>{accessStatus}</Text> : null}

                <Text style={styles.label}>All accounts</Text>
                <GhostButton
                  label={accountsBusy ? 'Loading…' : 'Load accounts'}
                  onPress={loadAccounts}
                  disabled={accountsBusy}
                />
                {accountsStatus ? <Text style={styles.status}>{accountsStatus}</Text> : null}
                {accounts.map((account) => (
                  <View key={account.uid} style={styles.accountRow}>
                    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                      {account.displayName ? (
                        <Text style={styles.email} numberOfLines={1}>
                          {account.displayName}
                        </Text>
                      ) : null}
                      <Text style={styles.sub} numberOfLines={1}>
                        {account.email || account.uid}
                      </Text>
                      <Text style={styles.sub}>
                        {account.owner
                          ? 'Owner'
                          : account.unlimited
                            ? 'Unlimited access'
                            : account.trialActive
                              ? '3-day trial active'
                              : 'Trial expired (locked)'}
                      </Text>
                    </View>
                    {!account.owner && (
                      <View style={styles.row}>
                        <GhostButton
                          label="Unlimited"
                          onPress={() => handleAccessUpdate('unlimited', account.email)}
                          disabled={accessBusy || updating === account.email}
                        />
                        <GhostButton
                          label="Trial"
                          onPress={() => handleAccessUpdate('trial', account.email)}
                          disabled={accessBusy || updating === account.email}
                        />
                      </View>
                    )}
                  </View>
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>

      <BottomNav
        active="accounts"
        onHome={onHome || (() => {})}
        onCheatSheet={onCheatSheet || (() => {})}
        onSettings={onSettings || (() => {})}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 14, paddingBottom: 24 },
  title: { ...TYPE.title, color: COLORS.text },
  card: {
    backgroundColor: COLORS.panel,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 8,
  },
  label: { ...TYPE.heading, color: COLORS.muted },
  email: { ...TYPE.bodyStrong, color: COLORS.text },
  sub: { ...TYPE.caption, color: COLORS.muted },
  body: { ...TYPE.body, color: COLORS.text },
  button: {
    minHeight: 46,
    borderRadius: radii.md,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  buttonText: { ...TYPE.button, color: COLORS.onAccent },
  input: {
    ...TYPE.bodyLarge,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: radii.md,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: COLORS.text,
  },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  status: { ...TYPE.caption, color: COLORS.text },
  error: { ...TYPE.caption, color: COLORS.error },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 8,
  },
})
