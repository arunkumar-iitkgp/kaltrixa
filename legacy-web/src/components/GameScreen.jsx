import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { matchedPairs } from '../lib/identities.js'
import { checkAnswer } from '../lib/parse.js'
import { sounds } from '../lib/sound.js'
import QuestionDisplay, { MathText } from './QuestionDisplay.jsx'
import TimerRing from './TimerRing.jsx'

const BASE_POINTS = 10
const MAX_SPEED_BONUS = 5

export default function GameScreen({ topic, questions, timed, onFinish, onQuit }) {
  const [index, setIndex] = useState(0)
  const [input, setInput] = useState('')
  const [pairs, setPairs] = useState({})
  const [activeLeft, setActiveLeft] = useState(null)
  const [phase, setPhase] = useState('asking')
  const [result, setResult] = useState(null)
  const [hintShown, setHintShown] = useState(false)
  const [score, setScore] = useState(0)
  const [streak, setStreak] = useState(0)
  const [clock, setClock] = useState(0)
  const [stats, setStats] = useState({ correct: 0, bestStreak: 0, hints: 0, time: 0 })

  const inputRef = useRef(null)
  const startedAt = useRef(0)
  const questionStart = useRef(0)
  const history = useRef([])

  const question = questions[index]
  const total = questions.length

  /* ---------------- picked and paired answers ---------------- */
  const isChoice = question.kind === 'choice'
  const isMatch = question.kind === 'match'
  const matchedCount = Object.keys(pairs).length

  const ownerOf = (rightKey) => Object.keys(pairs).find((left) => pairs[left] === rightKey)

  const withoutPair = (leftKey) =>
    Object.fromEntries(Object.entries(pairs).filter(([key]) => key !== leftKey))

  const tapLeft = (key) => {
    setActiveLeft((current) => (current === key ? null : key))
    if (pairs[key]) setPairs(withoutPair(key))
  }

  const tapRight = (rightKey) => {
    const seated = ownerOf(rightKey)
    if (!activeLeft) {
      if (seated) setPairs(withoutPair(seated))
      return
    }
    setPairs((current) => {
      const next = Object.fromEntries(
        Object.entries(current).filter(([left, right]) => right !== rightKey && left !== activeLeft),
      )
      next[activeLeft] = rightKey
      return next
    })
    setActiveLeft(null)
  }

  /** The pairing the player built, written the way identities.js writes it. */
  const pairingSubmission = () =>
    question.pairs
      .filter((pair) => pairs[pair.key])
      .map((pair) => {
        const rhs = question.right.find((tile) => tile.key === pairs[pair.key])?.text ?? ''
        return `${pair.lhs} → ${rhs}`
      })
      .join(' | ')

  /* ---------------- question timer ---------------- */
  useEffect(() => {
    if (phase !== 'asking') return undefined
    const start = Date.now()
    questionStart.current = start
    if (startedAt.current === 0) startedAt.current = start
    const id = setInterval(() => setClock((Date.now() - start) / 1000), 100)
    return () => clearInterval(id)
  }, [phase, index])

  const submit = useCallback(
    (raw, { timedOut = false, skipped = false } = {}) => {
      if (phase !== 'asking') return
      const elapsed = (Date.now() - questionStart.current) / 1000
      const check = timedOut || skipped ? { correct: false } : checkAnswer(question, raw ?? input)

      const speedBonus =
        check.correct && timed && !hintShown
          ? Math.ceil(Math.max(0, question.seconds - elapsed) / question.seconds * MAX_SPEED_BONUS)
          : 0
      const streakBonus = check.correct ? Math.min(streak, 5) * 2 : 0
      const points = check.correct ? BASE_POINTS + speedBonus + streakBonus : 0

      const nextStreak = check.correct ? streak + 1 : 0

      setScore((value) => value + points)
      setStreak(nextStreak)
      setStats((s) => ({
        ...s,
        correct: s.correct + (check.correct ? 1 : 0),
        bestStreak: Math.max(s.bestStreak, nextStreak),
        time: s.time + elapsed,
      }))

      setResult({
        correct: check.correct,
        timedOut,
        skipped,
        feedback: check,
        points,
        speedBonus,
        streakBonus,
        elapsed,
        raw: raw ?? input,
      })
      setPhase('feedback')
      history.current.push({ question, raw: raw ?? input, correct: check.correct, timedOut, skipped, elapsed, points })

      if (check.correct) sounds.correct()
      else if (timedOut) sounds.timeout()
      else sounds.wrong()
    },
    [phase, question, input, timed, hintShown, streak],
  )

  /* ---------------- timeout ---------------- */
  useEffect(() => {
    if (timed && phase === 'asking' && clock >= question.seconds) submit(input, { timedOut: true })
  }, [clock, phase, timed, question.seconds, submit, input])

  /* ---------------- focus ---------------- */
  useEffect(() => {
    if (phase === 'asking') inputRef.current?.focus()
  }, [phase, index])

  const next = useCallback(() => {
    if (index + 1 >= total) {
      sounds.finish()
      onFinish({
        topicId: topic.id,
        topicName: topic.name,
        score,
        correct: history.current.filter((h) => h.correct).length,
        total,
        history: history.current,
        duration: (Date.now() - startedAt.current) / 1000,
        bestStreak: stats.bestStreak,
        hints: stats.hints,
        time: stats.time,
      })
      return
    }
    setIndex((i) => i + 1)
    setClock(0)
    setInput('')
    setPairs({})
    setActiveLeft(null)
    setResult(null)
    setHintShown(false)
    setPhase('asking')
  }, [index, total, score, stats, topic, onFinish])

  /* ---------------- keyboard ---------------- */
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onQuit()
      if (event.key === 'Enter' && phase === 'feedback') {
        event.preventDefault()
        next()
        return
      }
      if (phase !== 'asking') return
      // 1…4 pick a tile on a multiple-choice question.
      if (isChoice && /^[1-9]$/.test(event.key)) {
        const option = question.options[Number(event.key) - 1]
        if (option) {
          event.preventDefault()
          submit(option)
        }
        return
      }
      if (isMatch && event.key === 'Enter' && matchedCount === question.pairs.length) {
        event.preventDefault()
        submit(pairingSubmission())
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  const showHint = () => {
    if (hintShown) return
    setHintShown(true)
    setStats((s) => ({ ...s, hints: s.hints + 1 }))
  }

  const remaining = Math.max(0, question.seconds - clock)
  const progressPct = useMemo(() => ((index + (phase === 'feedback' ? 1 : 0)) / total) * 100, [index, phase, total])

  return (
    <div className={`game accent-${question.accent}`}>
      <header className="game-bar">
        <button type="button" className="ghost" onClick={onQuit}>
          ← Quit
        </button>
        <div className="game-progress" aria-hidden="true">
          <div className="game-progress-fill" style={{ width: `${progressPct}%` }} />
        </div>
        <div className="game-score">
          <span className="label">Score</span>
          <strong>{score}</strong>
        </div>
        <div className="game-streak">
          <span className="label">Streak</span>
          <strong>{streak > 0 ? `${streak}×` : '—'}</strong>
        </div>
      </header>

      <main className="game-body">
        <div className="question-meta">
          <span className="question-count">
            {topic.name} · Q{index + 1}/{total}
          </span>
          {timed && <TimerRing seconds={remaining} total={question.seconds} timed />}
        </div>

        <p className="question-label">{question.label}</p>
        <p className="question-text">{question.promptText}</p>
        {question.display && (
          <div className="question-prompt">
            <QuestionDisplay display={question.display} />
          </div>
        )}

        {hintShown && phase === 'asking' && (
          <p className="hint-line">
            <strong>Hint:</strong> {question.hint}
          </p>
        )}

        {phase === 'asking' ? (
          <>
            {isChoice && (
              <div className="choice-grid" role="group" aria-label="Pick the piece that completes it">
                {question.options.map((option, i) => (
                  <button
                    key={option}
                    type="button"
                    className="choice-option"
                    onClick={() => submit(option)}
                  >
                    <span className="choice-index">{i + 1}</span>
                    <MathText text={option} />
                  </button>
                ))}
              </div>
            )}

            {isMatch && (
              <div className="match-board">
                {['left', 'right'].map((side) => (
                  <div className={`match-col ${side}`} key={side}>
                    <span className="setting-label">
                      {side === 'left' ? 'Left sides' : 'Right sides'}
                    </span>
                    {question[side].map((tile) => {
                      const taken = side === 'left' ? pairs[tile.key] : ownerOf(tile.key)
                      const active = side === 'left' && activeLeft === tile.key
                      return (
                        <button
                          key={tile.key}
                          type="button"
                          className={`match-tile${taken ? ' paired' : ''}${active ? ' active' : ''}`}
                          onClick={() => (side === 'left' ? tapLeft(tile.key) : tapRight(tile.key))}
                        >
                          <MathText text={tile.text} />
                        </button>
                      )
                    })}
                  </div>
                ))}
              </div>
            )}

            <form
              className="answer-form"
              onSubmit={(event) => {
                event.preventDefault()
                submit(isMatch ? pairingSubmission() : input)
              }}
            >
              {!isChoice && !isMatch && (
                <input
                  ref={inputRef}
                  className="answer-input"
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  placeholder={question.inputHint}
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck="false"
                  inputMode="text"
                  aria-label="Your answer"
                />
              )}
              {!isChoice && (
                <button
                  type="submit"
                  className="primary"
                  disabled={isMatch ? matchedCount < question.pairs.length : !input.trim()}
                >
                  {isMatch ? `Check my pairs (${matchedCount}/${question.pairs.length})` : 'Enter'}
                </button>
              )}
              {question.kind === 'yesno' && (
              <div className="quick-answers">
                <button type="button" className="chip" onClick={() => submit('yes')}>
                  Yes
                </button>
                <button type="button" className="chip" onClick={() => submit('no')}>
                  No
                </button>
              </div>
            )}
              <div className="answer-tools">
                {isChoice && <span className="topic-meta">tap an option, or press 1–4</span>}
                {isMatch && <span className="topic-meta">tap a left tile, then its right side</span>}
                <button type="button" className="ghost" onClick={showHint} disabled={hintShown}>
                  Need a hint?
                </button>
                <button type="button" className="ghost" onClick={() => submit('', { skipped: true })}>
                  Show the answer
                </button>
              </div>
            </form>
          </>
        ) : (
          <div className={`feedback ${result.correct ? 'ok' : 'bad'}`}>
            <div className="feedback-head">
              <span className="feedback-badge">{result.correct ? '✓ Correct' : result.timedOut ? '⏱ Time up' : '✗ Not quite'}</span>
              {result.correct ? (
                <span className="feedback-points">
                  +{result.points}
                  {result.speedBonus > 0 && <small> (speed +{result.speedBonus})</small>}
                </span>
              ) : (
                <span className="feedback-points zero">+0</span>
              )}
            </div>

            <p className="feedback-answer">
              {result.correct ? (
                <>Answer: <strong>{question.answerDisplay}</strong></>
              ) : (
                <>
                  Correct answer: <strong>{question.answerDisplay}</strong>
                  {result.raw?.trim() && (
                    <>
                      {' · '}you {isChoice || isMatch ? 'picked' : 'typed'}{' '}
                      <em>{result.raw.trim()}</em>
                      {result.feedback?.needFraction && ' (answer must be a fraction, e.g. 1/3)'}
                      {result.feedback?.invalid && ' (not a number)'}
                    </>
                  )}
                </>
              )}
            </p>

            {isMatch && !result.correct && (
              <p className="feedback-answer">
                {matchedPairs(question, result.raw)} of {question.pairs.length} pairs are real pairs.
              </p>
            )}

            <ol className="solution">
              {question.solution.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ol>

            <button type="button" className="primary" onClick={next}>
              {index + 1 >= total ? 'See results →' : 'Next question →'}
            </button>
            <span className="enter-note">press Enter</span>
          </div>
        )}
      </main>
    </div>
  )
}
