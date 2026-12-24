import { useState } from 'react'
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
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
import { COLORS, TYPE, TABULAR, radii } from '../theme.js'
import { GhostButton } from '../ui.jsx'
import { MathText } from './QuestionDisplay.jsx'
import ShapeFigure from './ShapeFigure.jsx'

/* `weights` is optional: a table that names none gets equal columns. */
function Row({ cells, weights = [], header, accent }) {
  return (
    <View style={[styles.tr, header && styles.thead]}>
      {cells.map((cell, i) => (
        <View key={i} style={[styles.td, weights[i] ? { flex: weights[i] } : { flex: 1 }]}>
          {typeof cell === 'string' || typeof cell === 'number' ? (
            <Text style={[styles.tdText, header && styles.thText, header && accent ? { color: accent } : null]}>
              {cell}
            </Text>
          ) : (
            cell
          )}
        </View>
      ))}
    </View>
  )
}

function Table({ headers, rows, weights, accent }) {
  return (
    <View style={styles.table}>
      {headers && <Row cells={headers} weights={weights} header accent={accent} />}
      {rows.map((cells, i) => (
        <Row key={i} cells={cells} weights={weights} />
      ))}
    </View>
  )
}

/* ------------------------------------------------------------------ *
 * The eight categories. Each one is a header on the sheet, expanded in
 * place — see <Section> below.
 * ------------------------------------------------------------------ */

function Mensuration() {
  return (
    <>
      {['2d', '3d'].map((kind) => (
        <View key={kind} style={{ gap: 10 }}>
          <Text style={styles.heading}>{kind === '2d' ? '2D shapes' : '3D shapes'}</Text>
          {SHAPES.filter((shape) => shape.kind === kind).map((shape) => (
            <View key={shape.id} style={styles.mCard}>
              <ShapeFigure
                shape={shape.id}
                dims={Object.fromEntries(shape.dims.map((key) => [key, key]))}
                width={150}
              />
              <Text style={styles.mName}>{shape.name}</Text>
              {shape.asks.map((ask) => (
                <View key={ask.id} style={styles.mAsk}>
                  <Text style={styles.mLabel}>{ask.label}</Text>
                  <Text style={styles.mFormula}>{ask.formula}</Text>
                </View>
              ))}
            </View>
          ))}
        </View>
      ))}
    </>
  )
}

function CompoundInterest() {
  return (
    <>
      <Text style={styles.heading}>Compound interest — the multiply-by-11 chart</Text>
      <Table
        headers={[
          'Yr',
          ...Array.from({ length: CI_YEARS }, (_, i) =>
            i === 0 ? 'x' : <MathText key={i} text={`x^${i + 1}`} style={styles.thText} />,
          ),
        ]}
        rows={CI_TABLE.map(({ years, coefficients }) => [
          String(years),
          ...Array.from({ length: CI_YEARS }, (_, i) => String(coefficients[i] ?? '·')),
        ])}
      />
      <Text style={styles.tip}>
        Amount = P × (1 + R/100)^n = P × (1 + row · x), with x = R/100 — the row being the year&apos;s
        line in the chart above.
      </Text>
      {CI_TIP.map((line) => (
        <Text key={line} style={styles.tip}>
          • {line}
        </Text>
      ))}
    </>
  )
}

function Identities() {
  return (
    <Table
      headers={['#', 'Identity', 'Name']}
      weights={[0.5, 2, 1.4]}
      rows={IDENTITIES.map((item) => [
        String(item.numeral),
        <MathText key={item.id} text={`${item.lhs} = ${item.rhs}`} style={styles.tdText} />,
        item.name,
      ])}
    />
  )
}

function Powers() {
  return (
    <>
      {POWER_TABLE.map(({ base, rows }) => (
        <View key={base} style={styles.powerCard}>
          <Text style={styles.powerTitle}>Powers of {base}</Text>
          <View style={styles.powerGrid}>
            {rows.map(({ exp, value }) => (
              <Text key={exp} style={styles.powerItem}>
                {base}
                <Text style={styles.powerExp}>{String(exp).replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d])}</Text>
                {' = '}
                {fmt(value)}
              </Text>
            ))}
          </View>
        </View>
      ))}
    </>
  )
}

function Percentages() {
  return (
    <Table
      headers={['Fraction', 'Percentage', 'As mixed fraction']}
      rows={PERCENTAGE_CHART.map((row) => [`${row.num}/${row.den}`, row.percentLabel, row.mixedLabel])}
    />
  )
}

function Divisibility() {
  return (
    <>
      <Table
        headers={['Number', 'Rule', 'Example']}
        weights={[0.6, 2, 1.6]}
        rows={DIVISIBILITY_RULES.map((row) => [String(row.d), row.rule, row.example])}
      />
      <Text style={styles.tip}>{DIVISIBILITY_TIP}</Text>
    </>
  )
}

function Roots() {
  return (
    <View style={styles.rootsGrid}>
      <View style={styles.rootsCol}>
        <Table headers={['n', 'n²']} rows={SQUARES.map(({ n, value }) => [String(n), fmt(value)])} />
      </View>
      <View style={styles.rootsCol}>
        <Table headers={['n', 'n³']} rows={CUBES.map(({ n, value }) => [String(n), fmt(value)])} />
      </View>
    </View>
  )
}

function Primes() {
  return (
    <>
      <Text style={styles.tip}>
        {PRIMES.length} primes between 1 and {PRIME_LIMIT}.
      </Text>
      <View style={styles.primeList}>
        {Array.from({ length: PRIME_LIMIT }, (_, i) => i + 1).map((n) => {
          const isPrime = PRIMES.includes(n)
          return (
            <Text
              key={n}
              style={[
                styles.primeItem,
                isPrime && { ...TYPE.strong, color: COLORS.text, backgroundColor: COLORS.highlight },
              ]}
            >
              {n}
            </Text>
          )
        })}
      </View>
    </>
  )
}

