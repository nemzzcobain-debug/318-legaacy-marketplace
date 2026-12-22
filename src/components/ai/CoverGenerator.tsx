'use client'

import { useState } from 'react'
import Image from 'next/image'
import { Loader2, X } from 'lucide-react'
import { COVER_STYLES } from '@/lib/cover-styles'

interface CoverGeneratorProps {
  onSelect: (imageUrl: string) => void
  onCancel: () => void
}

export default function CoverGenerator({ onSelect, onCancel }: CoverGeneratorProps) {
  const [prompt, setPrompt] = useState('')
  const [style, setStyle] = useState<string>(COVER_STYLES[0].id)
  const [generating, setGenerating] = useState(false)
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null)
  const [error, setError] = useState('')

  const handleGenerate = async () => {
    if (!prompt.trim() || prompt.trim().length < 3) {
      setError('Décris ta cover en quelques mots')
      return
    }

    setGenerating(true)
    setError('')
    setGeneratedUrl(null)

    try {
      const res = await fetch('/api/ai/generate-cover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: prompt.trim(), style }),
      })

      const data = await res.json()

      if (!res.ok) {
        setError(data.error || 'Erreur lors de la génération')
        return
      }

      setGeneratedUrl(data.imageUrl)
    } catch {
      setError('Erreur de connexion')
    } finally {
      setGenerating(false)
    }
  }

  const handleUse = () => {
    if (generatedUrl) onSelect(generatedUrl)
  }

  return (
    <div className="bg-[#13131a] border border-[#1e1e2e] rounded-2xl p-5 space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="font-bold text-white">Créer une pochette avec l&apos;IA</h3>
          <p className="mt-0.5 text-sm text-gray-400">
            Décris une scène ou un objet précis. Pour écrire un titre, mets-le entre guillemets.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Fermer"
          className="text-gray-400 transition hover:text-white"
        >
          <X size={18} />
        </button>
      </div>

      {/* Prompt Input */}
      <div>
        <label className="text-sm font-semibold text-gray-300 mb-1.5 block">Ta description</label>
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Ex : une cabine téléphonique vide à Barbès, la nuit, sous la pluie"
          rows={2}
          maxLength={500}
          disabled={generating}
          className="w-full bg-[#0a0a0a] border border-[#1e1e2e] rounded-xl px-3 py-2.5 text-white placeholder-gray-600 text-sm outline-none focus:border-white/40 transition resize-none disabled:opacity-50"
        />
        <div className="text-right text-[10px] text-gray-600 mt-0.5">{prompt.length}/500</div>
      </div>

      {/* Style Selection */}
      <div>
        <label className="text-sm font-semibold text-gray-300 mb-1.5 block">Style</label>
        <div className="flex flex-wrap gap-1.5">
          {COVER_STYLES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStyle(s.id)}
              disabled={generating}
              className={`px-3 py-2 rounded-lg text-sm font-semibold border transition ${
                style === s.id
                  ? 'text-black bg-white border-white'
                  : 'text-gray-400 bg-white/[0.02] border-[#1e1e2e] hover:text-white hover:border-white/10'
              } disabled:opacity-50`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Generate Button */}
      <button
        type="button"
        onClick={handleGenerate}
        disabled={generating || !prompt.trim()}
        className="w-full py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed bg-white text-black hover:bg-gray-200"
      >
        {generating ? (
          <>
            <Loader2 size={16} className="animate-spin" />
            Création en cours, jusqu&apos;à une minute
          </>
        ) : generatedUrl ? (
          'Essayer une autre version'
        ) : (
          'Créer la pochette'
        )}
      </button>

      {/* Error */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 text-red-400 text-sm" role="alert">
          {error}
        </div>
      )}

      {/* Preview */}
      {generatedUrl && (
        <div className="space-y-3">
          <div className="relative rounded-xl overflow-hidden border border-[#1e1e2e]">
            <Image
              src={generatedUrl}
              alt="Pochette créée avec l'IA"
              width={512}
              height={512}
              className="w-full aspect-square object-cover"
              unoptimized
            />
          </div>
          <button
            type="button"
            onClick={handleUse}
            className="w-full py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition bg-red-600 text-white hover:bg-red-500"
          >
            Utiliser cette pochette
          </button>
        </div>
      )}
    </div>
  )
}
