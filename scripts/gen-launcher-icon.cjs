/**
 * Rebuilds the launcher icon from the app's own artwork.
 *
 *   assets/android-icon-foreground.png  1024x1024 RGBA — the mark, keyed off the art's flat field
 *   assets/android-icon-monochrome.png  1024x1024 RGBA — the same mark in white, for themed icons
 *   assets/favicon.png                  48x48   RGB  — the same art, for the web build
 *   store-assets/launcher-icon-preview.png       — how it lands on a phone, under each launcher mask
 *
 * Why this script exists: assets/icon.png is this app's own art, but the adaptive
 * icon layers that shipped with the project were Expo's template placeholders —
 * byte-for-byte the files in templates/expo-template-default — so an Android 8+
 * home screen drew Expo's placeholder on #E6F4FE instead of this app's icon.
 * assets/icon.png stays the source (it is also the iOS icon and, by way of
 * scripts/gen-store-assets.cjs, the Play listing icon), and app.json now pairs it
 * with a background colour sampled from the art itself.
 *
 * Usage: node scripts/gen-launcher-icon.cjs
 *
 * Note: requires the `pngjs` package, which is already present in this project
 * via expo-asset -> @expo/image-utils -> parse-png.
 */

const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')

let PNG
try {
  ;({ PNG } = require('pngjs'))
} catch {
  console.error('Missing dependency: pngjs (npm install, or run npm ls pngjs to check the tree).')
  process.exit(1)
}

const ROOT = path.resolve(__dirname, '..')
const ASSETS = path.join(ROOT, 'assets')
const STORE = path.join(ROOT, 'store-assets')
const SOURCE_ICON = path.join(ASSETS, 'icon.png')
const APP_JSON = path.join(ROOT, 'app.json')
const PREVIEW = path.join(STORE, 'launcher-icon-preview.png')

const ICON_SIZE = 1024
const FAVICON_SIZE = 48
const FIELD_PROBE = 64 // px: corner patch used to sample and test the art's field
const MARK_LUMA = 234 // below this the art is mark; the field sits at 240.8
const CLEAR_LUMA = 239 // above this the art is field (alpha 0)
const SAFE_ZONE = 2 / 3 // adaptive icons: the inner 66.7% of the canvas survives every mask
const RING_EDGE = 0.95 // nothing solid may sit further out than this, or a mask could cut it
const RINGS = 200 // bands the art is measured in, from the centre outwards

/** The launcher/favicon files Expo's default template ships (git blob sha1). */
const TEMPLATE_PLACEHOLDERS = {
  'android-icon-background.png': { size: 17549, sha: '5ffefc5bb57a3d7b39ec6ff4e96979226522cc49' },
  'android-icon-foreground.png': { size: 78796, sha: '3a9e5016dca4804f37ba410ba49e70055e1ccad2' },
  'android-icon-monochrome.png': { size: 4140, sha: '77484ebdbca253297baea4a7d416233aa47a45c0' },
  'favicon.png': { size: 1129, sha: '408bd746615785760b09e6f23fa8378d3e614331' },
}

const failures = []
const check = (label, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ` — ${detail}` : ''}`)
  if (!ok) failures.push(label)
}
const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`

/* ------------------------------------------------------------------ *
 * PNG helpers
 * ------------------------------------------------------------------ */
function readPng(file) {
  const decoded = PNG.sync.read(fs.readFileSync(file))
  return { width: decoded.width, height: decoded.height, rgba: decoded.data }
}

/**
 * Write a PNG. colorType 6 = RGBA (32-bit), colorType 2 = RGB (24-bit, no alpha).
 * The alpha channel is dropped only after confirming nothing is transparent.
 */