const SECTIONS = [
  { id: 'mensuration', label: 'Mensuration', hint: '13 shapes — area, perimeter, volume', Content: Mensuration },
  { id: 'interest', label: 'Compound Interest', hint: 'the multiply-by-11 chart, 1 → 6 years', Content: CompoundInterest },
  { id: 'identities', label: 'Identities', hint: 'the twelve algebraic identities', Content: Identities },
  { id: 'powers', label: 'Powers', hint: 'every power you must know by heart', Content: Powers },
  { id: 'percentage', label: 'Percentage', hint: 'the fraction ↔ percentage chart', Content: Percentages },
  { id: 'divisibility', label: 'Divisibility', hint: 'the rules for 2 → 25, with an example', Content: Divisibility },
  { id: 'roots', label: 'Squares & Cubes', hint: 'squares to 50, cubes to 30', Content: Roots },
  { id: 'primes', label: 'Primes 1–100', hint: 'all 25, highlighted', Content: Primes },
]

/**
 * One accordion row: a full-width header you can read at a glance, and — when
 * it is the open one — the category's content underneath it. The header spans
 * the whole sheet, so no label can be clipped the way the old sideways chip
 * strip clipped them.
 */
function Section({ section, open, onToggle }) {
  const { id, label, hint, Content } = section
  return (
    <View style={styles.section}>
      <Pressable
        onPress={() => onToggle(id)}
        accessibilityRole="button"
        accessibilityLabel={`${label} — ${open ? 'collapse' : 'expand'}`}
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [styles.header, open && styles.headerOpen, pressed && styles.headerPressed]}
      >
        <View style={styles.headerText}>
          <Text style={styles.headerLabel}>{label}</Text>
          <Text style={styles.headerHint}>{hint}</Text>
        </View>
        <Text style={styles.chevron}>{open ? '▾' : '▸'}</Text>
      </Pressable>

      {open && (
        <View style={styles.panel}>
          <Content />
        </View>
      )}
    </View>
  )
}

export default function CheatSheet({ onClose, section }) {
  // One category at a time: opening a header closes whichever was open, and
  // tapping the open header closes it again.
  const [open, setOpen] = useState(section ?? SECTIONS[0].id)
  const toggle = (id) => setOpen((current) => (current === id ? null : id))

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.backdropTouch} onPress={onClose} accessibilityLabel="close the cheat sheet" />
        <View style={styles.sheet}>
          <View style={styles.head}>
            <Text style={styles.title}>Cheat sheet</Text>
            <GhostButton label="✕ Close" onPress={onClose} onDark />
          </View>

          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            {SECTIONS.map((section) => (
              <Section key={section.id} section={section} open={open === section.id} onToggle={toggle} />
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: COLORS.backdrop, justifyContent: 'flex-end' },
  backdropTouch: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  sheet: {
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
    backgroundColor: COLORS.bg,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    maxHeight: '92%',
    paddingBottom: 12,
    overflow: 'hidden',
  },
  head: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    backgroundColor: COLORS.ocean,
  },
  title: { ...TYPE.heading, color: COLORS.onOcean },
  body: { padding: 14, paddingBottom: 40, gap: 10 },
  section: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: radii.md,
    backgroundColor: COLORS.panel,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  headerOpen: { backgroundColor: COLORS.surface },
  headerPressed: { opacity: 0.7 },
  headerText: { flex: 1, gap: 2 },
  headerLabel: { ...TYPE.heading, color: COLORS.text },
  headerHint: { ...TYPE.caption, color: COLORS.muted },
  chevron: { ...TYPE.bodyLarge, color: COLORS.muted, width: 18, textAlign: 'center' },
  panel: {
    padding: 12,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  heading: { ...TYPE.heading, color: COLORS.text },
  table: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: radii.md,
    overflow: 'hidden',
    backgroundColor: COLORS.panel,
  },
  tr: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  thead: { backgroundColor: COLORS.surface },
  td: { paddingVertical: 8, paddingHorizontal: 8, justifyContent: 'center' },
  tdText: { ...TYPE.caption, ...TABULAR, color: COLORS.text },
  thText: { ...TYPE.strong },
  tip: { ...TYPE.caption, color: COLORS.muted },
  mCard: {
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: radii.md,
    padding: 12,
    gap: 4,
    alignItems: 'center',
  },
  mName: { ...TYPE.heading, color: COLORS.text },
  mAsk: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', width: '100%' },
  mLabel: { ...TYPE.caption, color: COLORS.muted, flex: 1 },
  mFormula: { ...TYPE.monoSmall, color: COLORS.text, flex: 1.4 },
  powerCard: {
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: radii.md,
    padding: 12,
    gap: 8,
  },
  powerTitle: { ...TYPE.heading, color: COLORS.text },
  powerGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  powerItem: { ...TYPE.mono, ...TABULAR, color: COLORS.text, minWidth: '44%' },
  powerExp: { ...TYPE.monoSmall, color: COLORS.text },
  rootsGrid: { flexDirection: 'row', gap: 10 },
  rootsCol: { flex: 1 },
  primeList: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  primeItem: {
    ...TYPE.monoSmall,
    ...TABULAR,
    minWidth: 34,
    textAlign: 'center',
    paddingVertical: 5,
    color: COLORS.text,
    borderRadius: radii.sm,
  },
})
