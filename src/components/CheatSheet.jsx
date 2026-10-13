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
import { COLORS, radii, tint } from '../theme.js'
import { Chip, GhostButton } from '../ui.jsx'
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

function Row({ cells, weights, header, accent }) {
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

export default function CheatSheet({ onClose }) {
  const [tab, setTab] = useState('identities')

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.backdropTouch} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.head}>
            <Text style={styles.title}>Cheat sheet</Text>
            <GhostButton label="✕ Close" onPress={onClose} />
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
            {TABS.map((t) => (
              <Chip key={t.id} label={t.label} active={tab === t.id} onPress={() => setTab(t.id)} />
            ))}
          </ScrollView>

          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            {tab === 'mensuration' &&
              ['2d', '3d'].map((kind) => (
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

            {tab === 'interest' && (
              <View style={{ gap: 12 }}>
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
                  Amount = P × (1 + R/100)^n = P × (1 + row · x), with x = R/100 — the row being the
                  year's line in the chart above.
                </Text>
                {CI_TIP.map((line) => (
                  <Text key={line} style={styles.tip}>• {line}</Text>
                ))}
              </View>
            )}

            {tab === 'identities' && (
              <Table
                headers={['#', 'Identity', 'Name']}
                weights={[0.5, 2, 1.4]}
                rows={IDENTITIES.map((item) => [
                  String(item.numeral),
                  <MathText key={item.id} text={`${item.lhs} = ${item.rhs}`} style={styles.tdText} />,
                  item.name,
                ])}
              />
            )}

            {tab === 'powers' && (
              <View style={{ gap: 12 }}>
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
              </View>
            )}

            {tab === 'percentage' && (
              <Table
                headers={['Fraction', 'Percentage', 'As mixed fraction']}
                rows={PERCENTAGE_CHART.map((row) => [
                  `${row.num}/${row.den}`,
                  row.percentLabel,
                  row.mixedLabel,
                ])}
              />
            )}

            {tab === 'divisibility' && (
              <View style={{ gap: 12 }}>
                <Table
                  headers={['Number', 'Rule', 'Example']}
                  weights={[0.6, 2, 1.6]}
                  rows={DIVISIBILITY_RULES.map((row) => [String(row.d), row.rule, row.example])}
                />
                <Text style={styles.tip}>{DIVISIBILITY_TIP}</Text>
              </View>
            )}

            {tab === 'roots' && (
              <View style={styles.rootsGrid}>
                <View style={styles.rootsCol}>
                  <Table headers={['n', 'n²']} rows={SQUARES.map(({ n, value }) => [String(n), fmt(value)])} />
                </View>
                <View style={styles.rootsCol}>
                  <Table headers={['n', 'n³']} rows={CUBES.map(({ n, value }) => [String(n), fmt(value)])} />
                </View>
              </View>
            )}

            {tab === 'primes' && (
              <View style={{ gap: 10 }}>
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
                          isPrime && { color: COLORS.accent, fontWeight: '800', backgroundColor: tint(COLORS.accent, 0.12) },
                        ]}
                      >
                        {n}
                      </Text>
                    )
                  })}
                </View>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(30,20,40,0.45)', justifyContent: 'flex-end' },
  backdropTouch: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  sheet: {
    backgroundColor: COLORS.bg2,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    maxHeight: '92%',
    paddingBottom: 12,
  },
  head: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title: { fontSize: 20, fontWeight: '800', color: COLORS.text },
  tabs: { gap: 8, paddingHorizontal: 14, paddingVertical: 10 },
  body: { padding: 14, paddingBottom: 40, gap: 12 },
  heading: { fontSize: 16, fontWeight: '800', color: COLORS.text },
  table: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: radii.md,
    overflow: 'hidden',
    backgroundColor: COLORS.panel,
  },
  tr: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: COLORS.border },
  thead: { backgroundColor: tint(COLORS.accent, 0.1) },
  td: { paddingVertical: 8, paddingHorizontal: 8, justifyContent: 'center' },
  tdText: { fontSize: 12.5, color: COLORS.text },
  thText: { fontWeight: '800' },
  tip: { fontSize: 12.5, color: COLORS.muted, lineHeight: 18 },
  mCard: {
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: radii.md,
    padding: 12,
    gap: 4,
    alignItems: 'center',
  },
  mName: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  mAsk: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', width: '100%' },
  mLabel: { fontSize: 12.5, color: COLORS.muted, flex: 1 },
  mFormula: { fontSize: 12.5, color: COLORS.text, fontWeight: '600', flex: 1.4 },
  powerCard: {
    backgroundColor: COLORS.panel,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: radii.md,
    padding: 12,
    gap: 8,
  },
  powerTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  powerGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  powerItem: { fontSize: 13.5, color: COLORS.text, minWidth: '44%' },
  powerExp: { fontSize: 11, color: COLORS.accent, fontWeight: '700' },
  rootsGrid: { flexDirection: 'row', gap: 10 },
  rootsCol: { flex: 1 },
  primeList: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  primeItem: {
    minWidth: 34,
    textAlign: 'center',
    paddingVertical: 5,
    fontSize: 12.5,
    color: COLORS.text,
    borderRadius: radii.sm,
  },
})
