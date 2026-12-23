import { readFileSync } from 'node:fs'

import { expect, test } from '@playwright/test'

import { answerCard, skipOnboarding } from './helpers'

interface Pack {
  items: Array<{ forms: Array<{ text: string }>; readings: Array<{ text: string }> }>
}

test('words imported from Anki are never introduced', async ({ page }) => {
  const pack = JSON.parse(readFileSync('public/packs/ja/vocab-N5.json', 'utf8')) as Pack
  const words = pack.items.map((i) => i.forms[0]?.text ?? i.readings[0]!.text)

  await skipOnboarding(page)
  await page.goto('/settings')
  await page.getByLabel('Choose an Anki text export').setInputFiles({
    name: 'deck.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from(`#separator:tab\n${words.map((w) => `${w}\tx`).join('\n')}\n`),
  })
  await expect(page.getByText(/Skipped here: \d{3,}/)).toBeVisible()

  await page.goto('/review')
  for (let i = 0; i < 4; i++) await answerCard(page)

  // The N5 order alternates kanji and words, so only the skip list keeps words out.
  const keys = () =>
    page.evaluate(
      () =>
        new Promise<string[]>((resolve) => {
          const open = indexedDB.open('kintsugi')
          open.onsuccess = () => {
            const all = open.result.transaction('cards').objectStore('cards').getAllKeys()
            all.onsuccess = () => resolve(all.result.map(String))
          }
        }),
    )
  await expect.poll(async () => (await keys()).length).toBeGreaterThanOrEqual(4)
  expect((await keys()).filter((k) => k.startsWith('v:'))).toEqual([])
})
