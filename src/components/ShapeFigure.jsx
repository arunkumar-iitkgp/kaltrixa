import { StyleSheet, Text, View } from 'react-native'
import Svg, { Circle, Ellipse, Line, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg'
import { COLORS, FONTS, TYPE, tint } from '../theme.js'

const W = 260
const H = 190

function Label({ x, y, children, anchor = 'middle', color }) {
  return (
    <SvgText
      x={x}
      y={y}
      textAnchor={anchor}
      fill={COLORS.text}
      fontSize={TYPE.monoBody.fontSize}
      fontFamily={FONTS.mono}
      fontWeight="bold"
    >
      {children}
    </SvgText>
  )
}

function shapeArt(shape, dims, fill, stroke) {
  switch (shape) {
    case 'square':
      return (
        <>
          <Rect x="75" y="25" width="110" height="110" fill={fill} stroke={stroke} strokeWidth="2.5" />
          {dims.a && <Label x={130} y={158}>{dims.a}</Label>}
        </>
      )

    case 'rectangle':
      return (
        <>
          <Rect x="45" y="45" width="170" height="95" fill={fill} stroke={stroke} strokeWidth="2.5" />
          {dims.l && <Label x={130} y={38}>{dims.l}</Label>}
          {dims.b && <Label x={38} y={95} anchor="end">{dims.b}</Label>}
        </>
      )

    case 'triangle':
      return (
        <>
          <Polygon points="130,28 40,150 220,150" fill={fill} stroke={stroke} strokeWidth="2.5" />
          {dims.h && <Line x1="130" y1="28" x2="130" y2="150" stroke={stroke} strokeWidth="1.6" strokeDasharray="5 4" />}
          {dims.h && <Label x={142} y={95}>{dims.h}</Label>}
          {dims.b && <Label x={130} y={172}>{dims.b}</Label>}
        </>
      )

    case 'parallelogram':
      return (
        <>
          <Polygon points="75,45 215,45 175,150 35,150" fill={fill} stroke={stroke} strokeWidth="2.5" />
          {dims.h && <Line x1="75" y1="45" x2="75" y2="150" stroke={stroke} strokeWidth="1.6" strokeDasharray="5 4" />}
          {dims.h && <Label x={63} y={100} anchor="end">{dims.h}</Label>}
          {dims.b && <Label x={105} y={172}>{dims.b}</Label>}
        </>
      )

    case 'rhombus':
      return (
        <>
          <Polygon points="130,25 218,95 130,165 42,95" fill={fill} stroke={stroke} strokeWidth="2.5" />
          {dims.p && <Line x1="42" y1="95" x2="218" y2="95" stroke={stroke} strokeWidth="1.6" strokeDasharray="5 4" />}
          {dims.p && <Label x={100} y={85}>{dims.p}</Label>}
          {dims.q && <Line x1="130" y1="25" x2="130" y2="165" stroke={stroke} strokeWidth="1.6" strokeDasharray="5 4" />}
          {dims.q && <Label x={142} y={150}>{dims.q}</Label>}
        </>
      )

    case 'trapezium':
      return (
        <>
          <Polygon points="85,45 175,45 220,150 40,150" fill={fill} stroke={stroke} strokeWidth="2.5" />
          {dims.h && <Line x1="85" y1="45" x2="85" y2="150" stroke={stroke} strokeWidth="1.6" strokeDasharray="5 4" />}
          {dims.h && <Label x={73} y={100} anchor="end">{dims.h}</Label>}
          {dims.a && <Label x={130} y={36}>{dims.a}</Label>}
          {dims.b && <Label x={130} y={172}>{dims.b}</Label>}
        </>
      )

    case 'circle':
      return (
        <>
          <Circle cx="130" cy="95" r="58" fill={fill} stroke={stroke} strokeWidth="2.5" />
          <Line x1="130" y1="95" x2="188" y2="95" stroke={stroke} strokeWidth="1.6" strokeDasharray="5 4" />
          <Circle cx="130" cy="95" r="3" fill={stroke} />
          {dims.r && <Label x={162} y={85}>{dims.r}</Label>}
        </>
      )

    case 'cube':
      return (
        <>
          <Polygon points="50,70 85,35 185,35 150,70" fill={fill} stroke={stroke} strokeWidth="2.5" />
          <Polygon points="150,70 185,35 185,135 150,170" fill={fill} stroke={stroke} strokeWidth="2.5" />
          <Rect x="50" y="70" width="100" height="100" fill={fill} stroke={stroke} strokeWidth="2.5" />
          {dims.a && <Label x={100} y={188}>{dims.a}</Label>}
        </>
      )

    case 'cuboid':
      return (
        <>
          <Polygon points="45,70 75,40 225,40 195,70" fill={fill} stroke={stroke} strokeWidth="2.5" />
          <Polygon points="195,70 225,40 225,120 195,150" fill={fill} stroke={stroke} strokeWidth="2.5" />
          <Rect x="45" y="70" width="150" height="80" fill={fill} stroke={stroke} strokeWidth="2.5" />
          {dims.l && <Label x={120} y={168}>{dims.l}</Label>}
          {dims.h && <Label x={38} y={115} anchor="end">{dims.h}</Label>}
          {dims.b && <Label x={205} y={55}>{dims.b}</Label>}
        </>
      )

    case 'cylinder':
      return (
        <>
          <Rect x="75" y="45" width="110" height="105" fill={fill} stroke={stroke} strokeWidth="2.5" />
          <Ellipse cx="130" cy="150" rx="55" ry="16" fill={fill} stroke={stroke} strokeWidth="2.5" />
          <Ellipse cx="130" cy="45" rx="55" ry="16" fill={fill} stroke={stroke} strokeWidth="2.5" />
          <Line x1="130" y1="45" x2="185" y2="45" stroke={stroke} strokeWidth="1.6" strokeDasharray="5 4" />
          <Line x1="185" y1="45" x2="185" y2="150" stroke={stroke} strokeWidth="1.6" strokeDasharray="5 4" />
          {dims.r && <Label x={150} y={36}>{dims.r}</Label>}
          {dims.h && <Label x={200} y={102} anchor="start">{dims.h}</Label>}
        </>
      )

    case 'cone':
      return (
        <>
          <Polygon points="130,25 70,150 190,150" fill={fill} stroke={stroke} strokeWidth="2.5" />
          <Ellipse cx="130" cy="150" rx="60" ry="18" fill={fill} stroke={stroke} strokeWidth="2.5" />
          {dims.h && <Line x1="130" y1="25" x2="130" y2="150" stroke={stroke} strokeWidth="1.6" strokeDasharray="5 4" />}
          {dims.h && <Label x={118} y={95} anchor="end">{dims.h}</Label>}
          {dims.r && <Line x1="130" y1="150" x2="190" y2="150" stroke={stroke} strokeWidth="1.6" strokeDasharray="5 4" />}
          {dims.r && <Label x={160} y={170}>{dims.r}</Label>}
          {dims.l && <Label x={172} y={78} anchor="start">{dims.l}</Label>}
        </>
      )

    case 'sphere':
      return (
        <>
          <Circle cx="130" cy="95" r="62" fill={fill} stroke={stroke} strokeWidth="2.5" />
          <Line x1="130" y1="95" x2="192" y2="95" stroke={stroke} strokeWidth="1.6" strokeDasharray="5 4" />
          <Circle cx="130" cy="95" r="3" fill={stroke} />
          {dims.r && <Label x={166} y={85}>{dims.r}</Label>}
        </>
      )

    case 'hemisphere':
      return (
        <>
          <Path d="M68,120 A62,62 0 0 1 192,120 Z" fill={fill} stroke={stroke} strokeWidth="2.5" />
          <Line x1="130" y1="120" x2="192" y2="120" stroke={stroke} strokeWidth="1.6" strokeDasharray="5 4" />
          <Circle cx="130" cy="120" r="3" fill={stroke} />
          {dims.r && <Label x={166} y={112}>{dims.r}</Label>}
        </>
      )

    default:
      return null
  }
}

export default function ShapeFigure({ shape, dims = {}, name, accent = COLORS.muted, width = 260 }) {
  const fill = tint(accent, 0.12)
  return (
    <View style={[styles.figure, { width }]}>
      <Svg viewBox={`0 0 ${W} ${H}`} width={width} height={(width * H) / W} accessibilityLabel={`${name ?? shape} figure`}>
        {shapeArt(shape, dims, fill, accent)}
      </Svg>
      {name && <Text style={[styles.caption, { color: accent }]}>{name}</Text>}
    </View>
  )
}

const styles = StyleSheet.create({
  figure: { alignItems: 'center' },
  caption: { ...TYPE.labelSmall, marginTop: 4 },
})
