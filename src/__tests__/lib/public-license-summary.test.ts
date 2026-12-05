import { describe, expect, it } from 'vitest'
import { getLicensedAudioFormats, getPublicAudioFormats } from '@/lib/public-license-summary'

describe('public license file summaries', () => {
  it('only exposes file format names and filters them to the selected license', () => {
    const formats = getPublicAudioFormats({
      audioOriginal: 'private.mp3',
      audioWav: 'private.wav',
      stemsUrl: 'private.zip',
    })

    expect(formats).toEqual(['MP3', 'WAV', 'Stems'])
    expect(getLicensedAudioFormats(formats, 'BASIC')).toEqual(['MP3'])
    expect(getLicensedAudioFormats(formats, 'WAV')).toEqual(['MP3', 'WAV'])
    expect(getLicensedAudioFormats(formats, 'EXCLUSIVE')).toEqual(formats)
    expect(getLicensedAudioFormats(formats, 'unknown')).toEqual([])
  })

  it('distinguishes preview-only audio from an older full file and ignores empty stems', () => {
    expect(
      getPublicAudioFormats({
        audioUrl: 'https://x.supabase.co/storage/v1/object/public/beat-previews/file.mp3',
        stemsFiles: '[]',
      })
    ).toEqual([])
    expect(
      getPublicAudioFormats({
        audioUrl: 'https://x.supabase.co/storage/v1/object/public/beats/file.wav',
        stemsFiles: '[{"url":"private.wav"}]',
      })
    ).toEqual(['WAV', 'Stems'])
  })
})
