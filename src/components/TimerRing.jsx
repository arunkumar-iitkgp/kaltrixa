import { StyleSheet, Text, View } from 'react-native'
import Svg, { Circle } from 'react-native-svg'
import { COLORS, TYPE } from '../theme.js'

/** Circular timer: counts down in Speed mode. */
export default function TimerRing({ seconds, total, timed }) {
  const fraction = timed ? Math.max(0, Math.min(1, seconds / total)) : 0
  const radius = 26
  const circumference = 2 * Math.PI * radius
  const danger = timed && seconds <= Math.min(3, total * 0.3)

  return (
    <View style={styles.ring}>
      <Svg viewBox="0 0 64 64" width={58} height={58}>
        <Circle cx="32" cy="32" r={radius} fill="none" stroke={COLORS.divider} strokeWidth={5} />
        {timed && (
          <Circle
            cx="32"
            cy="32"
            r={radius}
            fill="none"
            stroke={COLORS.accent}
            strokeWidth={5}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - fraction)}
            transform="rotate(-90 32 32)"
          />
        )}
      </Svg>
      <Text style={[styles.value, danger && { color: COLORS.error }]}>
        {Number(seconds).toFixed(timed ? 1 : 0)}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  ring: { width: 58, height: 58, alignItems: 'center', justifyContent: 'center' },
  value: { ...TYPE.monoSmall, position: 'absolute', color: COLORS.text },
})
