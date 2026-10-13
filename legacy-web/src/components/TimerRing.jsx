/** Circular timer: counts down in Speed mode, counts up in Practice mode. */
export default function TimerRing({ seconds, total, timed }) {
  const fraction = timed ? Math.max(0, Math.min(1, seconds / total)) : 0
  const radius = 26
  const circumference = 2 * Math.PI * radius
  const danger = timed && seconds <= Math.min(3, total * 0.3)

  return (
    <div className={`timer-ring${danger ? ' danger' : ''}`} aria-hidden="true">
      <svg viewBox="0 0 64 64">
        <circle className="timer-base" cx="32" cy="32" r={radius} />
        {timed && (
          <circle
            className="timer-track"
            cx="32"
            cy="32"
            r={radius}
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - fraction)}
          />
        )}
      </svg>
      <span className="timer-value">{Number(seconds).toFixed(timed ? 1 : 0)}</span>
    </div>
  )
}
