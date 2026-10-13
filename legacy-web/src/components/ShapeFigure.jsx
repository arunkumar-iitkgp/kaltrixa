/**
 * The figure a mensuration question is asked about.
 *
 * Every shape is drawn in a 260 × 190 box and labelled from the `dims` object
 * the question carries. A label appears only when the question actually gives
 * that dimension — a cone's volume question shows r and h, its surface-area
 * question also shows the slant height l.
 */

const W = 260
const H = 190

function Label({ x, y, children, anchor = 'middle' }) {
  return (
    <text className="shape-label" x={x} y={y} textAnchor={anchor}>
      {children}
    </text>
  )
}

function shapeArt(shape, dims) {
  switch (shape) {
    case 'square':
      return (
        <>
          <rect className="shape-fill" x="75" y="25" width="110" height="110" />
          {dims.a && <Label x={130} y={158}>{dims.a}</Label>}
        </>
      )

    case 'rectangle':
      return (
        <>
          <rect className="shape-fill" x="45" y="45" width="170" height="95" />
          {dims.l && <Label x={130} y={38}>{dims.l}</Label>}
          {dims.b && <Label x={38} y={95} anchor="end">{dims.b}</Label>}
        </>
      )

    case 'triangle':
      return (
        <>
          <polygon className="shape-fill" points="130,28 40,150 220,150" />
          {dims.h && (
            <>
              <line className="shape-dash" x1="130" y1="28" x2="130" y2="150" />
              <Label x={142} y={95}>{dims.h}</Label>
            </>
          )}
          {dims.b && <Label x={130} y={172}>{dims.b}</Label>}
        </>
      )

    case 'parallelogram':
      return (
        <>
          <polygon className="shape-fill" points="75,45 215,45 175,150 35,150" />
          {dims.h && (
            <>
              <line className="shape-dash" x1="75" y1="45" x2="75" y2="150" />
              <Label x={63} y={100} anchor="end">{dims.h}</Label>
            </>
          )}
          {dims.b && <Label x={105} y={172}>{dims.b}</Label>}
        </>
      )

    case 'rhombus':
      return (
        <>
          <polygon className="shape-fill" points="130,25 218,95 130,165 42,95" />
          {dims.p && (
            <>
              <line className="shape-dash" x1="42" y1="95" x2="218" y2="95" />
              <Label x={100} y={85}>{dims.p}</Label>
            </>
          )}
          {dims.q && (
            <>
              <line className="shape-dash" x1="130" y1="25" x2="130" y2="165" />
              <Label x={142} y={150}>{dims.q}</Label>
            </>
          )}
        </>
      )

    case 'trapezium':
      return (
        <>
          <polygon className="shape-fill" points="85,45 175,45 220,150 40,150" />
          {dims.h && (
            <>
              <line className="shape-dash" x1="85" y1="45" x2="85" y2="150" />
              <Label x={73} y={100} anchor="end">{dims.h}</Label>
            </>
          )}
          {dims.a && <Label x={130} y={36}>{dims.a}</Label>}
          {dims.b && <Label x={130} y={172}>{dims.b}</Label>}
        </>
      )

    case 'circle':
      return (
        <>
          <circle className="shape-fill" cx="130" cy="95" r="58" />
          <line className="shape-dash" x1="130" y1="95" x2="188" y2="95" />
          <circle className="shape-dot" cx="130" cy="95" r="3" />
          {dims.r && <Label x={162} y={85}>{dims.r}</Label>}
        </>
      )

    case 'cube':
      return (
        <>
          <polygon className="shape-fill" points="50,70 85,35 185,35 150,70" />
          <polygon className="shape-fill" points="150,70 185,35 185,135 150,170" />
          <rect className="shape-fill" x="50" y="70" width="100" height="100" />
          {dims.a && <Label x={100} y={188}>{dims.a}</Label>}
        </>
      )

    case 'cuboid':
      return (
        <>
          <polygon className="shape-fill" points="45,70 75,40 225,40 195,70" />
          <polygon className="shape-fill" points="195,70 225,40 225,120 195,150" />
          <rect className="shape-fill" x="45" y="70" width="150" height="80" />
          {dims.l && <Label x={120} y={168}>{dims.l}</Label>}
          {dims.h && <Label x={38} y={115} anchor="end">{dims.h}</Label>}
          {dims.b && <Label x={205} y={55}>{dims.b}</Label>}
        </>
      )

    case 'cylinder':
      return (
        <>
          <rect className="shape-fill" x="75" y="45" width="110" height="105" />
          <ellipse className="shape-fill" cx="130" cy="150" rx="55" ry="16" />
          <ellipse className="shape-fill" cx="130" cy="45" rx="55" ry="16" />
          <line className="shape-dash" x1="130" y1="45" x2="185" y2="45" />
          <line className="shape-dash" x1="185" y1="45" x2="185" y2="150" />
          {dims.r && <Label x={150} y={36}>{dims.r}</Label>}
          {dims.h && <Label x={200} y={102} anchor="start">{dims.h}</Label>}
        </>
      )

    case 'cone':
      return (
        <>
          <polygon className="shape-fill" points="130,25 70,150 190,150" />
          <ellipse className="shape-fill" cx="130" cy="150" rx="60" ry="18" />
          {dims.h && (
            <>
              <line className="shape-dash" x1="130" y1="25" x2="130" y2="150" />
              <Label x={118} y={95} anchor="end">{dims.h}</Label>
            </>
          )}
          {dims.r && (
            <>
              <line className="shape-dash" x1="130" y1="150" x2="190" y2="150" />
              <Label x={160} y={170}>{dims.r}</Label>
            </>
          )}
          {dims.l && <Label x={172} y={78} anchor="start">{dims.l}</Label>}
        </>
      )

    case 'sphere':
      return (
        <>
          <circle className="shape-fill" cx="130" cy="95" r="62" />
          <line className="shape-dash" x1="130" y1="95" x2="192" y2="95" />
          <circle className="shape-dot" cx="130" cy="95" r="3" />
          {dims.r && <Label x={166} y={85}>{dims.r}</Label>}
        </>
      )

    case 'hemisphere':
      return (
        <>
          <path className="shape-fill" d="M68,120 A62,62 0 0 1 192,120 Z" />
          <line className="shape-dash" x1="130" y1="120" x2="192" y2="120" />
          <circle className="shape-dot" cx="130" cy="120" r="3" />
          {dims.r && <Label x={166} y={112}>{dims.r}</Label>}
        </>
      )

    default:
      return null
  }
}

export default function ShapeFigure({ shape, dims = {}, name }) {
  return (
    <figure className="shape-figure">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${name ?? shape} figure`}>
        {shapeArt(shape, dims)}
      </svg>
      {name && <figcaption className="shape-caption">{name}</figcaption>}
    </figure>
  )
}
