import { createWorker } from 'tesseract.js'
import * as pdfjs from 'pdfjs-dist'
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

pdfjs.GlobalWorkerOptions.workerSrc = workerSrc

export const ACCEPTED = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg']
export const MAX_MB = 15

export function validateFile(file) {
  if (!file) return 'No file selected.'
  const okExt = /\.(pdf|jpe?g|png)$/i.test(file.name)
  if (!ACCEPTED.includes(file.type) && !okExt) return 'Unsupported file type. Please upload a PDF, JPG, JPEG or PNG.'
  if (file.size > MAX_MB * 1024 * 1024) return `File is larger than ${MAX_MB} MB.`
  if (file.size === 0) return 'The file is empty.'
  return null
}

const isPdf = (f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name)

async function makeWorker(onProgress, labelRef) {
  const base = `${import.meta.env.BASE_URL}tesseract/`
  // Everything is served from this app (public/tesseract): no CDN or API calls.
  const worker = await createWorker('eng', 1, {
    workerPath: `${base}worker.min.js`, corePath: base, langPath: base, gzip: true,
    logger: (m) => {
      if (m.status === 'recognizing text') onProgress?.({ stage: labelRef.label, progress: m.progress })
      else onProgress?.({ stage: `${m.status}…`, progress: m.progress ?? 0 })
    },
  })
  await worker.setParameters({ preserve_interword_spaces: '1' })
  return worker
}

async function recognize(image, onProgress, label, isComplete) {
  const labelRef = { label }
  const worker = await makeWorker(onProgress, labelRef)
  try {
    return await ocrBest(worker, image, labelRef, label, isComplete)
  } finally {
    await worker.terminate()
  }
}

/**
 * Optional clean-up for faint scans: greyscale, then stretch contrast so the darkest 1% of pixels become black
 * and the lightest 10% become white. Faded, grey or unevenly lit scans read far better afterwards.
 */
function enhance(canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const d = img.data
  const hist = new Uint32Array(256)
  for (let i = 0; i < d.length; i += 4) { const g = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000 | 0; d[i] = d[i + 1] = d[i + 2] = g; hist[g]++ }
  const total = d.length / 4
  let lo = 0, hi = 255, acc = 0
  for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc >= total * 0.01) { lo = i; break } }
  acc = 0
  for (let i = 255; i >= 0; i--) { acc += hist[i]; if (acc >= total * 0.1) { hi = i; break } }
  if (hi - lo < 30) return canvas // nearly blank or already flat: leave alone
  const k = 255 / (hi - lo)
  for (let i = 0; i < d.length; i += 4) { const v = Math.max(0, Math.min(255, (d[i] - lo) * k)); d[i] = d[i + 1] = d[i + 2] = v }
  ctx.putImageData(img, 0, 0)
  return canvas
}

function rotateCanvas(src, deg) {
  const c = document.createElement('canvas')
  const turn = deg === 90 || deg === 270
  c.width = turn ? src.height : src.width; c.height = turn ? src.width : src.height
  const ctx = c.getContext('2d')
  ctx.translate(c.width / 2, c.height / 2); ctx.rotate((deg * Math.PI) / 180)
  ctx.drawImage(src, -src.width / 2, -src.height / 2)
  return c
}

/**
 * Pairs a printed label with the number sitting to its right, using word positions. Photos of creased bills
 * often scramble the reading order ("Billed Units … 145 … 153"), but the layout on the page is still intact.
 */
const near = (word, target) => {
  const a = word.toLowerCase().replace(/[^a-z0-9]/g, ''), b = target
  if (!a || Math.abs(a.length - b.length) > 2) return false
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
  return d[a.length][b.length] <= 1
}
const PAIR_LABELS = [
  ['Billed Units', [(w) => near(w, 'billed'), (w) => near(w, 'units')]],
  ['Metered Units', [(w) => near(w, 'metered'), (w) => near(w, 'units')]],
  ['Units Consumed', [(w) => near(w, 'units'), (w) => near(w, 'consumed')]],
]
/** Average certainty over real words only (2+ letters/digits). Ignores QR codes, logos, creases and scripts the English model cannot read. */
function wordConfidence(data) {
  let sum = 0, n = 0
  for (const b of data.blocks || []) for (const p of b.paragraphs || []) for (const l of p.lines || []) for (const w of l.words || []) {
    if (w.text && w.text.replace(/[^A-Za-z0-9]/g, '').length >= 2) { sum += w.confidence; n++ }
  }
  return n >= 10 ? sum / n : data.confidence
}

