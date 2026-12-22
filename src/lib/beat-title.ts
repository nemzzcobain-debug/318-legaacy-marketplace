// Les beatmakers mettent souvent BPM, tonalité et signature dans le titre
// (« Pain 142Bpm Cmin Waza Master »). Ces infos sont déjà affichées à côté.
const NOTE = '[A-G](?:#|♯|b|♭)?\\s?(?:[Mm]in(?:or)?|[Mm]aj(?:or)?|m)'

export function cleanBeatTitle(title: string, producer?: string | null): string {
  let value = title
    .replace(/[([]\s*prod[^)\]]*[)\]]/gi, ' ')
    .replace(/\bprod(?:uced)?\.?\s*(?:by)\s+\S+/gi, ' ')
    .replace(/@\S+/g, ' ')
    .replace(/\b\d{2,3}\s?bpm\b/gi, ' ')
    .replace(new RegExp(`(^|\\s)${NOTE}(?=\\s|$)`, 'g'), ' ')
    .replace(/\s\d{2,3}\s*$/, ' ')

  for (const word of (producer ?? '').split(/\s+/).filter((w) => w.length > 2)) {
    const safe = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    value = value.replace(new RegExp(`(?:^|\\s)-?\\s*${safe}(?:\\s+master)?\\s*(?=$|-)`, 'gi'), ' ')
  }

  value = value.replace(/\s+/g, ' ').replace(/^[\s-]+|[\s-]+$/g, '')
  return value.length >= 2 ? value : title.trim()
}
