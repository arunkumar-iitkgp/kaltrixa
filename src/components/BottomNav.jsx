import { Pressable, StyleSheet, Text, View } from 'react-native'
import { COLORS, TYPE, radii } from '../theme.js'

const TABS = [
  { id: 'home', label: 'Home', glyph: '⌂' },
  { id: 'accounts', label: 'Accounts', glyph: '👤' },
  { id: 'cheat', label: 'Cheat sheet', glyph: ' ' },
  { id: 'settings', label: 'Settings', glyph: '⚙' },
]

export default function BottomNav({ active, onHome, onAccounts, onCheatSheet, onSettings }) {
  const handlers = { home: onHome, accounts: onAccounts, cheat: onCheatSheet, settings: onSettings }
  return (
    <View style={styles.wrap}>
      <View style={styles.bar}>
        {TABS.map((tab) => {
          const isActive = active === tab.id
          return (
            <Pressable
              key={tab.id}
              onPress={handlers[tab.id]}
              accessibilityRole="button"
              accessibilityLabel={tab.label}
              style={({ pressed, focused }) => [
                styles.item,
                isActive && styles.itemActive,
                pressed && { opacity: 0.75 },
                focused && styles.itemFocused,
              ]}
            >
              <Text style={[styles.glyph, isActive && styles.glyphActive]}>{tab.glyph}</Text>
              <Text style={[styles.label, isActive && styles.labelActive]}>{tab.label}</Text>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 10,
    backgroundColor: COLORS.bg,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    backgroundColor: COLORS.ocean,
    borderRadius: radii.pill,
    padding: 6,
    borderWidth: 1,
    borderColor: COLORS.oceanStrong,
  },
  item: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 40,
    borderRadius: radii.pill,
    paddingHorizontal: 8,
  },
  itemActive: {
    backgroundColor: COLORS.accent,
  },
  itemFocused: {
    borderWidth: 2,
    borderColor: COLORS.onOcean,
  },
  glyph: { ...TYPE.subheading, color: COLORS.onOceanMuted },
  glyphActive: { color: COLORS.onAccent },
  label: { ...TYPE.captionStrong, color: COLORS.onOceanMuted },
  labelActive: { color: COLORS.onAccent },
})