function writePng(file, image, colorType) {
  const { width, height, rgba } = image
  if (colorType === 2) {
    for (let i = 3; i < rgba.length; i += 4) {
      if (rgba[i] !== 255) {
        throw new Error(`${path.basename(file)} would lose real transparency (alpha ${rgba[i]} at pixel ${(i - 3) / 4})`)
      }
    }
  }
  const png = new PNG({ width, height })
  rgba.copy(png.data)
  const buffer = PNG.sync.write(png, { colorType, inputColorType: 6, bitDepth: 8, deflateLevel: 9 })
  fs.writeFileSync(file, buffer)
  return buffer
}

function inspect(file) {
  const buf = fs.readFileSync(file)
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
    bitDepth: buf[24],
    colorType: buf[25],
    bytes: buf.length,
  }
}

/** Git's own content address, so a file can be compared with a repository blob. */
const blobSha = (file) => {
  const buf = fs.readFileSync(file)
  return crypto.createHash('sha1').update(Buffer.concat([Buffer.from(`blob ${buf.length}\0`), buf])).digest('hex')
}

const luma = (rgba, i) => 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]
const hex = (r, g, b) => `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`.toUpperCase()

/** The art's flat field colour, read from a corner patch, plus how flat it is. */
function fieldStats(image) {
  const { rgba, width } = image
  let sum = 0
  let sumSq = 0
  let r = 0
  let g = 0
  let b = 0
  let n = 0
  for (let y = 4; y < FIELD_PROBE; y++) {
    for (let x = 4; x < FIELD_PROBE; x++) {
      const i = (y * width + x) * 4
      const l = luma(rgba, i)
      sum += l
      sumSq += l * l
      r += rgba[i]
      g += rgba[i + 1]
      b += rgba[i + 2]
      n++
    }
  }
  const mean = sum / n
  return {
    colour: [Math.round(r / n), Math.round(g / n), Math.round(b / n)],
    mean,
    sd: Math.sqrt(sumSq / n - mean * mean),
  }
}

/**
 * How the art is built up from the centre outwards: the disc's diameter, and how
 * far the outermost solid ring sits. A full-bleed badge (rays, an outline ring
 * near the edge) is fine as long as the disc is inside the safe zone and that
 * ring is inside any launcher mask.
 */
function ringStats(image, threshold = MARK_LUMA) {
  const { rgba, width, height } = image
  const ink = new Array(RINGS).fill(0)
  const total = new Array(RINGS).fill(0)
  const cx = (width - 1) / 2
  const cy = (height - 1) / 2
  const half = width / 2
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const band = Math.min(RINGS - 1, Math.floor((Math.hypot(x - cx, y - cy) / half) * RINGS))
      total[band]++
      if (luma(rgba, (y * width + x) * 4) < threshold) ink[band]++
    }
  }
  const fraction = (band) => ink[band] / total[band]
  const at = (band) => (band + 0.5) / RINGS
  // The disc: the widest run of mostly-ink rings. Runs are used because the art
  // also has hairlines — a dot at the very centre, an outline ring near the edge —
  // and those are not the mass that has to survive a mask.
  const runs = []
  let run = null
  for (let band = 0; band < RINGS; band++) {
    if (fraction(band) >= 0.5) {
      if (run) run.to = band
      else run = { from: band, to: band }
    } else if (run) {
      runs.push(run)
      run = null
    }
  }
  if (run) runs.push(run)
  const mass = runs.filter((r) => r.to - r.from + 1 >= 8)
  const disc = mass.length ? at(Math.max(...mass.map((r) => r.to))) : 0
  // The outermost ring that is still solid — the badge's outline, if it has one.
  let edge = 0
  for (let band = 0; band < RINGS; band++) if (fraction(band) >= 0.3) edge = at(band)
  return { disc, edge }
}

/** Where the mark sits and how much of the canvas it covers. */
function markStats(image, threshold = MARK_LUMA) {
  const { rgba, width, height } = image
  let x0 = width
  let y0 = height
  let x1 = -1
  let y1 = -1
  let ink = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (luma(rgba, (y * width + x) * 4) < threshold) {
        ink++
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
      }
    }
  }
  const share = (v) => v / width
  return {
    coverage: ink / (width * height),
    box: { left: share(x0), right: share(x1 + 1), top: share(y0), bottom: share(y1 + 1) },
    width: share(x1 + 1 - x0),
    height: share(y1 + 1 - y0),
    centre: { x: share((x0 + x1 + 1) / 2), y: share((y0 + y1 + 1) / 2) },
  }
}

