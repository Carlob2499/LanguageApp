import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState } from 'react'

import { clearAnkiSkip, importAnkiFile, readAnkiSkip } from '@/app/study/anki'

import { Button } from './Button'
import styles from './SetAside.module.css'

/** Words already reviewed in Anki, so this app doesn't schedule them a second time. */
export function AnkiImport() {
  const skip = useLiveQuery(readAnkiSkip, [])
  const [error, setError] = useState<string>()
  const input = useRef<HTMLInputElement>(null)

  async function choose(file: File | undefined) {
    if (!file) return
    setError(undefined)
    try {
      await importAnkiFile(file)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <div className={styles.empty}>
      <p>
        In Anki, export your deck as Notes in Plain Text, with the Japanese word as the first field.
        Those words stop appearing in reviews here. Kanji practice carries on, and each import
        replaces the last.
      </p>
      {skip && skip.words > 0 && (
        <p role="status">
          Words read from Anki: {skip.words}. Skipped here: {skip.ids.length}.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <Button onClick={() => input.current?.click()}>Import from Anki</Button>{' '}
      {skip && skip.words > 0 && (
        <Button variant="quiet" onClick={() => void clearAnkiSkip()}>
          Clear list
        </Button>
      )}
      <input
        ref={input}
        type="file"
        accept=".txt,.tsv,.csv,text/plain"
        className="visually-hidden"
        aria-label="Choose an Anki text export"
        onChange={(e) => {
          void choose(e.target.files?.[0])
          e.target.value = ''
        }}
      />
    </div>
  )
}
