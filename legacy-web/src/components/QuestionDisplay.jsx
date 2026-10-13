import { fmt } from '../lib/format.js'
import ShapeFigure from './ShapeFigure.jsx'

/**
 * Renders maths as it is written on the board: `^2` becomes a superscript and
 * `▢` the blank box the player is filling in. Identity strings already use the
 * real characters (a², −), so this only has to handle those two marks.
 */
export function MathText({ text }) {
  const parts = String(text ?? '').split(/(\^\d+|▢)/g)
  return (
    <>
      {parts.map((part, i) => {
        if (!part) return null
        if (part.startsWith('^')) return <sup key={i}>{part.slice(1)}</sup>
        if (part === '▢') {
          return (
            <span key={i} className="prompt-blank" aria-label="the missing piece">
              ?
            </span>
          )
        }
        return part
      })}
    </>
  )
}

/** Renders a question prompt from its structured `display` descriptor. */
export default function QuestionDisplay({ display }) {
  if (!display) return null

  switch (display.kind) {
    case 'power':
      return (
        <span className="prompt-power">
          {display.base}
          <sup>{display.exp}</sup>
        </span>
      )

    case 'powerMissingExp':
      return (
        <span className="prompt-power">
          {display.base}
          <sup className="unknown">?</sup>
          <span className="prompt-equals">=</span>
          {fmt(display.value)}
        </span>
      )

    case 'powerMissingBase':
      return (
        <span className="prompt-power">
          <span className="unknown">?</span>
          <sup>{display.exp}</sup>
          <span className="prompt-equals">=</span>
          {fmt(display.value)}
        </span>
      )

    case 'fraction':
      return (
        <span className="prompt-fraction">
          <span className="prompt-fraction-num">{display.num}</span>
          <span className="prompt-fraction-den">{display.den}</span>
        </span>
      )

    case 'math':
      return (
        <span className="prompt-math">
          <MathText text={display.text} />
        </span>
      )

    case 'figure':
      return <ShapeFigure shape={display.shape} dims={display.dims} name={display.name} />

    default:
      return <span className="prompt-plain">{display.text}</span>
  }
}
