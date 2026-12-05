'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { Headphones, Pause, Play, SkipBack, SkipForward, X } from 'lucide-react'
import { useTranslation } from '@/i18n/LanguageContext'
import { configurePlaybackAudioSession } from '@/lib/audio/session'

export interface PreviewTrack {
  id: string
  url: string
  title: string
  producer?: string
}

type PreviewContextValue = {
  playingId: string | null
  togglePlay: (
    id: string,
    url: string,
    title: string,
    producer?: string,
    queue?: PreviewTrack[]
  ) => void
  stop: () => void
}

const PreviewContext = createContext<PreviewContextValue>({
  playingId: null,
  togglePlay: () => {},
  stop: () => {},
})

const previewRoutes = new Set(['/', '/marketplace', '/nouveautes', '/selection-semaine'])
const formatTime = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`

export function PublicPreviewProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const { t } = useTranslation()
  const audioRef = useRef<HTMLAudioElement>(null)
  const currentRef = useRef<PreviewTrack | null>(null)
  const requestId = useRef(0)
  const loadingRef = useRef(false)
  const [track, setTrack] = useState<PreviewTrack | null>(null)
  const [queue, setQueue] = useState<PreviewTrack[]>([])
  const [playingId, setPlayingId] = useState<string | null>(null)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [error, setError] = useState(false)

  const stop = useCallback(() => {
    requestId.current++
    loadingRef.current = false
    const audio = audioRef.current
    if (audio) {
      audio.pause()
      if (audio.hasAttribute('src')) {
        audio.removeAttribute('src')
        audio.load()
      }
    }
    currentRef.current = null
    setTrack(null)
    setQueue([])
    setPlayingId(null)
    setTime(0)
    setDuration(0)
    setError(false)
  }, [])

  useEffect(() => {
    if (!previewRoutes.has(pathname)) stop()
  }, [pathname, stop])

  const togglePlay: PreviewContextValue['togglePlay'] = useCallback(
    (id, url, title, producer, nextQueue) => {
      const audio = audioRef.current
      if (!audio || !url) return
      const sameTrack = currentRef.current?.id === id
      const request = ++requestId.current
      if (sameTrack && (!audio.paused || loadingRef.current)) {
        loadingRef.current = false
        audio.pause()
        setPlayingId(null)
        return
      }

      setError(false)
      if (nextQueue) setQueue(nextQueue)
      else if (!sameTrack) setQueue([])
      if (!sameTrack) {
        const next = { id, url, title, producer }
        currentRef.current = next
        setTrack(next)
        setTime(0)
        setDuration(0)
        audio.src = url
      }
      configurePlaybackAudioSession()
      loadingRef.current = true
      setPlayingId(id)
      void audio.play().catch(() => {
        if (requestId.current !== request) return
        loadingRef.current = false
        setPlayingId(null)
        setError(true)
      })
    },
    []
  )

  const contextValue = useMemo(
    () => ({ playingId, togglePlay, stop }),
    [playingId, togglePlay, stop]
  )
  const index = track ? queue.findIndex(({ id }) => id === track.id) : -1
  const queueItem = (offset: number) => {
    const item = queue[index + offset]
    if (index >= 0 && item) togglePlay(item.id, item.url, item.title, item.producer, queue)
  }

  return (
    <PreviewContext.Provider value={contextValue}>
      {children}
      <audio
        ref={audioRef}
        preload="metadata"
        onPlaying={() => {
          loadingRef.current = false
        }}
        onPause={(event) => {
          if (event.currentTarget.paused && !loadingRef.current) setPlayingId(null)
        }}
        onEnded={() => {
          loadingRef.current = false
          setPlayingId(null)
        }}
        onError={() => {
          if (!currentRef.current) return
          loadingRef.current = false
          setPlayingId(null)
          setError(true)
        }}
        onTimeUpdate={({ currentTarget }) => setTime(currentTarget.currentTime)}
        onLoadedMetadata={({ currentTarget }) =>
          setDuration(Number.isFinite(currentTarget.duration) ? currentTarget.duration : 0)
        }
      />
      {track && previewRoutes.has(pathname) && <div aria-hidden="true" className="h-32 sm:h-24" />}
      {track && previewRoutes.has(pathname) && (
        <aside
          aria-label={t('preview.label')}
          className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-3 right-[5.25rem] z-50 grid gap-x-3 gap-y-1 rounded-xl border border-white/15 bg-[#161616] p-2.5 text-[#f4efe7] shadow-xl sm:left-6 sm:max-w-xl sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
        >
          <div className="flex min-w-0 items-center gap-2">
            <Headphones
              size={17}
              className="hidden shrink-0 text-red-400 sm:block"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">{track.title}</p>
              {track.producer && (
                <p className="truncate text-xs text-[#b8afa6]">{track.producer}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1">
            {index > 0 && (
              <button
                type="button"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/10"
                onClick={() => queueItem(-1)}
                aria-label={t('preview.prev')}
              >
                <SkipBack size={16} aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#f4efe7] text-[#171513]"
              onClick={() => togglePlay(track.id, track.url, track.title, track.producer)}
              aria-label={t(playingId ? 'preview.pause' : 'preview.play')}
            >
              {playingId ? (
                <Pause size={17} aria-hidden="true" />
              ) : (
                <Play size={17} aria-hidden="true" />
              )}
            </button>
            {index >= 0 && index < queue.length - 1 && (
              <button
                type="button"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/10"
                onClick={() => queueItem(1)}
                aria-label={t('preview.next')}
              >
                <SkipForward size={16} aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/10"
              onClick={stop}
              aria-label={t('preview.close')}
            >
              <X size={17} aria-hidden="true" />
            </button>
          </div>
          {error ? (
            <p role="status" className="text-xs text-red-300 sm:col-span-2">
              {t('preview.error')}
            </p>
          ) : (
            duration > 0 && (
              <div className="flex items-center gap-2 text-[10px] tabular-nums text-[#b8afa6] sm:col-span-2">
                <span>{formatTime(time)}</span>
                <input
                  aria-label={t('preview.position')}
                  className="min-w-0 flex-1 accent-red-500"
                  type="range"
                  min={0}
                  max={duration}
                  step={0.1}
                  value={Math.min(time, duration)}
                  onChange={(event) => {
                    const nextTime = Number(event.currentTarget.value)
                    if (audioRef.current) audioRef.current.currentTime = nextTime
                    setTime(nextTime)
                  }}
                />
                <span>{formatTime(duration)}</span>
              </div>
            )
          )}
        </aside>
      )}
    </PreviewContext.Provider>
  )
}

export const usePublicPreview = () => useContext(PreviewContext)