function labelPairs(data) {
  const words = []
  for (const b of data.blocks || []) for (const p of b.paragraphs || []) for (const l of p.lines || []) for (const w of l.words || []) if (w.text && w.bbox) words.push(w)
  const out = []
  for (const [name, seq] of PAIR_LABELS) {
    let best = null
    for (let i = 0; i + seq.length <= words.length; i++) {
      if (!seq.every((test, k) => test(words[i + k].text))) continue
      const last = words[i + seq.length - 1].bbox
      const h = Math.max(last.y1 - last.y0, 10), cy = (last.y0 + last.y1) / 2
      for (const w of words) {
        if (!/^\d{1,5}(?:\.\d+)?$/.test(w.text.replace(/[^\d.]/g, ''))) continue
        const dx = w.bbox.x0 - last.x1, dy = Math.abs((w.bbox.y0 + w.bbox.y1) / 2 - cy)
        if (dx < -5 || dx > h * 14 || dy > h * 1.8) continue
        const score = dx + 4 * dy // the number on the same row beats one on the row above or below
        if (!best || score < best.score) best = { score, v: w.text.replace(/[^\d.]/g, '') }
      }
    }
    if (best) out.push(`${name} : ${best.v}`)
  }
  return out.join('\n')
}

const GOOD = 70
const scaled = (src, w) => {
  const c = document.createElement('canvas')
  c.width = w; c.height = Math.round((src.height * w) / src.width)
  const ctx = c.getContext('2d', { willReadFrequently: true })
  ctx.imageSmoothingQuality = 'high'; ctx.drawImage(src, 0, 0, c.width, c.height)
  return c
}
const copy = (src) => scaled(src, src.width)

/**
 * Scans and phone photos are often upside-down or sideways, and Tesseract cannot read rotated text.
 * 1) find the right orientation quickly on a small copy; 2) read the full-size page in that orientation;
 * 3) if the read is still poor, try a contrast-cleaned copy too and keep whichever is clearer.
 */
async function ocrBest(worker, canvas, labelRef, baseLabel, isComplete) {
  labelRef.label = `${baseLabel} (checking orientation)`
  const small = scaled(canvas, Math.min(1200, canvas.width))
  let deg = 0, top = -1
  for (const d of [0, 180, 90, 270]) {
    const { data } = await worker.recognize(d === 0 ? small : rotateCanvas(small, d))
    if (data.confidence > top) { top = data.confidence; deg = d }
    if (top >= 75) break
  }
  const upright = deg === 0 ? canvas : rotateCanvas(canvas, deg)
  labelRef.label = baseLabel
  const { data } = await worker.recognize(upright, {}, { blocks: true })
  let best = { text: `${data.text || ''}\n${labelPairs(data)}`, confidence: wordConfidence(data) }
  if (best.confidence < 40) {
    labelRef.label = `${baseLabel} (cleaning up image)`
    const { data: d2 } = await worker.recognize(enhance(copy(upright)))
    if (d2.confidence > best.confidence) best = { text: d2.text || '', confidence: d2.confidence }
  }
  // Key details still missing? Read the page again with other layout modes (columns / scattered boxes) and
  // append what they find; the parser takes the first clear value for each field.
  if (isComplete && !isComplete(best.text)) {
    for (const [psm, name] of [['4', 'reading as columns'], ['11', 'reading scattered text']]) {
      labelRef.label = `${baseLabel} (${name})`
      await worker.setParameters({ tessedit_pageseg_mode: psm })
      const { data: d3 } = await worker.recognize(upright, {}, { blocks: true })
      best = { ...best, text: `${best.text}\n${labelPairs(d3)}\n${d3.text || ''}` }
      if (isComplete(best.text)) break
    }
    await worker.setParameters({ tessedit_pageseg_mode: '3' })
  }
  return best
}

