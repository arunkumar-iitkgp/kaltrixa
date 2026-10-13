import { ROUND_LENGTHS, TOPICS } from '../lib/questions.js'

export default function HomeScreen({
  bests,
  played,
  settings,
  onSettings,
  onStart,
  onOpenCheatSheet,
  onOpenSeating,
  onReset,
}) {
  return (
    <div className="home">
      <header className="hero">
        <div className="hero-text">
          <p className="eyebrow">Speed Maths &amp; Reasoning Trainer</p>
          <h1>
            Mental Maths <span>Arcade</span>
          </h1>
          <p className="hero-sub">
            Squares &amp; roots to 50, cubes to 30, the fraction–percentage chart, primes to 100,
            divisibility rules 2 → 25, every power you must have on your fingertips, and the twelve
            algebraic identities — recalled, spotted, matched and applied.
          </p>
        </div>
        <div className="hero-actions">
          <button type="button" className="primary" onClick={() => onStart('mixed')}>
            ⚡ Quick play · Mixed
          </button>
          <button type="button" className="ghost" onClick={onOpenCheatSheet}>
            📖 Cheat sheet
          </button>
        </div>
      </header>

      <section className="settings">
        <div className="setting-group">
          <span className="setting-label">Questions per round</span>
          <div className="chips">
            {ROUND_LENGTHS.map((length) => (
              <button
                key={length}
                type="button"
                className={`chip${settings.roundLength === length ? ' active' : ''}`}
                onClick={() => onSettings({ roundLength: length })}
              >
                {length}
              </button>
            ))}
          </div>
        </div>

        <div className="setting-group">
          <span className="setting-label">Mode</span>
          <div className="chips">
            <button
              type="button"
              className={`chip${settings.timed ? ' active' : ''}`}
              onClick={() => onSettings({ timed: true })}
            >
              ⏱ Speed (beat the clock)
            </button>
            <button
              type="button"
              className={`chip${!settings.timed ? ' active' : ''}`}
              onClick={() => onSettings({ timed: false })}
            >
              🧘 Practice (no timer)
            </button>
          </div>
        </div>

        <div className="setting-group">
          <span className="setting-label">Sound</span>
          <div className="chips">
            <button
              type="button"
              className={`chip${settings.sound ? ' active' : ''}`}
              onClick={() => onSettings({ sound: !settings.sound })}
            >
              {settings.sound ? '🔊 On' : '🔇 Off'}
            </button>
          </div>
        </div>
      </section>

      <section className="topic-grid">
        {TOPICS.map((topic) => {
          const best = bests[topic.id]
          return (
            <button
              key={topic.id}
              type="button"
              className={`topic-card accent-${topic.accent}`}
              onClick={() => onStart(topic.id)}
            >
              <span className="topic-icon">{topic.icon}</span>
              <span className="topic-name">{topic.name}</span>
              <span className="topic-blurb">{topic.blurb}</span>
              <span className="topic-foot">
                {best ? (
                  <>
                    <span className="topic-best">Best {best.score}</span>
                    <span className="topic-meta">
                      {best.correct}/{best.total} correct
                    </span>
                  </>
                ) : (
                  <span className="topic-meta">Not played yet</span>
                )}
                {played[topic.id] > 0 && <span className="topic-meta">· {played[topic.id]} rounds</span>}
              </span>
              <span className="topic-cta">
                {topic.id === 'mixed' ? 'Play all topics' : `Play ${topic.name}`} →
              </span>
            </button>
          )
        })}
      </section>

      <section className="reasoning-block">
        <h2 className="section-heading">
          Reasoning puzzles <span className="section-note">no clock — think it through</span>
        </h2>
        <button type="button" className="topic-card accent-indigo reasoning-card" onClick={onOpenSeating}>
          <span className="topic-icon">◯</span>
          <span className="topic-name">Seating Arrangement</span>
          <span className="topic-blurb">
            A table of people and a page of clues — “C is second to the left of A”, “exactly one
            person sits between D and F”. Seat everyone and the site tells you whether every clue
            holds. Circles, triangles, squares, pentagons, hexagons, heptagons and octagons.
          </span>
          <span className="topic-cta">Open puzzles →</span>
        </button>
      </section>

      <footer className="home-footer">
        <p>
          Type your answers — <code>1/3</code>, <code>33 1/3%</code>, <code>1,296</code>,{' '}
          <code>yes</code>/<code>no</code> all work. Press <kbd>Enter</kbd> to answer, <kbd>Esc</kbd> to
          quit a round. In the seating puzzles, tap a person and then a seat.
        </p>
        <button type="button" className="ghost danger" onClick={onReset}>
          Reset progress
        </button>
      </footer>
    </div>
  )
}
