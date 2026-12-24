import { Pressable, StyleSheet, Text, View } from 'react-native'
import { FALLBACK_PRICES } from '../lib/products.js'
import { COLORS, TYPE, radii } from '../theme.js'
import { GhostButton } from '../ui.jsx'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function expiryLabel(expiresAt) {
  if (!expiresAt) return null
  const date = new Date(expiresAt)
  if (Number.isNaN(date.getTime())) return null
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`
}

export default function ProPanel({ pro }) {
  const {
    supported,
    status,
    products,
    busy,
    error,
    notice,
    entitlement,
    active,
    buyMonthly,
    buyLifetime,
    restore,
  } = pro

  const loading = status === 'loading'
  const storeReady = status === 'ready'
  const anyBusy = Boolean(busy)
  const monthly = products?.monthly
  const lifetime = products?.lifetime
  const monthlyPrice = monthly?.displayPrice || FALLBACK_PRICES.monthly
  const lifetimePrice = lifetime?.displayPrice || FALLBACK_PRICES.lifetime
  const monthlyEnabled = storeReady && !anyBusy && Boolean(monthly?.offerToken)
  const lifetimeEnabled = storeReady && !anyBusy && Boolean(lifetime)
  const restoreEnabled = supported && !loading && !anyBusy
  const planEnds = expiryLabel(entitlement?.expiresAt)
  const busyText = busy === 'verify' ? 'Verifying purchase…' : busy ? 'Opening Google Play…' : ''

  return (
    <View style={styles.section}>
      <View style={styles.headRow}>
        <Text style={styles.label}>Pro membership</Text>
        {active ? <Text style={styles.badge}>Active</Text> : null}
      </View>

      {active ? (
        <View style={styles.activeCard}>
          <Text style={styles.activeTitle}>
            {entitlement.plan === 'lifetime' || entitlement.plan === 'allowlisted'
              ? 'Lifetime Pro'
              : entitlement.plan === 'trial'
                ? 'Trial access'
                : 'Monthly Pro'}
          </Text>
          <Text style={styles.activeSub}>
            {entitlement.plan === 'lifetime' || entitlement.plan === 'allowlisted'
              ? 'One-time purchase. Pro stays active on this Google account.'
              : entitlement.plan === 'trial'
                ? planEnds
                  ? `Full access until ${planEnds}.`
                  : 'Full access during your 3-day trial.'
                : planEnds
                  ? `Active until ${planEnds}. Renews in Google Play.`
                  : 'Active subscription through Google Play.'}
          </Text>
          <GhostButton
            label={busy === 'restore' ? 'Restoring…' : 'Restore purchases'}
            onPress={restore}
            disabled={!restoreEnabled}
            onDark
            style={styles.restoreButton}
          />
        </View>
      ) : (
        <>
          <Text style={styles.blurb}>
            Support kaltrixa with a monthly or lifetime plan. Billed through Google Play.
          </Text>

          <Pressable
            onPress={buyMonthly}
            disabled={!monthlyEnabled}
            accessibilityRole="button"
            accessibilityLabel={`Monthly Pro, ${monthlyPrice}`}
            accessibilityState={{ disabled: !monthlyEnabled }}
            style={({ pressed, focused }) => [
              styles.plan,
              pressed && monthlyEnabled && styles.planPressed,
              focused && styles.focus,
              !monthlyEnabled && styles.planDisabled,
            ]}
          >
            <View style={styles.planText}>
              <Text style={styles.planTitle}>Monthly</Text>
              <Text style={styles.planSub} numberOfLines={2}>
                Renews every month. Cancel anytime in Google Play.
              </Text>
            </View>
            <Text style={styles.planPrice}>{monthlyPrice}</Text>
          </Pressable>

          <Pressable
            onPress={buyLifetime}
            disabled={!lifetimeEnabled}
            accessibilityRole="button"
            accessibilityLabel={`Lifetime Pro, ${lifetimePrice}`}
            accessibilityState={{ disabled: !lifetimeEnabled }}
            style={({ pressed, focused }) => [
              styles.plan,
              pressed && lifetimeEnabled && styles.planPressed,
              focused && styles.focus,
              !lifetimeEnabled && styles.planDisabled,
            ]}
          >
            <View style={styles.planText}>
              <Text style={styles.planTitle}>Lifetime</Text>
              <Text style={styles.planSub} numberOfLines={2}>
                One payment. Pro stays active.
              </Text>
            </View>
            <Text style={styles.planPrice}>{lifetimePrice}</Text>
          </Pressable>

          <GhostButton
            label={busy === 'restore' ? 'Restoring…' : 'Restore purchases'}
            onPress={restore}
            disabled={!restoreEnabled}
            style={styles.restoreButton}
          />
        </>
      )}

      {busyText ? <Text style={styles.status}>{busyText}</Text> : null}
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      {!supported ? (
        <Text style={styles.meta}>Pro purchases are available only in the Android app through Google Play.</Text>
      ) : null}
      {supported && loading ? <Text style={styles.meta}>Connecting to Google Play…</Text> : null}
      {supported && status === 'unavailable' && !error ? (
        <Text style={styles.meta}>Pro plans are not available in Google Play yet.</Text>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  label: { ...TYPE.heading, color: COLORS.muted },
  badge: {
    ...TYPE.badge,
    color: COLORS.onAccent,
    backgroundColor: COLORS.accent,
    borderRadius: radii.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  blurb: { ...TYPE.caption, color: COLORS.muted },
  activeCard: {
    backgroundColor: COLORS.ocean,
    borderRadius: radii.md,
    padding: 14,
    gap: 6,
  },
  activeTitle: { ...TYPE.heading, color: COLORS.onOcean },
  activeSub: { ...TYPE.caption, color: COLORS.onOceanMuted },
  plan: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    minHeight: 58,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: radii.md,
    backgroundColor: COLORS.surface,
  },
  planPressed: { opacity: 0.75 },
  planDisabled: { opacity: 0.55 },
  focus: { borderColor: COLORS.accent, borderWidth: 2 },
  planText: { flex: 1, minWidth: 0, gap: 2 },
  planTitle: { ...TYPE.heading, color: COLORS.text },
  planSub: { ...TYPE.caption, color: COLORS.muted },
  planPrice: { ...TYPE.subheading, color: COLORS.text, flexShrink: 0 },
  restoreButton: { alignSelf: 'flex-start' },
  status: { ...TYPE.caption, color: COLORS.muted },
  notice: { ...TYPE.caption, color: COLORS.text },
  error: { ...TYPE.caption, color: COLORS.error },
  meta: { ...TYPE.caption, color: COLORS.muted },
})
