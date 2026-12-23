'use client'

interface AudioSeekBarProps {
  time: number
  duration: number
  onSeek: (seconds: number) => void
  onScrubStart?: () => void
  onScrubEnd?: () => void
  label?: string
  accentColor?: string
}

function formatTime(seconds: number) {
  const count = Math.floor(seconds)
  return `${Math.floor(count / 60)}:${String(count % 60).padStart(2, '0')}`
}

export default function AudioSeekBar({
  time,
  duration,
  onSeek,
  onScrubStart,
  onScrubEnd,
  label = 'Position dans l’extrait',
  accentColor = 'rgb(var(--c-ink))',
}: AudioSeekBarProps) {
  const total = Number.isFinite(duration) && duration > 0 ? duration : 0
  const elapsed = Number.isFinite(time) ? Math.min(total, Math.max(0, time)) : 0
  const elapsedLabel = formatTime(elapsed)
  const totalLabel = total > 0 ? formatTime(total) : '–:––'
  const position = total > 0 ? `${(elapsed / total) * 100}%` : '0%'

  return (
    <div className="flex min-w-0 items-center gap-2 text-xs font-medium tabular-nums text-zinc-200">
      <span className="min-w-[2.4em] shrink-0" data-audio-elapsed>
        {elapsedLabel}
      </span>
      <div className="relative flex h-10 min-w-0 flex-1 items-center rounded-md focus-within:ring-2 focus-within:ring-white/70">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-2 h-1.5 rounded-full bg-white/25"
        >
          <div
            className="h-full rounded-full"
            style={{ width: position, backgroundColor: accentColor }}
          />
          {total > 0 && (
            <span
              className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white"
              style={{ left: position }}
            />
          )}
        </div>
        <input
          type="range"
          min={0}
          max={total}
          step="any"
          value={elapsed}
          disabled={!total}
          onChange={(event) => onSeek(Number(event.currentTarget.value))}
          onPointerDown={onScrubStart}
          onPointerUp={onScrubEnd}
          onPointerCancel={onScrubEnd}
          onLostPointerCapture={onScrubEnd}
          onBlur={onScrubEnd}
          aria-label={label}
          aria-valuetext={`${elapsedLabel} / ${totalLabel}`}
          className="absolute inset-0 m-0 h-full w-full cursor-pointer touch-pan-y appearance-none bg-transparent opacity-0 disabled:cursor-default [&::-moz-range-thumb]:h-3.5 [&::-moz-range-thumb]:w-3.5 [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:appearance-none"
        />
      </div>
      <span className="min-w-[2.4em] shrink-0 text-right text-zinc-400" data-audio-duration>
        {totalLabel}
      </span>
    </div>
  )
}
