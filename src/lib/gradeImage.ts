/**
 * Reads screenshots and photos of grades with on-device text recognition (tesseract.js), lays the words out
 * as a table and hands that to the spreadsheet reader. The engine and its English data are served by this site
 * and fetched only when a picture is picked, so the picture never leaves the device.
 */
import engUrl from '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz?url'
import coreUrl from 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js?url'
import workerUrl from 'tesseract.js/dist/worker.min.js?url'
import { NOT_A_CODE, sheetFromTabs, type GradeSheet, type Rows } from './gradeSheet'

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024
export const MAX_IMAGES = 12

export interface Word {
  text: string
  x0: number
  x1: number
  /** Height of its line, the yardstick for what counts as a wide gap. */
  h: number
}

const ALPHA = /^[A-Za-z&]{2,}\.?$/
/** Units or a grade, including "1,25", "125" and "30" for a decimal point the reader mangled or dropped. */
const VALUE = /^(\d{1,2}([.,]\d{1,2})?|[1-5](00|25|50|75)|INC|DRP|P|F|S|U)$/i
const decimals = (v: string) => v.split('.')[1]?.length ?? 0
const tidy = (v: string) => v.replace(',', '.').replace(/^([1-5])(00|25|50|75)$/, '$1.$2').replace(/^([1-9])0$/, '$1.0')

/** How many words the course code starting here takes: "CMSC11" is one, "CMSC 11" two, otherwise none. */
function codeAt(words: Word[], i: number): number {
  const { text } = words[i]
  if (/^[A-Za-z]{2,}\d{1,3}(\.\d+)?:?$/.test(text)) return 1
  return ALPHA.test(text) && !NOT_A_CODE.test(text) && /^\d{1,3}(\.\d+)?[A-Za-z]?(-\d+)?:?$/.test(words[i + 1]?.text ?? '') ? 2 : 0
}

/** The courses on a line. Side-by-side lists give several: a new one begins after the last one's numbers. */
function coursesOn(words: Word[]) {
  const starts: { at: number; length: number }[] = []
  for (let i = 0; i < words.length; i++) {
    const length = codeAt(words, i)
    if (!length) continue
    if (starts.length) {
      // A lone digit can be part of "CMSC 11", so it only ends a list when a wide gap follows
      const before = words[i - 1]
      if (!VALUE.test(before.text) || (/^\d$/.test(before.text) && words[i].x0 - before.x1 < before.h * 2)) continue
    }
    starts.push({ at: i, length })
    i += length - 1
  }
  return starts.map(({ at, length }, n) => {
    const codeEnd = at + length
    const end = starts[n + 1]?.at ?? words.length
    let last = end - 1
    while (last >= codeEnd && !VALUE.test(words[last].text)) last--
    let first = last
    while (first - 1 >= codeEnd && VALUE.test(words[first - 1].text)) first--
    if (last < codeEnd) first = end
    // "Mathematics 1": a lone digit hugging a word belongs to the title
    while (first <= last && /^\d$/.test(words[first].text) && ALPHA.test(words[first - 1].text) && words[first].x0 - words[first - 1].x1 < words[first].h) first++
    const join = (from: number, to: number) => words.slice(from, to).map((w) => w.text).join(' ')
    return {
      x0: words[at].x0,
      code: join(at, codeEnd).replace(/:$/, ''),
      title: join(codeEnd, first),
      values: words.slice(first, last + 1).slice(-2).map((w) => tidy(w.text)),
    }
  })
}