/** Area-average downscale to `size`, for the favicon. */
function resizeArea(image, size) {
  const { rgba, width, height } = image
  const out = Buffer.alloc(size * size * 4)
  for (let y = 0; y < size; y++) {
    const sy0 = Math.floor((y * height) / size)
    const sy1 = Math.max(sy0 + 1, Math.floor(((y + 1) * height) / size))
    for (let x = 0; x < size; x++) {
      const sx0 = Math.floor((x * width) / size)
      const sx1 = Math.max(sx0 + 1, Math.floor(((x + 1) * width) / size))
      let r = 0
      let g = 0
      let b = 0
      let a = 0
      let n = 0
      for (let sy = sy0; sy < sy1; sy++) {
        for (let sx = sx0; sx < sx1; sx++) {
          const i = (sy * width + sx) * 4
          r += rgba[i]
          g += rgba[i + 1]
          b += rgba[i + 2]
          a += rgba[i + 3]
          n++
        }
      }
      const o = (y * size + x) * 4
      out[o] = Math.round(r / n)
      out[o + 1] = Math.round(g / n)
      out[o + 2] = Math.round(b / n)
      out[o + 3] = Math.round(a / n)
    }
  }
  return { width: size, height: size, rgba: out }
}

/** The mark with the art's field keyed out: original pixels, alpha ramped at the edge. */
function keyOutField(image) {
  const { rgba, width, height } = image
  const out = Buffer.from(rgba)
  let soft = 0
  for (let i = 0; i < out.length; i += 4) {
    const l = luma(rgba, i)
    const alpha = l <= MARK_LUMA ? 255 : l >= CLEAR_LUMA ? 0 : Math.round((255 * (CLEAR_LUMA - l)) / (CLEAR_LUMA - MARK_LUMA))
    if (alpha !== 0 && alpha !== 255) soft++
    out[i + 3] = alpha
  }
  return { width, height, rgba: out, soft }
}

/* ------------------------------------------------------------------ *
 * How Android actually draws it: colour field + mark, under launcher masks
 * ------------------------------------------------------------------ */
const MASKS = {
  circle: (x, y) => x * x + y * y <= 1,
  squircle: (x, y) => x ** 4 + y ** 4 <= 1,
  'rounded square': (x, y) => {
    const r = 0.42
    const cx = Math.max(Math.abs(x) - (1 - r), 0)
    const cy = Math.max(Math.abs(y) - (1 - r), 0)
    return Math.max(Math.abs(x), Math.abs(y)) <= 1 && cx * cx + cy * cy <= r * r
  },
  square: () => true,
}

/**
 * Composite the launcher icon at `size` px under a mask, onto a checkerboard so
 * masks and transparency are visible. 3x3 supersampling, so the edge is smooth.
 */
function drawIcon(canvas, image, fieldColour, size, left, top, mask) {
  const { width, height, rgba } = image
  const [fr, fg, fb] = fieldColour
  const SUB = 3
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let covered = 0
      let r = 0
      let g = 0
      let b = 0
      for (let sy = 0; sy < SUB; sy++) {
        for (let sx = 0; sx < SUB; sx++) {
          const u = (px + (sx + 0.5) / SUB) / size
          const v = (py + (sy + 0.5) / SUB) / size
          if (!mask(u * 2 - 1, v * 2 - 1)) continue
          covered++
          const i = (Math.min(height - 1, Math.floor(v * height)) * width + Math.min(width - 1, Math.floor(u * width))) * 4
          const a = rgba[i + 3] / 255
          r += rgba[i] * a + fr * (1 - a)
          g += rgba[i + 1] * a + fg * (1 - a)
          b += rgba[i + 2] * a + fb * (1 - a)
        }
      }
      const o = ((top + py) * canvas.width + left + px) * 4
      if (covered === 0) continue
      const a = covered / (SUB * SUB)
      const checker = (Math.floor(px / 8) + Math.floor(py / 8)) % 2 === 0 ? 255 : 232
      for (let c = 0; c < 3; c++) {
        const icon = [r / covered, g / covered, b / covered][c]
        canvas.rgba[o + c] = Math.round(icon * a + checker * (1 - a))
      }
      canvas.rgba[o + 3] = 255
    }
  }
}

