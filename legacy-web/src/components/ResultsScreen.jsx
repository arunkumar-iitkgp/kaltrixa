import QuestionDisplay from './QuestionDisplay.jsx'

export default function ResultsScreen({ summary, isBest, onReplay, onHome }) {
  const { score, correct, total, history, duration, bestStreak, hints, time } = summary
  const accuracy = Math.round((correct / total) * 100)
  const avg = (time / total).toFixed(1)

  const verdict =
    accuracy === 100
      ? 'Flawless. You have these memorised. 🏆'
      : accuracy >= 80
        ? 'Strong round — keep pushing the speed. 💪'
        : accuracy >= 50
          ? 'Good base. Review the misses below and go again. 📘'
          : 'Revisit the cheat sheet, then try a practice round. 🧠'

  return (
    <div className="results">
      <header className="results-head">
        <p className="eyebrow">{summary.topicName} · round complete</p>
        <div className="score-bubble">
          <strong>{score}</strong>
          <span>points</span>
        </div>
        {isBest && <span className="new-best">★ New personal best</span>}
        <p className="verdict">{verdict}</p>
      </header>

      <section className="stat-grid">
        <div className="stat">
          <span className="stat-label">Correct</span>
          <strong>
            {correct}/{total}
          </strong>
        </div>
        <div className="stat">
          <span className="stat-label">Accuracy</span>
          <strong>{accuracy}%</strong>
        </div>
        <div className="stat">
          <span className="stat-label">Avg / question</span>
          <strong>{avg}s</strong>
        </div>
        <div className="stat">
          <span className="stat-label">Best streak</span>
          <strong>{bestStreak}×</strong>
        </div>
        <div className="stat">
          <span className="stat-label">Round time</span>
          <strong>{Math.round(duration)}s</strong>
        </div>
        <div className="stat">
          <span className="stat-label">Hints used</span>
          <strong>{hints}</strong>
        </div>
      </section>

      <div className="results-actions">
        <button type="button" className="primary" onClick={onReplay}>
          ↻ Play again
        </button>
        <button type="button" className="ghost" onClick={onHome}>
          Choose another topic
        </button>
      </div>

      <section className="review">
        <h2>Review</h2>
        {history.map((item, i) => (
          <details key={i} className={`review-row ${item.correct ? 'ok' : 'bad'}`}>
            <summary>
              <span className="review-mark">{item.correct ? '✓' : item.timedOut ? '⏱' : '✗'}</span>
              <span className="review-prompt">
                <QuestionDisplay display={item.question.display} />
              </span>
              <span className="review-answer">
                {item.correct ? (
                  <>{item.question.answerDisplay}</>
                ) : (
                  <>
                    <s>{item.raw?.trim() ? item.raw.trim() : item.timedOut ? 'timed out' : 'skipped'}</s>{' '}
                    → <strong>{item.question.answerDisplay}</strong>
                  </>
                )}
              </span>
              <span className="review-time">{item.elapsed.toFixed(1)}s</span>
            </summary>
            <div className="review-body">
              <p className="review-question">{item.question.promptText}</p>
              <ol className="solution">
                {item.question.solution.map((line, j) => (
                  <li key={j}>{line}</li>
                ))}
              </ol>
            </div>
          </details>
        ))}
      </section>
    </div>
  )
}
