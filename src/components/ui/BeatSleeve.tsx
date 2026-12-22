import Image from 'next/image'

// Encres des pochettes typographiques : [fond, texte]
const INKS = [
  ['#2b3f8c', '#f3ead8'],
  ['#dcd6c8', '#1c1b19'],
  ['#24423b', '#e9dfc4'],
  ['#5c3b57', '#efc65b'],
  ['#e2a52b', '#1c1b19'],
  ['#8fa3a8', '#17191a'],
]

export function seedOf(id: string): number {
  let hash = 7
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) % 100003
  return hash
}

interface BeatSleeveProps {
  id: string
  title: string
  bpm?: number | null
  image?: string | null
  sizes: string
  priority?: boolean
}

/** Pochette du beat. Sans image, on compose le titre : jamais d'image inventée. */
export default function BeatSleeve({ id, title, bpm, image, sizes, priority }: BeatSleeveProps) {
  if (image) {
    return (
      <span className="art">
        <Image src={image} alt="" fill sizes={sizes} priority={priority} />
      </span>
    )
  }
  const words = title.split(/\s+/).slice(0, 5)
  const longest = Math.max(...words.map((word) => word.length))
  const size = Math.min(80 / words.length, 192 / longest)
  const [background, color] = INKS[seedOf(id) % INKS.length]
  return (
    <span className="art" aria-hidden="true">
      <span
        className="slv"
        style={
          { '--a': background, '--c': color, '--f': `${size.toFixed(1)}cqw` } as React.CSSProperties
        }
      >
        <b>
          {words.map((word, index) => (
            <span key={index} style={{ display: 'block' }}>
              {word}
            </span>
          ))}
        </b>
        <i>
          <span>{bpm || ''}</span>
          <span>318</span>
        </i>
      </span>
    </span>
  )
}
