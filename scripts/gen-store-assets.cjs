/**
 * Generates the Google Play listing graphics:
 *
 *   store-assets/play-icon-512.png                  512x512, 32-bit RGBA, fully opaque
 *   store-assets/play-icon-512-no-alpha.png         512x512, 24-bit RGB, no alpha channel
 *   store-assets/play-feature-graphic-1024x500.png  1024x500, 24-bit RGB
 *
 * The icon is a 2:1 box-filter downscale of the existing app icon
 * (assets/icon.png, 1024x1024) so the Play listing matches the launcher icon.
 * The feature graphic is rendered from store-assets/feature-graphic.html with
 * headless Chrome, then re-encoded without an alpha channel.
 *
 * Usage: node scripts/gen-store-assets.cjs
 *
 * Note: requires the `pngjs` package, which is already present in this project
 * via expo-asset -> @expo/image-utils -> parse-png.
 */

const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const { execFileSync } = require('node:child_process')
const { pathToFileURL } = require('node:url')

let PNG
try {
  ;({ PNG } = require('pngjs'))
} catch {
  console.error('Missing dependency: pngjs (npm install, or run npm ls pngjs to check the tree).')
  process.exit(1)
}

const ROOT = path.resolve(__dirname, '..')
const ASSETS = path.join(ROOT, 'assets')
const OUT = path.join(ROOT, 'store-assets')
const SOURCE_ICON = path.join(ASSETS, 'icon.png')
const FEATURE_HTML = path.join(OUT, 'feature-graphic.html')
const RAW_FEATURE = path.join(OUT, '.raw-feature.png')

const ICON_SIZE = 512
const FEATURE_W = 1024
const FEATURE_H = 500
const MAX_BYTES = 1024 * 1024 // Play's limit for the app icon

