import { toPublicLicenseType } from './beat-pricing'
import { getLegacyBeatFileType } from './legacy-beat-files'

export type PublicAudioFormat = 'MP3' | 'WAV' | 'Stems'

type BeatFiles = {
  audioUrl?: string | null
  audioOriginal?: string | null
  audioWav?: string | null
  stemsUrl?: string | null
  stemsFiles?: string | null
}

function hasIndividualStems(value?: string | null): boolean {
  if (!value) return false
  try {
    const files: unknown = JSON.parse(value)
    return (
      Array.isArray(files) &&
      files.length > 0 &&
      files.every((file) => file && typeof file.url === 'string' && file.url.trim().length > 0)
    )
  } catch {
    return false
  }
}

/** Diffuse uniquement les formats présents, jamais les emplacements des fichiers complets. */
export function getPublicAudioFormats(beat: BeatFiles): PublicAudioFormat[] {
  const legacy = getLegacyBeatFileType(beat.audioUrl)
  return [
    ...(beat.audioOriginal || legacy === 'mp3' ? (['MP3'] as const) : []),
    ...(beat.audioWav || legacy === 'wav' ? (['WAV'] as const) : []),
    ...(beat.stemsUrl || hasIndividualStems(beat.stemsFiles) ? (['Stems'] as const) : []),
  ]
}

export function getLicensedAudioFormats(
  formats: PublicAudioFormat[],
  license: string
): PublicAudioFormat[] {
  switch (toPublicLicenseType(license)) {
    case 'BASIC':
      return formats.filter((format) => format === 'MP3')
    case 'PREMIUM':
      return formats.filter((format) => format !== 'Stems')
    case 'EXCLUSIVE':
      return formats
    default:
      return []
  }
}

export const PUBLIC_LICENSE_RIGHTS = {
  BASIC: 'Non exclusive · usage promotionnel non commercial · 5 000 écoutes ou vues au maximum',
  PREMIUM: 'Non exclusive · usage commercial · 100 000 écoutes ou vues au maximum',
  EXCLUSIVE: 'Exploitation commerciale exclusive · sans plafond d’écoutes ou de vues',
} as const
