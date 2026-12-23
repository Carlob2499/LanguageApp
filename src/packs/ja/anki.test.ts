import { describe, expect, it } from 'vitest'

import { coveredIds, parseAnkiExport } from './anki'
import type { VocabItem } from './types'

describe('parseAnkiExport', () => {
  it('reads the first field past the metadata columns, stripping markup and furigana', () => {
    const text = [
      '#separator:tab',
      '#html:true',
      '#guid column:1',
      '#notetype column:2',
      '#deck column:3',
      'a1\tBasic\tJP\t<b>勉強</b>\tstudy',
      'a2\tBasic\tJP\t 食[た]べる[sound:x.mp3]\teat',
      'a3\tBasic\tJP\t"学校"\t"two\nlines"',
      'a4\tBasic\tJP\tapple\tりんご',
    ].join('\r\n')
    expect(parseAnkiExport(text)).toEqual(['勉強', '食べる', '学校'])
  })

  it('works without headers', () => {
    expect(parseAnkiExport('\uFEFF水\twater\n水\tagain\n')).toEqual(['水'])
  })
})

describe('coveredIds', () => {
  const item = (id: string, forms: string[], reading: string, misc: string[] = []): VocabItem =>
    ({
      id,
      forms: forms.map((text) => ({ text, common: true })),
      readings: [{ text: reading, common: true }],
      senses: [{ gloss: ['x'], pos: [], misc }],
    }) as unknown as VocabItem

  it('matches forms, and readings only for words normally written in kana', () => {
    const vocab = [
      item('v:1', ['橋'], 'はし'),
      item('v:2', ['彼処'], 'あそこ', ['word usually written using kana alone']),
      item('v:3', [], 'テレビ'),
    ]
    expect(coveredIds(['はし', 'あそこ', 'テレビ'], vocab)).toEqual(['v:2', 'v:3'])
    expect(coveredIds(['橋'], vocab)).toEqual(['v:1'])
  })
})