const failures = []
const check = (label, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ` — ${detail}` : ''}`)
  if (!ok) failures.push(label)
}
const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    path.join(os.homedir(), 'AppData/Local/Google/Chrome/Application/chrome.exe'),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean)
  for (const candidate of candidates) {
    try {
      if (fs.statSync(candidate).isFile()) return candidate
    } catch {
      /* keep looking */
    }
  }
  throw new Error(
    'Chrome not found. Set CHROME_PATH to the Chrome/Chromium executable and run again.',
  )
}

/** Read a PNG and return { width, height, rgba } with 4 bytes per pixel. */
function readPng(file) {
  const decoded = PNG.sync.read(fs.readFileSync(file))
  return { width: decoded.width, height: decoded.height, rgba: decoded.data }
}

/** Box-filter downscale by an integer factor (exact, no resampling artefacts). */
function downscaleBox(src, factor) {
  const { width, height, rgba } = src
  if (width % factor || height % factor) {
    throw new Error(`Cannot box-downscale ${width}x${height} by ${factor}`)
  }
  const w = width / factor
  const h = height / factor
  const out = Buffer.alloc(w * h * 4)
  const samples = factor * factor
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let r = 0
      let g = 0
      let b = 0
      let a = 0
      for (let dy = 0; dy < factor; dy++) {
        for (let dx = 0; dx < factor; dx++) {
          const i = ((y * factor + dy) * width + (x * factor + dx)) * 4
          r += rgba[i]
          g += rgba[i + 1]
          b += rgba[i + 2]
          a += rgba[i + 3]
        }
      }
      const o = (y * w + x) * 4
      out[o] = Math.round(r / samples)
      out[o + 1] = Math.round(g / samples)
      out[o + 2] = Math.round(b / samples)
      out[o + 3] = Math.round(a / samples)
    }
  }
  return { width: w, height: h, rgba: out }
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
  const buffer = PNG.sync.write(png, {
    colorType,
    inputColorType: 6,
    bitDepth: 8,
    deflateLevel: 9,
  })
  fs.writeFileSync(file, buffer)
  return buffer
}

/** Read back the header fields Play cares about. */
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

function minAlpha(image) {
  let min = 255
  for (let i = 3; i < image.rgba.length; i += 4) min = Math.min(min, image.rgba[i])
  return min
}

/** True if a band of pixels contains anything darker than `threshold` (i.e. clipped content). */
function bandHasInk(image, band) {
  const { width, height, rgba } = image
  let ink = 0
  const scan = (x, y) => {
    const i = (y * width + x) * 4
    const luma = 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]
    if (luma < 170) ink++
  }
  if (band === 'bottom') for (let y = height - 6; y < height; y++) for (let x = 0; x < width; x++) scan(x, y)
  if (band === 'top') for (let y = 0; y < 6; y++) for (let x = 0; x < width; x++) scan(x, y)
  if (band === 'left') for (let x = 0; x < 6; x++) for (let y = 0; y < height; y++) scan(x, y)
  if (band === 'right') for (let x = width - 6; x < width; x++) for (let y = 0; y < height; y++) scan(x, y)
  return ink
}

function main() {
  fs.mkdirSync(OUT, { recursive: true })

  // ---------- app icon: 512x512 ----------
  const source = readPng(SOURCE_ICON)
  console.log(`Source icon: assets/icon.png ${source.width}x${source.height}`)
  check('source icon is square and an exact multiple of 512', source.width === source.height && source.width % ICON_SIZE === 0, `${source.width}x${source.height}`)

  const factor = source.width / ICON_SIZE
  const icon = downscaleBox(source, factor)
  check('icon downscaled to 512x512', icon.width === ICON_SIZE && icon.height === ICON_SIZE, `${icon.width}x${icon.height}`)

  const iconRgbaBytes = writePng(path.join(OUT, 'play-icon-512.png'), icon, 6)
  const iconRgbBytes = writePng(path.join(OUT, 'play-icon-512-no-alpha.png'), icon, 2)

  const rgbaIcon = inspect(path.join(OUT, 'play-icon-512.png'))
  const rgbIcon = inspect(path.join(OUT, 'play-icon-512-no-alpha.png'))
  check('play-icon-512.png is 512x512', rgbaIcon.width === ICON_SIZE && rgbaIcon.height === ICON_SIZE, `${rgbaIcon.width}x${rgbaIcon.height}`)
  check('play-icon-512.png is 32-bit RGBA (color type 6)', rgbaIcon.colorType === 6 && rgbaIcon.bitDepth === 8, `colorType=${rgbaIcon.colorType}`)
  check('play-icon-512.png has no transparent pixels', minAlpha(icon) === 255, `min alpha = ${minAlpha(icon)}`)
  check('play-icon-512-no-alpha.png is 512x512 24-bit RGB (color type 2)', rgbIcon.width === ICON_SIZE && rgbIcon.height === ICON_SIZE && rgbIcon.colorType === 2 && rgbIcon.bitDepth === 8, `${rgbIcon.width}x${rgbIcon.height} colorType=${rgbIcon.colorType}`)
  check('icon files are under Play\'s 1024 KB limit', rgbaIcon.bytes <= MAX_BYTES && rgbIcon.bytes <= MAX_BYTES, `${kb(rgbaIcon.bytes)} / ${kb(rgbIcon.bytes)}`)

  // ---------- feature graphic: 1024x500 ----------
  const chrome = findChrome()
  console.log(`Rendering feature graphic with ${chrome}`)
  execFileSync(
    chrome,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      `--window-size=${FEATURE_W},${FEATURE_H}`,
      '--virtual-time-budget=3000',
      `--screenshot=${RAW_FEATURE}`,
      pathToFileURL(FEATURE_HTML).href,
    ],
    { stdio: 'pipe' },
  )

  const raw = readPng(RAW_FEATURE)
  check(`Chrome rendered at exactly ${FEATURE_W}x${FEATURE_H}`, raw.width === FEATURE_W && raw.height === FEATURE_H, `${raw.width}x${raw.height}`)
  check('rendered graphic is fully opaque', minAlpha(raw) === 255, `min alpha = ${minAlpha(raw)}`)
  check('nothing is clipped at the edges', !bandHasInk(raw, 'bottom') && !bandHasInk(raw, 'top') && !bandHasInk(raw, 'left') && !bandHasInk(raw, 'right'), 'background clean on all four borders')

  const featureBytes = writePng(path.join(OUT, 'play-feature-graphic-1024x500.png'), raw, 2)
  const feature = inspect(path.join(OUT, 'play-feature-graphic-1024x500.png'))
  check('feature graphic is 1024x500 24-bit RGB (color type 2)', feature.width === FEATURE_W && feature.height === FEATURE_H && feature.colorType === 2, `${feature.width}x${feature.height} colorType=${feature.colorType}`)
  check('feature graphic is under 1 MB', featureBytes.length <= MAX_BYTES, kb(featureBytes.length))

  fs.rmSync(RAW_FEATURE, { force: true })

  console.log('')
  if (failures.length) {
    console.error(`${failures.length} check(s) failed:\n- ${failures.join('\n- ')}`)
    process.exit(1)
  }
  console.log('All store assets generated in store-assets/.')
}

main()
