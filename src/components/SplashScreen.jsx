import { StyleSheet, View, Image } from 'react-native'
import { COLORS } from '../theme.js'

export default function SplashScreen() {
  return (
    <View style={styles.screen}>
      <Image
        source={require('../../assets/splash.gif')}
        style={styles.image}
        resizeMode="contain"
      />
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg, alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
})
