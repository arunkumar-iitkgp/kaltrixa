import { useCallback, useEffect, useRef, useState } from 'react'
import { BackHandler, Platform, StyleSheet, View } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import { useFonts } from 'expo-font'
import {
  IBMPlexSans_400Regular,
  IBMPlexSans_500Medium,
  IBMPlexSans_600SemiBold,
  IBMPlexSans_700Bold,
} from '@expo-google-fonts/ibm-plex-sans'
import { IBMPlexMono_400Regular } from '@expo-google-fonts/ibm-plex-mono'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import CheatSheet from './src/components/CheatSheet.jsx'
import GameScreen from './src/components/GameScreen.jsx'
import HomeScreen from './src/components/HomeScreen.jsx'
import AccountsScreen from './src/components/AccountsScreen.jsx'
import LoginScreen from './src/components/LoginScreen.jsx'
import SplashScreen from './src/components/SplashScreen.jsx'
import ResultsScreen from './src/components/ResultsScreen.jsx'
import { TOPIC_MAP, buildRound } from './src/lib/questions.js'
import { missedLabel } from './src/lib/review.js'
import { setMuted, unlockAudio } from './src/lib/sound.js'
import { clearAccountData, initStorage, loadState, recordRound, resetProgress, saveSettings } from './src/lib/storage.js'
import {
  saveAccountName,
  signOutAccount,
  watchAuthUser,
} from './src/lib/firebase.js'
import { signInWithGoogleAccount, signOutGoogleAccount } from './src/lib/googleSignin'
import { revokeSessionOnServer } from './src/lib/sessionApi.js'
import usePro from './src/hooks/usePro.js'
import { COLORS } from './src/theme.js'

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    IBMPlexSans_400Regular,
    IBMPlexSans_500Medium,
    IBMPlexSans_600SemiBold,
    IBMPlexSans_700Bold,
    IBMPlexMono_400Regular,
  })

  if (!fontsLoaded && !fontError) {
    return <View style={styles.loading} />
  }

  return <AppContent />
}

function AppContent() {
  const [state, setState] = useState(loadState)
  const [screen, setScreen] = useState('home')
  const [topicId, setTopicId] = useState(null)
  const [questions, setQuestions] = useState([])
  const [roundKey, setRoundKey] = useState(0)
  const [summary, setSummary] = useState(null)
  const [isBest, setIsBest] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [sheetSection, setSheetSection] = useState(null)
  const [user, setUser] = useState(null)
  const [authReady, setAuthReady] = useState(false)
  const [splashDone, setSplashDone] = useState(false)
  const [settingsSheetOpen, setSettingsSheetOpen] = useState(false)
  const nameTimer = useRef(null)

  const { settings, bests, stats } = state
  const pro = usePro(user)

  useEffect(() => {
    initStorage().then(setState)
  }, [])

  useEffect(() => watchAuthUser((value) => { setUser(value); setAuthReady(true) }), [])

  useEffect(() => {
    const timer = setTimeout(() => setSplashDone(true), 2500)
    return () => clearTimeout(timer)
  }, [])

  useEffect(() => () => clearTimeout(nameTimer.current), [])

  useEffect(() => {
    setMuted(!settings.sound)
  }, [settings.sound])

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return
    const root = document.documentElement
    root.style.setProperty('--radius-surface', '12px')
    root.style.setProperty('--radius-pill', '9999px')
  }, [])

  const backHome = useCallback(() => {
    setScreen('home')
    setSummary(null)
    setQuestions([])
    setTopicId(null)
    setSheetOpen(false)
    setSheetSection(null)
  }, [])

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (sheetOpen) {
        setSheetOpen(false)
        return true
      }
      if (screen !== 'home') {
        backHome()
        return true
      }
      return false
    })
    return () => sub.remove()
  }, [sheetOpen, screen, backHome])

  const updateSettings = useCallback((patch) => {
    setState(saveSettings(patch))
    unlockAudio()
    if (typeof patch.name === 'string' && patch.name.trim()) {
      clearTimeout(nameTimer.current)
      nameTimer.current = setTimeout(() => saveAccountName(patch.name.trim()), 800)
    }
  }, [])

  const signInGoogle = useCallback(async () => {
    const firebaseUser = await signInWithGoogleAccount()
    if (!firebaseUser) return
    const name = (firebaseUser.displayName ?? '').trim()
    if (name) setState(saveSettings({ name }))
    unlockAudio()
  }, [])

  const signOutGoogle = useCallback(async () => {
    await revokeSessionOnServer()
    await signOutGoogleAccount()
    await signOutAccount()
    clearAccountData()
  }, [])

  const start = useCallback(
    (id) => {
      unlockAudio()
      setTopicId(id)
      setQuestions(buildRound(id, settings.roundLength))
      setRoundKey((key) => key + 1)
      setScreen('play')
    },
    [settings.roundLength],
  )

  const finish = useCallback((result) => {
    const missed = (result.history ?? [])
      .filter((item) => !item.correct)
      .map((item) => ({ label: missedLabel(item.question) }))
    const { state: nextState, isBest: best } = recordRound(result.topicId, {
      score: result.score,
      correct: result.correct,
      total: result.total,
      time: result.time,
      missed,
    })
    setState(nextState)
    setIsBest(best)
    setSummary(result)
    setScreen('results')
  }, [])

  const reset = useCallback(() => {
    setState(resetProgress())
  }, [])

  const openCheatSheet = useCallback((section = null) => {
    setSheetSection(section)
    setSheetOpen(true)
  }, [])

  const openSettings = useCallback(() => {
    setScreen('home')
    setSettingsSheetOpen(true)
  }, [])

  const topic = topicId ? TOPIC_MAP[topicId] : null

  if (!authReady || !splashDone) {
    return <SplashScreen />
  }

  if (!user) {
    return (
      <View style={styles.app}>
        <StatusBar style="dark" />
        <LoginScreen onSignIn={signInGoogle} />
      </View>
    )
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <SafeAreaView style={styles.app} edges={['top', 'left', 'right']}>
        <View style={styles.inner}>
          {screen === 'home' && (
            <HomeScreen
              settingsSheetOpen={settingsSheetOpen}
              onSettingsSheetChange={setSettingsSheetOpen}
              bests={bests}
              settings={settings}
              stats={stats}
              user={user}
              pro={pro}
              onSettings={updateSettings}
              onGoogleSignIn={signInGoogle}
              onGoogleSignOut={signOutGoogle}
              onStart={start}
              onOpenCheatSheet={() => openCheatSheet(null)}
              onReset={reset}
              onAccounts={() => setScreen('accounts')}
            />
          )}

          {screen === 'play' && topic && (
            <GameScreen
              key={roundKey}
              topic={topic}
              questions={questions}
              timed={settings.timed}
              onFinish={finish}
              onQuit={backHome}
              onOpenCheatSheet={openCheatSheet}
            />
          )}

          {screen === 'results' && summary && (
            <ResultsScreen
              summary={summary}
              isBest={isBest}
              onReplay={() => start(summary.topicId)}
              onHome={backHome}
            />
          )}

          {screen === 'accounts' && (
            <AccountsScreen
              user={user}
              pro={pro}
              onHome={backHome}
              onCheatSheet={() => openCheatSheet(null)}
              onSettings={openSettings}
            />
          )}

          {sheetOpen && <CheatSheet section={sheetSection} onClose={() => setSheetOpen(false)} />}
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  )
}

const styles = StyleSheet.create({
  loading: { flex: 1, backgroundColor: COLORS.night },
  app: { flex: 1, backgroundColor: COLORS.night },
  inner: { flex: 1 },
})
