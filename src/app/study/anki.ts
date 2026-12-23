import { db, withReopen } from '@/db'
import { coveredIds, MAX_ANKI_BYTES, parseAnkiExport } from '@/packs/ja/anki'
import { LEVELS } from '@/packs/ja/levels'
import { loadVocab } from '@/packs/ja/loader'

/** A settings row, so backups and sync carry it. The newest import or clear wins. */
const KEY = 'ankiSkip'

export interface AnkiSkip {
  /** Japanese words found in the export. */
  words: number
  /** Vocabulary items in this app that those words cover. */
  ids: string[]
}

export async function readAnkiSkip(): Promise<AnkiSkip> {
  const value = (await db.settings.get(KEY))?.value as AnkiSkip | undefined
  return value ?? { words: 0, ids: [] }
}

async function write(value: AnkiSkip) {
  await withReopen(() => db.settings.put({ key: KEY, value, updatedAt: Date.now() }))
}

/** Replaces the skip list with the words in this export. Cards and history are not touched. */
export async function importAnkiFile(file: File): Promise<AnkiSkip> {
  if (file.size > MAX_ANKI_BYTES) throw new Error('That file is too large to be a text export.')
  const words = parseAnkiExport(await file.text())
  if (words.length === 0)
    throw new Error('No Japanese words found in the first field. Export as Notes in Plain Text.')
  const vocab = (await Promise.all(LEVELS.map((l) => loadVocab(l)))).flat()
  const value = { words: words.length, ids: coveredIds(words, vocab) }
  await write(value)
  return value
}

export async function clearAnkiSkip(): Promise<void> {
  await write({ words: 0, ids: [] })
}
