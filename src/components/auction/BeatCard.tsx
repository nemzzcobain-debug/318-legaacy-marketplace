'use client'

import { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { Play, Pause, Flame, Shield, Gavel, TrendingUp, Clock, Heart, Music } from 'lucide-react'
import CountdownTimer from '@/components/ui/CountdownTimer'
import AudioPlayer from '@/components/audio/AudioPlayer'
import LikeButton from '@/components/ui/LikeButton'
import type { Auction } from '@/types'

interface Props {
  auction: Auction
  onPlay?: (id: string) => void
  isPlaying?: boolean
}

export default function BeatCard({ auction, onPlay, isPlaying }: Props) {
  const [hovering, setHovering] = useState(false)

  const { beat } = auction
  const producer = beat.producer

  // Couleurs de fond par genre
  const genreGradients: Record<string, string> = {
    Trap: '',
    Drill: '',
    'R&B': '',
    Afrobeat: '',
    'Lo-Fi': '',
    Pop: '',
    'Boom Bap': '',
    Dancehall: '',
  }

  const gradient = genreGradients[beat.genre] || ''
  const isEndingSoon = auction.status === 'ENDING_SOON'
  const priceIncrease = Math.round(
    ((auction.currentBid - auction.startPrice) / auction.startPrice) * 100
  )

  return (
    <Link href={`/auction/${auction.id}`}>
      <div
        onMouseEnter={() => setHovering(true)}
        onMouseLeave={() => setHovering(false)}
        className={`
          bg-brand-card border rounded-2xl overflow-hidden cursor-pointer transition-all duration-300
          ${isEndingSoon ? 'border-ink' : 'border-brand-border'}
          ${hovering ? 'translate-y-[-4px] bg-brand-card-hover' : ''}
        `}
      >
        {/* Cover Area */}
        <div
          className={`h-44 bg-panel2 ${gradient} flex items-center justify-center relative overflow-hidden`}
        >
          {/* Cover Image */}
          {beat.coverImage ? (
            <Image
              src={beat.coverImage}
              alt={beat.title}
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 33vw"
            />
          ) : (
            <Music size={32} className="text-white/20 absolute" />
          )}

          {/* Hot Badge */}
          {auction.totalBids > 10 && (
            <div className="absolute top-2.5 left-2.5 rounded px-2.5 py-0.5 text-xs font-bold flex items-center gap-1 bg-ink text-paper hover:opacity-85">
              <Flame size={10} /> HOT
            </div>
          )}

          {/* Genre Badge */}
          <div className="absolute top-2.5 right-2.5 bg-white/10 rounded px-2.5 py-0.5 text-xs font-semibold text-white">
            {beat.genre}
          </div>

          {/* Play Button */}
          <button
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              onPlay?.(beat.id)
            }}
            className={`
              w-14 h-14 rounded-full bg-ink flex items-center justify-center transition-transform
              ${hovering ? 'scale-110' : 'scale-100'}
            `}
            aria-label={isPlaying ? 'Arrêter la lecture' : 'Lire le beat'}
            aria-pressed={isPlaying}
          >
            {isPlaying ? (
              <Pause size={24} className="text-black" />
            ) : (
              <Play size={24} className="text-black ml-0.5" />
            )}
          </button>

          {/* BPM & Key */}
          <div className="absolute bottom-2.5 left-2.5 flex gap-1.5">
            <span className="bg-black/60 rounded-md px-2 py-0.5 text-xs text-gray-300">
              {beat.bpm} BPM
            </span>
            {beat.key && (
              <span className="bg-black/60 rounded-md px-2 py-0.5 text-xs text-gray-300">
                {beat.key}
              </span>
            )}
          </div>

          {/* Like Button */}
          <div className="absolute bottom-2.5 right-2.5">
            <LikeButton
              beatId={beat.id}
              initialCount={beat._count?.likes || 0}
              size="sm"
              showCount={false}
            />
          </div>
        </div>

        {/* Content */}
        <div className="p-3.5">
          {/* Title & Producer */}
          <div className="mb-2.5">
            <h3 className="text-[15px] font-bold text-white leading-tight truncate">
              {beat.title}
            </h3>
            <div className="flex items-center gap-1.5 mt-1">
              <div className="w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold bg-panel2 text-ink">
                {producer.name[0]}
              </div>
              <span className="text-xs text-gray-400">{producer.displayName || producer.name}</span>
              {producer.producerStatus === 'APPROVED' && <Shield size={11} className="text-ink" />}
            </div>
          </div>

          {/* Audio Waveform Player */}
          {beat.audioUrl && (
            <div
              className="mb-2.5"
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
              }}
            >
              <AudioPlayer
                src={beat.audioUrl}
                compact
                isPlaying={isPlaying}
                onPlayToggle={() => onPlay?.(beat.id)}
              />
            </div>
          )}

          {/* Countdown */}
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs text-gray-400 flex items-center gap-1">
              <Clock size={11} /> Fin dans
            </span>
            <CountdownTimer endTime={auction.endTime} size="sm" showIcon={false} />
          </div>

          {/* Bid Info */}
          <div className="bg-ink/5 border border-ink/10 rounded-xl p-2.5 flex items-center justify-between">
            <div>
              <div className="text-xs text-gray-400 mb-0.5">Enchère actuelle</div>
              <div className="text-lg font-bold text-ink">{auction.currentBid}&euro;</div>
            </div>
            <div className="text-right">
              <div className="text-xs text-gray-400 mb-1">{auction.totalBids} enchères</div>
              <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-ink text-paper hover:opacity-85">
                <Gavel size={12} /> Encherir
              </span>
            </div>
          </div>

          {/* Stats */}
          <div className="flex justify-between mt-2.5 text-xs text-gray-400">
            <span className="flex items-center gap-1">
              <Play size={10} /> {beat.plays >= 20 ? beat.plays.toLocaleString() : '—'}
            </span>
            <span className="flex items-center gap-1">
              <Heart size={10} /> {beat._count?.likes || 0}
            </span>
            <span className="flex items-center gap-1">
              <TrendingUp size={10} /> +{priceIncrease}%
            </span>
          </div>
        </div>
      </div>
    </Link>
  )
}
