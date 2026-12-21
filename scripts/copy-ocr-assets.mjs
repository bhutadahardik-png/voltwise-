// Copies the OCR engine + English language data into /public so OCR runs fully offline (no CDN calls).
import { cpSync, mkdirSync, readdirSync } from 'node:fs'
const out = 'public/tesseract'
mkdirSync(out, { recursive: true })
cpSync('node_modules/tesseract.js/dist/worker.min.js', `${out}/worker.min.js`)
for (const f of readdirSync('node_modules/tesseract.js-core')) {
  if (f.startsWith('tesseract-core')) cpSync(`node_modules/tesseract.js-core/${f}`, `${out}/${f}`)
}
cpSync('node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', `${out}/eng.traineddata.gz`)
console.log('OCR assets copied to', out)
