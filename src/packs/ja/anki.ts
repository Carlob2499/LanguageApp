import type { VocabItem } from './types'

/** Far above any real deck exported as text; refuses runaway files. */
export const MAX_ANKI_BYTES = 20 * 1024 * 1024

const SEPARATORS: Record<string, string> = {
  tab: '\t',
  comma: ',',
  semicolon: ';',
  space: ' ',
  pipe: '|',
  colon: ':',
}
const METADATA = new Set(['guid column', 'notetype column', 'deck column', 'tags column'])
const JAPANESE = /[\u3041-\u30ff\u3400-\u9fff々]/

/** Splits delimited text into rows, honouring Anki's quoting ("" is a literal quote). */
function rows(text: string, separator: string): string[][] {
  const out: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!
    if (quoted) {
      if (ch !== '"') field += ch
      else if (text[i + 1] === '"') {
        field += '"'
        i++
      } else quoted = false
    } else if (ch === '"' && field === '') quoted = true
    else if (ch === separator) {
      row.push(field)
      field = ''
    } else if (ch === '\n') {
      out.push([...row, field])
      row = []
      field = ''
    } else if (ch !== '\r') field += ch
  }
  if (field !== '' || row.length > 0) out.push([...row, field])
  return out
}

/** Removes markup, sound tags and bracketed furigana (" 漢字[かんじ]") from a field. */
function plainWord(field: string): string {
  return field
    .replace(/<rt>.*?<\/rt>|<rp>.*?<\/rp>/gs, '')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/\s+/g, '')
}

/**
 * The words in an Anki "Notes in Plain Text" export: the first field of every note, skipping
 * the metadata columns the header declares. Non-Japanese first fields are ignored.
 */
export function parseAnkiExport(text: string): string[] {
  let separator = '\t'
  const metadata = new Set<number>()
  let body = text.replace(/^\uFEFF/, '')
  while (body.startsWith('#')) {
    const end = body.indexOf('\n')
    const line = (end < 0 ? body : body.slice(0, end)).trim().slice(1)
    body = end < 0 ? '' : body.slice(end + 1)
    const colon = line.indexOf(':')
    const key = line.slice(0, colon).toLowerCase()
    const value = line.slice(colon + 1)
    if (key === 'separator') separator = SEPARATORS[value.toLowerCase()] ?? value[0] ?? '\t'
    else if (METADATA.has(key)) metadata.add(Number(value) - 1)
  }
  const words = new Set<string>()
  for (const row of rows(body, separator)) {
    const word = plainWord(row.find((_, i) => !metadata.has(i)) ?? '')
    if (JAPANESE.test(word)) words.add(word)
  }
  return [...words]
}

/**
 * Ids of the vocabulary items those words cover. A word matches any written form; readings
 * count only for words that are normally written in kana, so a kana note never hides a
 * homophone written in kanji.
 */
export function coveredIds(words: string[], vocab: VocabItem[]): string[] {
  const known = new Set(words)
  return vocab
    .filter((item) => {
      if (item.forms.some((f) => known.has(f.text))) return true
      const kanaWord =
        item.forms.length === 0 ||
        item.senses[0]?.misc?.some((m) => m.includes('usually written using kana'))
      return Boolean(kanaWord) && item.readings.some((r) => known.has(r.text))
    })
    .map((item) => item.id)
}
