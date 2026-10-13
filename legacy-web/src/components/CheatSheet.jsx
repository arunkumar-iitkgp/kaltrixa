import { useEffect, useState } from 'react'
import {
  CUBES,
  DIVISIBILITY_RULES,
  DIVISIBILITY_TIP,
  PERCENTAGE_CHART,
  POWER_TABLE,
  PRIMES,
  PRIME_LIMIT,
  SQUARES,
} from '../data/tables.js'
import { fmt } from '../lib/format.js'
import { IDENTITIES } from '../lib/identities.js'
import { CI_TABLE, CI_TIP, CI_YEARS } from '../lib/interest.js'
import { SHAPES } from '../lib/mensuration.js'
import { MathText } from './QuestionDisplay.jsx'
import ShapeFigure from './ShapeFigure.jsx'

const TABS = [
  { id: 'mensuration', label: 'Mensuration' },
  { id: 'interest', label: 'Compound Interest' },
  { id: 'identities', label: 'Identities' },
  { id: 'powers', label: 'Powers' },
  { id: 'percentage', label: 'Percentage' },
  { id: 'divisibility', label: 'Divisibility' },
  { id: 'roots', label: 'Squares & Cubes' },
  { id: 'primes', label: 'Primes 1–100' },
]

export default function CheatSheet({ onClose }) {
  const [tab, setTab] = useState('identities')

  useEffect(() => {
    const onKeyDown = (event) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div className="modal" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true">
        <header className="modal-head">
          <h2>Cheat sheet</h2>
          <button type="button" className="ghost" onClick={onClose}>
            ✕ Close
          </button>
        </header>

        <nav className="tabs">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`chip${tab === t.id ? ' active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>

        <div className="modal-body">
          {tab === 'mensuration' &&
            ['2d', '3d'].map((kind) => (
              <section key={kind}>
                <h3 className="sheet-heading">{kind === '2d' ? '2D shapes' : '3D shapes'}</h3>
                <div className="mensuration-grid">
                  {SHAPES.filter((shape) => shape.kind === kind).map((shape) => (
                    <div key={shape.id} className="mensuration-card">
                      <ShapeFigure
                        shape={shape.id}
                        dims={Object.fromEntries(shape.dims.map((key) => [key, key]))}
                      />
                      <h3>{shape.name}</h3>
                      <div className="mensuration-formulas">
                        {shape.asks.map((ask) => (
                          <div key={ask.id}>
                            <span className="q">{ask.label}</span>
                            <span className="f">{ask.formula}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}

          {tab === 'interest' && (
            <>
              <h3 className="sheet-heading">Compound interest — the multiply-by-11 chart</h3>
              <table className="sheet-table ci-table">
                <thead>
                  <tr>
                    <th>Years</th>
                    {Array.from({ length: CI_YEARS }, (_, i) => (
                      <th key={i}>{i === 0 ? 'x' : <MathText text={`x^${i + 1}`} />}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {CI_TABLE.map(({ years, coefficients }) => (
                    <tr key={years}>
                      <td className="num">{years}</td>
                      {Array.from({ length: CI_YEARS }, (_, i) => (
                        <td key={i} className={`num${coefficients[i] ? '' : ' blank'}`}>
                          {coefficients[i] ?? '·'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="tip">
                Amount = P × (1 + R/100)<sup>n</sup> = P × (1 + row · x), with x = R/100 — the row
                being the year's line in the chart above.
              </p>
              <ul className="tip-list">
                {CI_TIP.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </>
          )}

          {tab === 'identities' && (
            <table className="sheet-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Identity</th>
                  <th>Name</th>
                </tr>
              </thead>
              <tbody>
                {IDENTITIES.map((item) => (
                  <tr key={item.id}>
                    <td className="num">{item.numeral}</td>
                    <td className="example">
                      <MathText text={`${item.lhs} = ${item.rhs}`} />
                    </td>
                    <td>{item.name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'powers' && (
            <div className="power-grid">
              {POWER_TABLE.map(({ base, rows }) => (
                <div key={base} className="power-card">
                  <h3>Powers of {base}</h3>
                  {rows.map(({ exp, value }) => (
                    <p key={exp}>
                      {base}
                      <sup>{exp}</sup> = {fmt(value)}
                    </p>
                  ))}
                </div>
              ))}
            </div>
          )}

          {tab === 'percentage' && (
            <table className="sheet-table">
              <thead>
                <tr>
                  <th>Fraction</th>
                  <th>Percentage</th>
                  <th>As mixed fraction</th>
                </tr>
              </thead>
              <tbody>
                {PERCENTAGE_CHART.map((row) => (
                  <tr key={`${row.num}/${row.den}`}>
                    <td>
                      {row.num}/{row.den}
                    </td>
                    <td>{row.percentLabel}</td>
                    <td>{row.mixedLabel}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'divisibility' && (
            <>
              <table className="sheet-table">
                <thead>
                  <tr>
                    <th>Number</th>
                    <th>Rule</th>
                    <th>Example</th>
                  </tr>
                </thead>
                <tbody>
                  {DIVISIBILITY_RULES.map((row) => (
                    <tr key={row.d}>
                      <td className="num">{row.d}</td>
                      <td>{row.rule}</td>
                      <td className="example">{row.example}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="tip">{DIVISIBILITY_TIP}</p>
            </>
          )}

          {tab === 'roots' && (
            <div className="roots-grid">
              <table className="sheet-table compact">
                <thead>
                  <tr>
                    <th>n</th>
                    <th>n²</th>
                  </tr>
                </thead>
                <tbody>
                  {SQUARES.map(({ n, value }) => (
                    <tr key={n}>
                      <td className="num">{n}</td>
                      <td className="num">{fmt(value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <table className="sheet-table compact">
                <thead>
                  <tr>
                    <th>n</th>
                    <th>n³</th>
                  </tr>
                </thead>
                <tbody>
                  {CUBES.map(({ n, value }) => (
                    <tr key={n}>
                      <td className="num">{n}</td>
                      <td className="num">{fmt(value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'primes' && (
            <>
              <p className="tip">
                {PRIMES.length} primes between 1 and {PRIME_LIMIT}.
              </p>
              <div className="prime-list">
                {Array.from({ length: PRIME_LIMIT }, (_, i) => i + 1).map((n) => (
                  <span key={n} className={PRIMES.includes(n) ? 'prime' : ''}>
                    {n}
                  </span>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
