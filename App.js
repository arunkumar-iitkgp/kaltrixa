import { useCallback, useEffect, useState } from 'react'
import { BackHandler, StyleSheet, View } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import CheatSheet from './src/components/CheatSheet.jsx'
import GameScreen from './src/components/GameScreen.jsx'
import HomeScreen from './src/components/HomeScreen.jsx'
import ResultsScreen from './src/components/ResultsScreen.jsx'
import SeatingScreen from './src/components/SeatingScreen.jsx'
import { TOPIC_MAP, buildRound } from './src/lib/questions.js'
import { setMuted, unlockAudio } from './src/lib/sound.js'
import { initStorage, loadState, recordRound, resetProgress, saveSettings } from './src/lib/storage.js'
import { COLORS } from './src/theme.js'

export default function App() {
  const [state, setState] = useState(loadState)
  const [screen, setScreen] = useState('home')
  const [topicId, setTopicId] = useState(null)
  const [questions, setQuestions] = useState([])
  const [roundKey, setRoundKey] = useState(0)
  const [summary, setSummary] = useState(null)
  const [isBest, setIsBest] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)

  const { settings, bests, played } = state

  useEffect(() => {
    initStorage().then(setState)
  }, [])

  useEffect(() => {
    setMuted(!settings.sound)
  }, [settings.sound])

  const backHome = useCallback(() => {
    setScreen('home')
    setSummary(null)
    setQuestions([])
    setTopicId(null)
    setSheetOpen(false)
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
    const { state: nextState, isBest: best } = recordRound(result.topicId, {
      score: result.score,
      correct: result.correct,
      total: result.total,
    })
    setState(nextState)
    setIsBest(best)
    setSummary(result)
    setScreen('results')
  }, [])

  const reset = useCallback(() => {
    setState(resetProgress())
  }, [])

  const topic = topicId ? TOPIC_MAP[topicId] : null

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <SafeAreaView style={styles.app} edges={['top', 'left', 'right']}>
        <View style={styles.inner}>
          {screen === 'home' && (
            <HomeScreen
              bests={bests}
              played={played}
              settings={settings}
              onSettings={updateSettings}
              onStart={start}
              onOpenCheatSheet={() => setSheetOpen(true)}
              onOpenSeating={() => {
                setScreen('seating')
                unlockAudio()
              }}
              onReset={reset}
            />
          )}

          {screen === 'seating' && <SeatingScreen onQuit={backHome} />}

          {screen === 'play' && topic && (
            <GameScreen
              key={roundKey}
              topic={topic}
              questions={questions}
              timed={settings.timed}
              onFinish={finish}
              onQuit={backHome}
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

          {sheetOpen && <CheatSheet onClose={() => setSheetOpen(false)} />}
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  )
}

const styles = StyleSheet.create({
  app: { flex: 1, backgroundColor: COLORS.bg },
  inner: { flex: 1 },
})
