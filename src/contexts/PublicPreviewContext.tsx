'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { Headphones, Pause, Play, SkipBack, SkipForward, X } from 'lucide-react'
import { useTranslation } from '@/i18n/LanguageContext'
import AudioSeekBar from '@/components/audio/AudioSeekBar'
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

// Séparé du contexte principal : change plusieurs fois par seconde.
const PreviewProgressContext = createContext<{
  trackId: string | null
  ratio: number
  seek: (ratio: number) => void
}>({ trackId: null, ratio: 0, seek: () => {} })

const previewRoutes = new Set(['/', '/marketplace', '/nouveautes', '/selection-semaine'])
const canPreview = (pathname: string) =>
  previewRoutes.has(pathname) || /^\/(beat|auction|producer)\/[^/]+$/.test(pathname)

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
    if (!canPreview(pathname)) stop()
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
  const seek = useCallback((ratio: number) => {
    const audio = audioRef.current
    if (!audio || !Number.isFinite(audio.duration)) return
    audio.currentTime = Math.min(1, Math.max(0, ratio)) * audio.duration
    setTime(audio.currentTime)
  }, [])
  const trackId = track?.id ?? null
  const ratio = duration > 0 ? time / duration : 0
  const progressValue = useMemo(() => ({ trackId, ratio, seek }), [trackId, ratio, seek])
  const index = track ? queue.findIndex(({ id }) => id === track.id) : -1
  const queueItem = (offset: number) => {
    const item = queue[index + offset]
    if (index >= 0 && item) togglePlay(item.id, item.url, item.title, item.producer, queue)
  }

  return (
    <PreviewContext.Provider value={contextValue}>
      <PreviewProgressContext.Provider value={progressValue}>
        {children}
      </PreviewProgressContext.Provider>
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
        onDurationChange={({ currentTarget }) =>
          setDuration(Number.isFinite(currentTarget.duration) ? currentTarget.duration : 0)
        }
      />
      {track && canPreview(pathname) && <div aria-hidden="true" className="h-32 sm:h-24" />}
      {track && canPreview(pathname) && (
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
            <div className="sm:col-span-2">
              <AudioSeekBar
                label={t('preview.position')}
                time={time}
                duration={duration}
                onSeek={(seconds) => {
                  const audio = audioRef.current
                  if (!audio || !Number.isFinite(audio.duration)) return
                  audio.currentTime = seconds
                  setTime(seconds)
                }}
              />
            </div>
          )}
        </aside>
      )}
    </PreviewContext.Provider>
  )
}

export const usePreviewProgress = () => useContext(PreviewProgressContext)
export const usePublicPreview = () => useContext(PreviewContext)
