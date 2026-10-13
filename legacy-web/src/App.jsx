import { useCallback, useEffect, useState } from 'react'
import CheatSheet from './components/CheatSheet.jsx'
import GameScreen from './components/GameScreen.jsx'
import HomeScreen from './components/HomeScreen.jsx'
import ResultsScreen from './components/ResultsScreen.jsx'
import SeatingScreen from './components/SeatingScreen.jsx'
import { TOPIC_MAP, buildRound } from './lib/questions.js'
import { setMuted, unlockAudio } from './lib/sound.js'
import { loadState, recordRound, resetProgress, saveSettings } from './lib/storage.js'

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
    setMuted(!settings.sound)
  }, [settings.sound])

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

  const backHome = useCallback(() => {
    setScreen('home')
    setSummary(null)
    setQuestions([])
    setTopicId(null)
  }, [])

  const reset = useCallback(() => {
    setState(resetProgress())
  }, [])

  const topic = topicId ? TOPIC_MAP[topicId] : null

  return (
    <div className="app">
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
    </div>
  )
}
