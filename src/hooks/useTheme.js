import { useColorScheme } from 'react-native'
import { themes } from '../theme.js'

export function useTheme() {
  const scheme = useColorScheme()
  return scheme === 'dark' ? themes.dark : themes.light
}

export default useTheme