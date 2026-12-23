'use client'

import { useMemo } from 'react'
import { seedOf } from '@/components/ui/BeatSleeve'
import { usePreviewProgress } from '@/contexts/PublicPreviewContext'

/** Repère de lecture : un clic déplace la lecture. Le clavier passe par le lecteur du bas. */
export default function BeatWave({
  id,
  bars,
  onStart,
}: {
  id: string
  bars: number
  onStart: () => void
}) {
  const { trackId, ratio, seek } = usePreviewProgress()
  const heights = useMemo(() => {
    let seed = seedOf(id)
    return Array.from({ length: bars }, (_, index) => {
      seed = (seed * 9301 + 49297) % 233280
      const shape = 40 + 30 * Math.abs(Math.sin(index * 0.07))
      return Math.round(12 + Math.abs(Math.sin(index * 0.31 + (seed % 7))) * shape + (seed % 20))
    })
  }, [id, bars])
  const active = trackId === id
  return (
    <div
      className="mw"
      aria-hidden="true"
      onClick={(event) => {
        event.stopPropagation()
        if (!active) return onStart()
        const box = event.currentTarget.getBoundingClientRect()
        seek((event.clientX - box.left) / box.width)
      }}
    >
      {heights.map((height, index) => (
        <i
          key={index}
          className={active && index / bars < ratio ? 'on' : undefined}
          style={{ height: `${height}%` }}
        />
      ))}
    </div>
  )
}