/** Lines of words to the rows-and-columns form the spreadsheet reader takes. Each list gets three columns. */
export function tableFromLines(lines: Word[][]): Rows {
  const cleaned = lines.map((line) => line.map((w) => ({ ...w, text: w.text.replace(/[|[\]{}_]/g, '').trim() })).filter((w) => w.text))
  const parsed = cleaned.map(coursesOn)
  const hasUnits = parsed.some((courses) => courses.some((c) => c.values.length === 2))
  const lefts: number[] = []
  for (const courses of parsed) courses.forEach((c, i) => (lefts[i] = Math.min(lefts[i] ?? c.x0, c.x0)))

  const rows: Rows = new Map()
  cleaned.forEach((words, y) => {
    const cells = new Map<number, string>()
    parsed[y].forEach(({ code, title, values }, i) => {
      cells.set(i * 3, `${code}: ${title}`)
      let [units = '', grade = ''] = values
      // Grades are written with two decimals, units with one or none
      if (values.length === 2 && decimals(units) === 2 && decimals(grade) < 2) [units, grade] = [grade, units]
      // A lone value is the grade, unless the picture has a units column and this is a whole number
      if (values.length === 1 && !(hasUnits && /^\d(\.0)?$/.test(units))) [units, grade] = ['', units]
      if (units) cells.set(i * 3 + 1, units)
      if (grade) cells.set(i * 3 + 2, grade)
    })
    if (!parsed[y].length) {
      // A heading: split at wide gaps, each part over the list it sits above
      const parts: Word[][] = []
      for (const w of words) {
        const part = parts.at(-1)
        if (part && w.x0 - part.at(-1)!.x1 < w.h * 2) part.push(w)
        else parts.push([w])
      }
      for (const part of parts) {
        const middle = (part[0].x0 + part.at(-1)!.x1) / 2
        const list = Math.max(0, lefts.filter((x) => x <= middle).length - 1)
        cells.set(list * 3, [cells.get(list * 3), ...part.map((w) => w.text)].filter(Boolean).join(' '))
      }
    }
    if (cells.size) rows.set(y + 1, cells)
  })
  return rows
}

/** Screenshot text is small for the recogniser, and it expects dark text on a light page. */
async function prepare(file: File): Promise<HTMLCanvasElement> {
  const image = await createImageBitmap(file)
  const scale = Math.max(1, Math.min(3, 2400 / image.width))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.width * scale)
  canvas.height = Math.round(image.height * scale)
  const draw = canvas.getContext('2d')!
  draw.drawImage(image, 0, 0, canvas.width, canvas.height)
  const dot = document.createElement('canvas')
  dot.width = dot.height = 1
  const average = dot.getContext('2d', { willReadFrequently: true })!
  average.drawImage(image, 0, 0, 1, 1)
  const [r, g, b] = average.getImageData(0, 0, 1, 1).data
  if (r + g + b < 384) {
    draw.globalCompositeOperation = 'difference'
    draw.fillStyle = '#fff'
    draw.fillRect(0, 0, canvas.width, canvas.height)
  }
  image.close()
  return canvas
}

const absolute = (url: string) => new URL(url, document.baseURI).href

export async function readGradeImages(files: File[]): Promise<GradeSheet> {
  if (files.length > MAX_IMAGES) throw new Error(`This file pick is too big. Choose at most ${MAX_IMAGES} pictures.`)
  if (files.some((f) => f.size > MAX_IMAGE_BYTES)) throw new Error('This file is too large to read (max 10 MB a picture).')
  const { createWorker, PSM } = await import('tesseract.js')
  const worker = await createWorker('eng', 1, {
    workerPath: absolute(workerUrl),
    corePath: absolute(coreUrl),
    langPath: absolute(engUrl).replace(/\/[^/]*$/, ''),
    // A blob: worker would be blocked by the site's security policy
    workerBlobURL: false,
  })
  try {
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK })
    const tabs = []
    for (const file of files) {
      const { data } = await worker.recognize(await prepare(file), {}, { blocks: true })
      const lines = (data.blocks ?? []).flatMap((block) =>
        block.paragraphs.flatMap((paragraph) =>
          paragraph.lines.map((line) => line.words.map((w) => ({ text: w.text, x0: w.bbox.x0, x1: w.bbox.x1, h: line.bbox.y1 - line.bbox.y0 }))),
        ),
      )
      tabs.push({ name: '', cells: tableFromLines(lines) })
    }
    return sheetFromTabs(tabs)
  } finally {
    await worker.terminate()
  }
}
