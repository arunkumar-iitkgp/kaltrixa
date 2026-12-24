import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { COLORS, TYPE } from '../theme.js'
import { Card, PrimaryButton } from '../ui.jsx'

export default function LoginScreen({ onSignIn }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const handleSignIn = async () => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await onSignIn()
    } catch (err) {
      setError(err?.message || 'Sign in failed. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={styles.screen}>
      <Card style={styles.card}>
        <Text style={styles.title}>kaltrixa</Text>
        <Text style={styles.subtitle}>Sign in to use the app</Text>
        <PrimaryButton
          label={busy ? 'Signing in…' : 'Sign in with Google'}
          onPress={handleSignIn}
          disabled={busy}
          accessibilityLabel="Sign in with Google"
        />
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </Card>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 360, alignItems: 'center', gap: 16 },
  title: { ...TYPE.display, color: COLORS.text },
  subtitle: { ...TYPE.body, color: COLORS.muted },
  error: { ...TYPE.caption, color: COLORS.error, textAlign: 'center' },
})