const MAX_PIXELS = 16e6
/** Draw any image source onto a canvas about 2,400 px wide (≈ 300 DPI on A4), the size Tesseract reads best. */
function toOcrCanvas(src, w, h) {
  const scale = Math.min(Math.max(2400 / w, 1), Math.sqrt(MAX_PIXELS / (w * h)))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(src, 0, 0, canvas.width, canvas.height)
  return canvas
}

function loadImage(url) {
  return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('Could not open the image.')); im.src = url })
}

/** Group PDF.js text items into visual lines using their y-coordinate. */
function itemsToText(items) {
  const rows = new Map()
  items.forEach((it) => {
    if (!it.str || !it.str.trim()) return
    const y = Math.round(it.transform[5] / 3)
    if (!rows.has(y)) rows.set(y, [])
    rows.get(y).push(it)
  })
  return [...rows.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([, arr]) => arr.sort((a, b) => a.transform[4] - b.transform[4]).map((i) => i.str).join('  '))
    .join('\n')
}

async function renderPdfPage(page, scale = 2) {
  const viewport = page.getViewport({ scale })
  const canvas = document.createElement('canvas')
  canvas.width = viewport.width
  canvas.height = viewport.height
  const ctx = canvas.getContext('2d')
  await page.render({ canvasContext: ctx, canvas, viewport }).promise
  return canvas
}

export async function pdfPreview(file) {
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise
  const page = await doc.getPage(1)
  const canvas = await renderPdfPage(page, 1.3)
  return canvas.toDataURL('image/png')
}

/**
 * Reads text from a bill. PDFs with a text layer are read directly with PDF.js;
 * scanned PDFs and images go through Tesseract.js OCR running in the browser.
 */
export async function extractText(file, onProgress, isComplete) {
  if (!isPdf(file)) {
    onProgress?.({ stage: 'Preparing OCR engine', progress: 0 })
    const url = URL.createObjectURL(file)
    try {
      const im = await loadImage(url)
      const r = await recognize(toOcrCanvas(im, im.naturalWidth, im.naturalHeight), onProgress, 'Reading bill image', isComplete)
      return { text: r.text, method: 'Image OCR (Tesseract.js)', confidence: r.confidence }
    } finally { URL.revokeObjectURL(url) }
  }

  onProgress?.({ stage: 'Opening PDF', progress: 0.05 })
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise
  const pages = Math.min(doc.numPages, 3)
  let text = ''
  for (let i = 1; i <= pages; i++) {
    const page = await doc.getPage(i)
    const content = await page.getTextContent()
    text += itemsToText(content.items) + '\n'
    onProgress?.({ stage: `Reading PDF text (page ${i}/${pages})`, progress: i / pages })
  }
  if (text.replace(/\s/g, '').length >= 80) return { text, method: 'PDF text layer (PDF.js)', confidence: null }

  // scanned PDF: rasterise at ~300 DPI, clean up, and OCR every page with one shared engine
  let ocrText = ''
  let conf = 0
  const labelRef = { label: '' }
  const worker = await makeWorker(onProgress, labelRef)
  try {
    for (let i = 1; i <= pages; i++) {
      const page = await doc.getPage(i)
      const base = page.getViewport({ scale: 1 })
      const canvas = await renderPdfPage(page, Math.min(Math.max(2400 / base.width, 2), 4))
      const clean = toOcrCanvas(canvas, canvas.width, canvas.height)
      const r = await ocrBest(worker, clean, labelRef, `OCR on scanned page ${i}/${pages}`, isComplete)
      ocrText += r.text + '\n'
      conf += r.confidence / pages
    }
  } finally {
    await worker.terminate()
  }
  return { text: ocrText, method: 'Scanned PDF OCR (PDF.js + Tesseract.js)', confidence: conf }
}