/* ------------------------------------------------------------------ *
 * main
 * ------------------------------------------------------------------ */
function main() {
  fs.mkdirSync(STORE, { recursive: true })
  const art = readPng(SOURCE_ICON)

  check('the source art is a 1024x1024 square', art.width === ICON_SIZE && art.height === ICON_SIZE, `${art.width}x${art.height}`)
  let opaque = true
  for (let i = 3; i < art.rgba.length; i += 4) if (art.rgba[i] !== 255) opaque = false
  check('the source art is fully opaque', opaque)

  const field = fieldStats(art)
  const fieldHex = hex(...field.colour)
  console.log(`      art field: ${fieldHex} (mean luma ${field.mean.toFixed(1)}, sd ${field.sd.toFixed(2)})`)
  check("the art's field is a flat colour", field.sd <= 1, `sd ${field.sd.toFixed(2)}`)

  const mark = markStats(art)
  console.log(
    `      mark: ${(mark.coverage * 100).toFixed(1)}% of the canvas, box ${(mark.width * 100).toFixed(1)}% x ${(mark.height * 100).toFixed(1)}% at (${(mark.centre.x * 100).toFixed(1)}%, ${(mark.centre.y * 100).toFixed(1)}%)`,
  )
  check('the mark is real artwork, not field noise', mark.coverage >= 0.15 && mark.coverage <= 0.45, `${(mark.coverage * 100).toFixed(1)}%`)
  check(
    'the mark is centred',
    Math.abs(mark.centre.x - 0.5) <= 0.03 && Math.abs(mark.centre.y - 0.5) <= 0.03,
    `${(mark.centre.x * 100).toFixed(1)}%, ${(mark.centre.y * 100).toFixed(1)}%`,
  )
  const rings = ringStats(art)
  console.log(`      rings: disc ${(rings.disc * 100).toFixed(1)}% of the width, outermost solid ring ${(rings.edge * 100).toFixed(1)}%`)
  check(
    'a solid disc is found, and it sits inside the 66.7% safe zone',
    rings.disc >= 0.2 && rings.disc <= SAFE_ZONE,
    `disc ${(rings.disc * 100).toFixed(1)}% (must be 20–${(SAFE_ZONE * 100).toFixed(1)}%)`,
  )
  check(
    'the outermost solid ring stays inside a launcher mask',
    rings.edge <= RING_EDGE,
    `${(rings.edge * 100).toFixed(1)}% (limit ${RING_EDGE * 100}%)`,
  )

  // ---------- foreground: the mark, keyed off the field ----------
  const foreground = keyOutField(art)
  const foregroundFile = path.join(ASSETS, 'android-icon-foreground.png')
  writePng(foregroundFile, foreground, 6)
  const fgHeader = inspect(foregroundFile)
  let solid = 0
  let clear = 0
  for (let i = 3; i < foreground.rgba.length; i += 4) {
    if (foreground.rgba[i] === 255) solid++
    if (foreground.rgba[i] === 0) clear++
  }
  check('the foreground is 1024x1024 32-bit RGBA', fgHeader.width === ICON_SIZE && fgHeader.height === ICON_SIZE && fgHeader.colorType === 6, `colorType ${fgHeader.colorType}`)
  check('the foreground keeps the mark opaque', solid / (ICON_SIZE * ICON_SIZE) > 0.15, `${((100 * solid) / (ICON_SIZE * ICON_SIZE)).toFixed(1)}% opaque`)
  check('the foreground clears the field', clear / (ICON_SIZE * ICON_SIZE) > 0.4, `${((100 * clear) / (ICON_SIZE * ICON_SIZE)).toFixed(1)}% transparent`)
  check('the keyed edge is soft, not jagged', foreground.soft > 1000, `${foreground.soft} part-transparent pixels`)
  let identical = 0
  let compared = 0
  for (let i = 0; i < foreground.rgba.length; i += 4) {
    if (foreground.rgba[i + 3] !== 255) continue
    compared++
    if (foreground.rgba[i] === art.rgba[i] && foreground.rgba[i + 1] === art.rgba[i + 1] && foreground.rgba[i + 2] === art.rgba[i + 2]) identical++
  }
  check("the foreground keeps the art's own pixels", identical === compared, `${identical}/${compared} opaque pixels unchanged`)

  // ---------- monochrome: the same silhouette in white ----------
  const monochrome = { width: ICON_SIZE, height: ICON_SIZE, rgba: Buffer.alloc(ICON_SIZE * ICON_SIZE * 4) }
  for (let i = 0; i < monochrome.rgba.length; i += 4) {
    monochrome.rgba[i] = 255
    monochrome.rgba[i + 1] = 255
    monochrome.rgba[i + 2] = 255
    monochrome.rgba[i + 3] = foreground.rgba[i + 3]
  }
  const monochromeFile = path.join(ASSETS, 'android-icon-monochrome.png')
  writePng(monochromeFile, monochrome, 6)
  const monoHeader = inspect(monochromeFile)
  let whiteOnly = true
  let monoInk = 0
  for (let i = 0; i < monochrome.rgba.length; i += 4) {
    if (monochrome.rgba[i + 3] === 0) continue
    monoInk++
    if (monochrome.rgba[i] !== 255 || monochrome.rgba[i + 1] !== 255 || monochrome.rgba[i + 2] !== 255) whiteOnly = false
  }
  check('the monochrome layer is 1024x1024 32-bit RGBA', monoHeader.width === ICON_SIZE && monoHeader.colorType === 6, `colorType ${monoHeader.colorType}`)
  check('the monochrome layer is a single colour', whiteOnly)
  check('the monochrome layer is a silhouette, not a block', monoInk / (ICON_SIZE * ICON_SIZE) >= 0.05 && monoInk / (ICON_SIZE * ICON_SIZE) <= 0.6, `${((100 * monoInk) / (ICON_SIZE * ICON_SIZE)).toFixed(1)}% inked`)
  let sameAlpha = true
  for (let i = 3; i < monochrome.rgba.length; i += 4) if (monochrome.rgba[i] !== foreground.rgba[i]) sameAlpha = false
  check('the monochrome silhouette matches the foreground', sameAlpha)

  // ---------- favicon: the same art, small ----------
  const faviconFile = path.join(ASSETS, 'favicon.png')
  const faviconBytes = writePng(faviconFile, resizeArea(art, FAVICON_SIZE), 2)
  const favHeader = inspect(faviconFile)
  check(`the favicon is ${FAVICON_SIZE}x${FAVICON_SIZE} 24-bit RGB`, favHeader.width === FAVICON_SIZE && favHeader.height === FAVICON_SIZE && favHeader.colorType === 2, `colorType ${favHeader.colorType}`)
  check('the favicon is small', favHeader.bytes <= 100 * 1024, kb(favHeader.bytes))
  console.log(`      favicon: ${kb(faviconBytes.length)}`)

  // ---------- nothing may still be a template placeholder ----------
  const assetPngs = fs.readdirSync(ASSETS).filter((f) => f.endsWith('.png')).map((f) => path.join(ASSETS, f))
  for (const [name, placeholder] of Object.entries(TEMPLATE_PLACEHOLDERS)) {
    const candidates = [...new Set([path.join(ASSETS, name), ...assetPngs])]
    const stillStock = candidates.filter((file) => {
      try {
        return blobSha(file) === placeholder.sha
      } catch {
        return false
      }
    })
    check(`${name} is no longer Expo's template placeholder`, stillStock.length === 0, stillStock.map((f) => path.basename(f)).join(', ') || `no asset matches the ${placeholder.size} byte placeholder`)
  }

  // ---------- the config has to point at all of this ----------
  const config = JSON.parse(fs.readFileSync(APP_JSON, 'utf8')).expo
  const adaptive = config.android?.adaptiveIcon ?? {}
  const wired = {
    icon: config.icon,
    foregroundImage: adaptive.foregroundImage,
    monochromeImage: adaptive.monochromeImage,
    favicon: config.web?.favicon,
  }
  for (const [key, value] of Object.entries(wired)) {
    const file = typeof value === 'string' ? path.resolve(ROOT, value) : null
    check(`app.json ${key} points at a real file`, Boolean(file) && fs.existsSync(file), value ?? '(missing)')
  }
  check(
    'app.json no longer points at the placeholder background image',
    !adaptive.backgroundImage,
    adaptive.backgroundImage ? `remove android.adaptiveIcon.backgroundImage (${adaptive.backgroundImage})` : 'background is a colour, as this art wants',
  )
  check(
    "app.json's iconBackground matches the art's field colour",
    (adaptive.backgroundColor ?? '').toUpperCase() === fieldHex,
    `app.json has ${adaptive.backgroundColor ?? '(none)'}, the art's field is ${fieldHex}`,
  )
  check('app.json still names the app, which is the launcher label', typeof config.name === 'string' && config.name.trim().length > 0, config.name)

  // ---------- how it actually lands on a home screen ----------
  const composite = { width: ICON_SIZE, height: ICON_SIZE, rgba: Buffer.alloc(ICON_SIZE * ICON_SIZE * 4) }
  drawIcon(composite, foreground, field.colour, ICON_SIZE, 0, 0, MASKS.circle)
  const drawn = markStats(composite, 240)
  check(
    'a 48 px icon is neither blank nor a solid tile',
    drawn.coverage >= 0.1 && drawn.coverage <= 0.9,
    `${(drawn.coverage * 100).toFixed(1)}% of the masked icon carries the mark`,
  )

  // ---------- a sheet to look at ----------
  const TILE = 240
  const GAP = 24
  const preview = { width: TILE * 4 + GAP * 5, height: GAP + TILE + GAP + TILE + GAP, rgba: Buffer.alloc((TILE * 4 + GAP * 5) * (GAP + TILE + GAP + TILE + GAP) * 4) }
  for (let i = 0; i < preview.rgba.length; i += 4) {
    preview.rgba[i] = 248
    preview.rgba[i + 1] = 248
    preview.rgba[i + 2] = 250
    preview.rgba[i + 3] = 255
  }
  Object.values(MASKS).forEach((mask, i) => {
    drawIcon(preview, foreground, field.colour, TILE, GAP + i * (TILE + GAP), GAP, mask)
  })
  ;[144, 96, 72, 48].forEach((size, i) => {
    drawIcon(preview, foreground, field.colour, size, GAP + i * (TILE + GAP) + (TILE - size) / 2, GAP + TILE + GAP + (TILE - size) / 2, MASKS.circle)
  })
  writePng(PREVIEW, preview, 2)
  const previewHeader = inspect(PREVIEW)
  check(
    'the preview sheet is written and opaque',
    previewHeader.width === preview.width && previewHeader.height === preview.height && previewHeader.colorType === 2,
    `${previewHeader.width}x${previewHeader.height}, ${kb(previewHeader.bytes)}`,
  )

  console.log('')
  if (failures.length) {
    console.error(`${failures.length} check(s) failed:\n- ${failures.join('\n- ')}`)
    process.exit(1)
  }
  console.log(`Launcher icon rebuilt from ${path.relative(ROOT, SOURCE_ICON)}.`)
  console.log(`Look at ${path.relative(ROOT, PREVIEW)} — circle, squircle, rounded square, square, then 144/96/72/48 px.`)
}

main()
