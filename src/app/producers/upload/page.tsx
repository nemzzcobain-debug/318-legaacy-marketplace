'use client'

import { useEffect, useState, useRef } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { useRouter, useSearchParams } from 'next/navigation'
import { loginPath } from '@/lib/login-path'
import Header from '@/components/layout/Header'
import Breadcrumbs from '@/components/ui/Breadcrumbs'
import AudioPlayer from '@/components/audio/AudioPlayer'
import {
  Upload,
  Music,
  Image as ImageIcon,
  X,
  Check,
  Loader2,
  Wand2,
  Gavel,
  Clock,
  DollarSign,
  Tag,
  FileAudio,
  Layers,
  Plus,
  Trash2,
  Info,
  ArrowLeft,
  ShoppingBag,
} from 'lucide-react'
import { GENRES, MOODS } from '@/types'
import CoverGenerator from '@/components/ai/CoverGenerator'
import { createAudioPreview } from '@/lib/audio/create-preview'
// Upload utilise des signed URLs générées par l'API (contourne RLS + limite 4.5MB Vercel)

const KEYS = [
  'C Major',
  'C# Major',
  'D Major',
  'D# Major',
  'E Major',
  'F Major',
  'F# Major',
  'G Major',
  'G# Major',
  'A Major',
  'A# Major',
  'B Major',
  'C Minor',
  'C# Minor',
  'D Minor',
  'D# Minor',
  'E Minor',
  'F Minor',
  'F# Minor',
  'G Minor',
  'G# Minor',
  'A Minor',
  'A# Minor',
  'B Minor',
]

export default function UploadBeatPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const searchParams = useSearchParams()
  const editBeatId = searchParams.get('edit')

  const [audioFile, setAudioFile] = useState<File | null>(null)
  const [audioPreview, setAudioPreview] = useState<string | null>(null)
  const [wavFile, setWavFile] = useState<File | null>(null)
  const [stemFiles, setStemFiles] = useState<File[]>([])
  const [coverFile, setCoverFile] = useState<File | null>(null)
  const [coverPreview, setCoverPreview] = useState<string | null>(null)

  // Prix licences
  const [priceMp3, setPriceMp3] = useState('')
  const [priceWav, setPriceWav] = useState('')

  const [title, setTitle] = useState('')
  const [genre, setGenre] = useState('')
  const [bpm, setBpm] = useState('')
  const [key, setKey] = useState('')
  const [mood, setMood] = useState('')
  const [description, setDescription] = useState('')
  const [tags, setTags] = useState('')
  const [aiUsage, setAiUsage] = useState<'NONE' | 'ASSISTIVE_ONLY' | 'GENERATIVE'>('NONE')
  const [aiUsageDetails, setAiUsageDetails] = useState('')
  const [creationSoftware, setCreationSoftware] = useState('')
  const [aiDeclarationAccepted, setAiDeclarationAccepted] = useState(false)

  // Mode de vente : une enchère est toujours exclusive, le leasing ne l'est jamais.
  const [saleMode, setSaleMode] = useState<'AUCTION' | 'LEASING'>('AUCTION')
  const enableAuction = saleMode === 'AUCTION'
  const [startPrice, setStartPrice] = useState('10')
  const [buyNowPrice, setBuyNowPrice] = useState('')
  const [auctionDuration, setAuctionDuration] = useState('24')
  const [auctionStartAt, setAuctionStartAt] = useState('')

  const [uploading, setUploading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')
  const [isPlaying, setIsPlaying] = useState(false)
  const [rejectionReason, setRejectionReason] = useState('')
  const [loadingBeat, setLoadingBeat] = useState(Boolean(editBeatId))

  const [dragOver, setDragOver] = useState(false)
  const [uploadProgress, setUploadProgress] = useState('')
  const [showAiGenerator, setShowAiGenerator] = useState(false)
  const [aiCoverUrl, setAiCoverUrl] = useState<string | null>(null)
  const audioInputRef = useRef<HTMLInputElement>(null)
  const wavInputRef = useRef<HTMLInputElement>(null)
  const stemsInputRef = useRef<HTMLInputElement>(null)
  const coverInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!editBeatId || status !== 'authenticated') return

    fetch(`/api/beats/${editBeatId}`)
      .then(async (res) => {
        const data = await res.json()
        if (!res.ok) throw new Error(data.error || 'Impossible de charger le beat')
        return data.beat
      })
      .then((beat) => {
        setTitle(beat.title || '')
        setGenre(beat.genre || '')
        setBpm(String(beat.bpm || ''))
        setKey(beat.key || '')
        setMood(beat.mood || '')
        setDescription(beat.description || '')
        try {
          setTags(JSON.parse(beat.tags || '[]').join(', '))
        } catch {
          setTags(beat.tags || '')
        }
        setPriceMp3(beat.priceMp3 ? String(beat.priceMp3) : '')
        setPriceWav(beat.priceWav ? String(beat.priceWav) : '')
        setSaleMode(beat.saleMode === 'LEASING' ? 'LEASING' : 'AUCTION')
        setRejectionReason(beat.rejectionReason || '')
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Erreur de chargement'))
      .finally(() => setLoadingBeat(false))
  }, [editBeatId, status])

  if (status === 'unauthenticated') {
    router.push(loginPath())
    return null
  }

  const handleAudioSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const allowedMimeTypes = ['audio/mpeg', 'audio/mp3', 'application/octet-stream', '']
    const allowedExtensions = ['.mp3']
    const fileExt = '.' + (file.name.split('.').pop()?.toLowerCase() || '')
    if (!allowedMimeTypes.includes(file.type) && !allowedExtensions.includes(fileExt)) {
      setError('Format non supporté. Le fichier principal doit être un MP3.')
      return
    }
    if (file.size > 200 * 1024 * 1024) {
      setError('Le fichier ne doit pas dépasser 200 MB.')
      return
    }

    setAudioFile(file)
    setAudioPreview(URL.createObjectURL(file))
    setError('')

    // Auto-fill title from filename
    if (!title) {
      const name = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ')
      setTitle(name)
    }
  }

  const handleCoverSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setCoverFile(file)
    setCoverPreview(URL.createObjectURL(file))
  }

  const handleWavSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const ext = file.name.split('.').pop()?.toLowerCase()
    if (ext !== 'wav') {
      setError('Le fichier doit être au format WAV')
      return
    }
    if (file.size > 200 * 1024 * 1024) {
      setError('Le fichier WAV ne doit pas dépasser 200 MB')
      return
    }
    setWavFile(file)
    // Un WAV peut être le seul fichier source du beat. Il sert alors aussi à
    // fabriquer l'aperçu public de 60 secondes.
    if (!audioFile) {
      setAudioPreview(URL.createObjectURL(file))
      if (!title) {
        const name = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ')
        setTitle(name)
      }
    }
    setError('')
  }

  const handleStemsSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    if (files.length === 0) return
    const invalidFiles = files.filter((f) => {
      const ext = f.name.split('.').pop()?.toLowerCase()
      return ext !== 'wav' && ext !== 'zip'
    })
    if (invalidFiles.length > 0) {
      setError('Les stems doivent être en WAV (individuellement) ou dans un ZIP')
      return
    }

    const combinedFiles = [...stemFiles, ...files]
    const zipFiles = combinedFiles.filter((f) => f.name.toLowerCase().endsWith('.zip'))
    if (zipFiles.length > 0 && combinedFiles.length > 1) {
      setError('Choisis soit un seul fichier ZIP, soit jusqu’à 30 fichiers WAV')
      return
    }

    const totalSize = combinedFiles.reduce((sum, f) => sum + f.size, 0)
    if (combinedFiles.length > 30) {
      setError('Maximum 30 stems par beat. Retire des stems avant d’en ajouter d’autres.')
      return
    }
    if (totalSize > 5 * 1024 * 1024 * 1024) {
      setError('La taille totale des stems ne doit pas dépasser 5 GB')
      return
    }
    setStemFiles(combinedFiles)
    setError('')
  }

  const removeStem = (index: number) => {
    setStemFiles((prev) => prev.filter((_, i) => i !== index))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const primaryAudioFile = audioFile || wavFile
    if (!primaryAudioFile || !title || !genre || !bpm) {
      setError('Ajoute au moins un MP3 ou un WAV, puis remplis le titre, le genre et le BPM')
      return
    }
    if (enableAuction && stemFiles.length === 0) {
      setError('Une enchère vend le beat en exclusif : ajoute les stems (WAV ou ZIP).')
      return
    }
    if (
      saleMode === 'LEASING' &&
      !((audioFile && Number(priceMp3) > 0) || (wavFile && Number(priceWav) > 0))
    ) {
      setError('En leasing, renseigne au moins un prix pour le MP3 ou le WAV fourni.')
      return
    }
    if (!creationSoftware.trim()) {
      setError('Indique le logiciel ou le matériel utilisé pour composer ce beat.')
      return
    }
    if (aiUsage === 'ASSISTIVE_ONLY' && !aiUsageDetails.trim()) {
      setError("Précise l'outil d'assistance IA utilisé et son rôle.")
      return
    }
    if (aiUsage === 'GENERATIVE') {
      setError(
        "318 LEGAACY n'accepte pas les instrumentales composées intégralement ou substantiellement par une IA générative."
      )
      return
    }
    if (!aiDeclarationAccepted) {
      setError("Tu dois accepter la déclaration d'authenticité avant l'envoi.")
      return
    }

    setUploading(true)
    setError('')

    try {
      const timestamp = Date.now()
      const slug = title.toLowerCase().replace(/[^a-z0-9]/g, '-')
      const audioExt = primaryAudioFile.name.split('.').pop() || (audioFile ? 'mp3' : 'wav')
      const audioFileName = `${timestamp}-${slug}.${audioExt}`

      let coverFileName: string | null = null
      if (coverFile && coverFile.size > 0) {
        const coverExt = coverFile.name.split('.').pop() || 'jpg'
        coverFileName = `${timestamp}-cover.${coverExt}`
      }

      // Si le WAV est l'unique source, il est déjà envoyé dans le slot principal :
      // inutile de transférer deux fois le même fichier lourd.
      const wavFileName = audioFile && wavFile ? `${timestamp}-${slug}.wav` : null

      // Généré localement : seules les 60 premières secondes seront publiques.
      setUploadProgress("Création de l'aperçu sécurisé (60 secondes)...")
      const audioPreviewFile = await createAudioPreview(primaryAudioFile)

      // Préparer les stems pour signed URLs
      const stemsForSigning = stemFiles.map((f) => ({
        name: f.name,
        contentType: f.name.toLowerCase().endsWith('.zip') ? 'application/zip' : 'audio/wav',
      }))

      // 1. Obtenir les signed URLs depuis l'API
      setUploadProgress("Préparation de l'upload...")
      const signedRes = await fetch('/api/beats/signed-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          editBeatId,
          audioFileName,
          audioContentType: primaryAudioFile.type || (audioFile ? 'audio/mpeg' : 'audio/wav'),
          coverFileName,
          coverContentType: coverFile?.type || null,
          wavFileName,
          wavContentType: wavFileName ? 'audio/wav' : null,
          stems: stemsForSigning.length > 0 ? stemsForSigning : null,
        }),
      })

      const signedData = await signedRes.json()
      if (!signedRes.ok) {
        setError(signedData.error || 'Erreur préparation upload')
        setUploading(false)
        return
      }

      // 2. Upload de l'aperçu public limité à 60 secondes
      setUploadProgress("Upload de l'aperçu sécurisé...")
      const previewUploadRes = await fetch(signedData.preview.signedUrl, {
        method: 'PUT',
        headers: { 'Content-Type': audioPreviewFile.file.type },
        body: audioPreviewFile.file,
      })

      if (!previewUploadRes.ok) {
        setError("Erreur lors de l'upload de l'aperçu audio")
        setUploading(false)
        return
      }

      // 3. Upload du fichier source complet dans le bucket privé
      setUploadProgress(`Stockage privé du ${audioFile ? 'MP3' : 'WAV'} complet...`)
      const audioUploadRes = await fetch(signedData.audioOriginal.signedUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': primaryAudioFile.type || (audioFile ? 'audio/mpeg' : 'audio/wav'),
        },
        body: primaryAudioFile,
      })

      if (!audioUploadRes.ok) {
        setError(`Erreur lors de l'upload du fichier ${audioFile ? 'MP3' : 'WAV'}`)
        setUploading(false)
        return
      }

      const audioUrl = signedData.preview.publicUrl
      const primaryPrivateUrl = signedData.audioOriginal.privateUrl
      const audioOriginalUrl = audioFile ? primaryPrivateUrl : null

      // 4. Upload WAV privé si fourni
      let wavUrl: string | null = !audioFile && wavFile ? primaryPrivateUrl : null
      if (audioFile && wavFile && signedData.wav) {
        setUploadProgress('Upload du WAV...')
        const wavUploadRes = await fetch(signedData.wav.signedUrl, {
          method: 'PUT',
          headers: { 'Content-Type': 'audio/wav' },
          body: wavFile,
        })
        if (wavUploadRes.ok) {
          wavUrl = signedData.wav.privateUrl
        }
      }

      // 5. Upload stems privés
      const uploadedStems: Array<{ name: string; url: string; size: number }> = []
      if (stemFiles.length > 0 && signedData.stems) {
        for (let i = 0; i < stemFiles.length; i++) {
          const stemFile = stemFiles[i]
          const stemData = signedData.stems[i]
          if (!stemData) continue
          const stemContentType = stemFile.name.toLowerCase().endsWith('.zip')
            ? 'application/zip'
            : 'audio/wav'
          setUploadProgress(`Upload stem ${i + 1}/${stemFiles.length} (${stemFile.name})...`)
          const stemUploadRes = await fetch(stemData.signedUrl, {
            method: 'PUT',
            headers: { 'Content-Type': stemContentType },
            body: stemFile,
          })
          if (!stemUploadRes.ok) {
            setError(
              `Échec de l'upload du stem « ${stemFile.name} » (${(stemFile.size / (1024 * 1024)).toFixed(1)} MB). Réessaie ou vérifie la taille du fichier.`
            )
            setUploading(false)
            return
          }
          if (stemUploadRes.ok) {
            uploadedStems.push({
              name: stemFile.name,
              url: stemData.privateUrl,
              size: stemFile.size,
            })
          }
        }
      }

      // 6. Upload cover si fournie
      let coverUrl: string | null = null
      if (aiCoverUrl) {
        coverUrl = aiCoverUrl
      } else if (coverFile && coverFile.size > 0 && signedData.cover) {
        setUploadProgress('Upload de la cover...')
        const coverUploadRes = await fetch(signedData.cover.signedUrl, {
          method: 'PUT',
          headers: { 'Content-Type': coverFile.type },
          body: coverFile,
        })
        if (coverUploadRes.ok) {
          coverUrl = signedData.cover.publicUrl
        }
      }

      // 7. Envoyer les métadonnées à l'API
      setUploadProgress('Enregistrement du beat...')
      const res = await fetch('/api/beats/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          editBeatId,
          title,
          genre,
          bpm: parseInt(bpm),
          key: key || null,
          mood: mood || null,
          description: description || null,
          tags: tags
            ? tags
                .split(',')
                .map((t) => t.trim())
                .filter(Boolean)
            : [],
          audioUrl,
          audioOriginalUrl,
          audioDuration: Math.round(audioPreviewFile.sourceDuration),
          coverUrl,
          wavUrl,
          stemsFiles: uploadedStems.length > 0 ? uploadedStems : null,
          saleMode,
          priceMp3: saleMode === 'LEASING' && audioFile ? priceMp3 || null : null,
          priceWav: saleMode === 'LEASING' && wavFile ? priceWav || null : null,
          audioFileName: primaryAudioFile.name,
          audioSize: primaryAudioFile.size,
          // Auction data
          enableAuction,
          startPrice: enableAuction ? parseFloat(startPrice || '10') : null,
          premiumPrice: null,
          exclusivePrice: null,
          buyNowPrice: enableAuction && buyNowPrice ? parseFloat(buyNowPrice) : null,
          auctionDuration: enableAuction ? parseFloat(auctionDuration) : null,
          auctionStartAt:
            enableAuction && auctionStartAt ? new Date(auctionStartAt).toISOString() : null,
          bidIncrement: enableAuction ? 5 : null, // Incrément fixe 5 EUR
          aiDeclarationAccepted,
          aiUsage,
          aiUsageDetails: aiUsage === 'ASSISTIVE_ONLY' ? aiUsageDetails.trim() : null,
          creationSoftware: creationSoftware.trim(),
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        setError(data.error || "Erreur lors de l'enregistrement")
        return
      }

      setSuccess(true)
      setTimeout(() => router.push('/dashboard'), 2000)
    } catch (err) {
      console.error('Upload error:', err)
      setError(err instanceof Error ? err.message : 'Erreur de connexion')
    } finally {
      setUploading(false)
      setUploadProgress('')
    }
  }

  const handleAudioDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setDragOver(false)
    const file = e.dataTransfer.files?.[0]
    if (!file) return
    // Simulate change event by creating a synthetic target
    const fakeEvent = {
      target: { files: [file] },
    } as unknown as React.ChangeEvent<HTMLInputElement>
    handleAudioSelect(fakeEvent)
  }

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setDragOver(true)
  }

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setDragOver(false)
  }

  const removeAudio = () => {
    setAudioFile(null)
    setPriceMp3('')
    setAudioPreview(wavFile ? URL.createObjectURL(wavFile) : null)
    setIsPlaying(false)
    if (audioInputRef.current) audioInputRef.current.value = ''
  }

  const removeWav = () => {
    setWavFile(null)
    setPriceWav('')
    if (!audioFile) {
      setAudioPreview(null)
      setIsPlaying(false)
    }
    if (wavInputRef.current) wavInputRef.current.value = ''
  }

  const removeCover = () => {
    setCoverFile(null)
    setCoverPreview(null)
    if (coverInputRef.current) coverInputRef.current.value = ''
  }

  if (success) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <div className="text-center">
          <div className="w-20 h-20 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-4">
            <Check size={40} className="text-green-400" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Beat envoyé !</h2>
          <p className="text-amber-400 font-semibold mb-1">En attente de validation</p>
          <p className="text-gray-400 text-sm">
            Tu recevras une notification après vérification par 318 LEGAACY.
          </p>
          <p className="text-gray-600 text-xs mt-3">Redirection vers le dashboard...</p>
        </div>
      </div>
    )
  }

  // Écran hero désactivé : le beatmaker atterrit direct sur le formulaire complet
  if (false) {
    return (
      <div className="min-h-screen bg-[#0a0a0a]">
        <Header />
        <div className="flex flex-col items-center justify-center min-h-[calc(100vh-80px)]">
          <div
            onClick={() => audioInputRef.current?.click()}
            onDrop={handleAudioDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            className={`flex flex-col items-center justify-center cursor-pointer transition-all group ${
              dragOver ? 'scale-105' : ''
            }`}
          >
            <div
              className={`w-40 h-40 rounded-full flex items-center justify-center mb-6 transition-all group-hover:scale-110 group-hover:shadow-[0_0_60px_rgba(225,29,72,0.4)] ${
                dragOver
                  ? 'bg-[#e11d48] shadow-[0_0_80px_rgba(225,29,72,0.6)]'
                  : 'bg-[#e11d48]/90 shadow-[0_0_40px_rgba(225,29,72,0.3)]'
              }`}
            >
              <Upload size={48} className="text-white" />
            </div>
            <h1 className="text-4xl font-black text-[#e11d48] tracking-tight mb-2">UPLOAD</h1>
            <p className="text-gray-400 text-center text-sm">
              {dragOver ? 'Lâche ton fichier ici' : 'Clique ou glisse ton beat ici'}
            </p>
            <p className="text-gray-600 text-xs mt-1">MP3, WAV, FLAC · Max 200 MB</p>
          </div>
          <input
            ref={audioInputRef}
            type="file"
            accept="audio/mpeg,audio/mp3,.mp3"
            onChange={handleAudioSelect}
            className="hidden"
          />
          {error && (
            <div className="mt-6 bg-red-500/10 border border-red-500/30 rounded-xl p-4 text-red-400 text-sm max-w-sm text-center">
              {error}
            </div>
          )}
        </div>
      </div>
    )
  }

  if (loadingBeat) {
    return (
      <div className="min-h-screen bg-[#08080c]">
        <Header />
        <div className="flex justify-center py-32">
          <Loader2 size={32} className="animate-spin text-[#e11d48]" />
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a]">
      <Header />

      <main className="max-w-3xl mx-auto px-4 py-10">
        <Breadcrumbs
          items={[
            { label: 'Tableau de bord', href: '/dashboard' },
            { label: editBeatId ? 'Corriger le beat' : 'Upload' },
          ]}
        />
        <Link
          href="/dashboard"
          className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-2 text-sm font-semibold text-gray-300 transition hover:border-red-500/30 hover:bg-red-500/[0.07] hover:text-white"
        >
          <ArrowLeft size={15} />
          Retour au tableau de bord
        </Link>

        <div className="mb-8">
          <h1 className="text-3xl font-black text-white mb-2">Upload un beat</h1>
          <p className="text-gray-400">Partage ton instrumentale et mets-la aux enchères</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {editBeatId && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
              <p className="font-bold text-amber-300">Modifications demandées</p>
              <p className="mt-1 text-sm text-amber-100">{rejectionReason}</p>
              <p className="mt-2 text-xs text-amber-200/70">
                Corrige les informations et sélectionne de nouveau les fichiers avant de renvoyer le
                beat.
              </p>
            </div>
          )}
          {/* Audio Upload */}
          <div>
            <label className="text-sm font-semibold text-white mb-2 block">
              Fichier MP3{' '}
              <span className="text-gray-500 text-xs font-normal">
                (optionnel si tu ajoutes un WAV)
              </span>
            </label>
            <p className="mb-3 text-xs text-emerald-400/80">
              Ajoute au minimum un MP3 ou un WAV. Un aperçu public de 60 secondes sera créé
              automatiquement et le fichier complet restera privé.
            </p>
            {!audioFile ? (
              <div
                onClick={() => audioInputRef.current?.click()}
                onDrop={handleAudioDrop}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                className={`border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition group ${
                  dragOver
                    ? 'border-[#e11d48] bg-[#e11d4810]'
                    : 'border-[#1e1e2e] hover:border-[#e11d4840]'
                }`}
              >
                <div className="w-16 h-16 rounded-full bg-[#e11d4810] flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition">
                  <Music size={28} className="text-[#e11d48]" />
                </div>
                <p className="text-white font-semibold mb-1">Glisse ton beat ici</p>
                <p className="text-gray-500 text-sm">MP3 uniquement, max 200 MB</p>
              </div>
            ) : (
              <div className="bg-[#13131a] border border-[#1e1e2e] rounded-2xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Music size={16} className="text-[#e11d48]" />
                    <span className="text-sm text-white truncate max-w-[250px]">
                      {audioFile.name}
                    </span>
                    <span className="text-xs text-gray-500">
                      ({(audioFile.size / 1024 / 1024).toFixed(1)} MB)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={removeAudio}
                    className="text-gray-500 hover:text-red-400 transition"
                  >
                    <X size={18} />
                  </button>
                </div>
                {audioPreview && (
                  <AudioPlayer
                    src={audioPreview}
                    compact
                    isPlaying={isPlaying}
                    onPlayToggle={() => setIsPlaying((playing) => !playing)}
                  />
                )}
              </div>
            )}
            <input
              ref={audioInputRef}
              type="file"
              accept="audio/mpeg,audio/mp3,.mp3"
              onChange={handleAudioSelect}
              className="hidden"
            />
          </div>

          {/* WAV Upload */}
          <div>
            <label className="text-sm font-semibold text-white mb-2 block">
              Fichier WAV{' '}
              <span className="text-gray-500 text-xs font-normal">
                (peut être envoyé seul — accessible à l&apos;achat Premium)
              </span>
            </label>
            {!wavFile ? (
              <div
                onClick={() => wavInputRef.current?.click()}
                className="border-2 border-dashed border-[#1e1e2e] rounded-2xl p-6 text-center cursor-pointer hover:border-blue-500/40 transition group"
              >
                <div className="flex items-center justify-center gap-3">
                  <div className="w-12 h-12 rounded-lg bg-blue-500/10 flex items-center justify-center group-hover:scale-110 transition">
                    <FileAudio size={20} className="text-blue-400" />
                  </div>
                  <div className="text-left">
                    <p className="text-white text-sm font-semibold">Ajouter le fichier WAV</p>
                    <p className="text-gray-500 text-xs">Format WAV uniquement, max 200 MB</p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-[#13131a] border border-blue-500/30 rounded-2xl p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
                    <FileAudio size={18} className="text-blue-400" />
                  </div>
                  <div>
                    <p className="text-sm text-white font-medium truncate max-w-[250px]">
                      {wavFile.name}
                    </p>
                    <p className="text-xs text-gray-500">
                      {(wavFile.size / 1024 / 1024).toFixed(1)} MB
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={removeWav}
                  className="text-gray-500 hover:text-red-400 transition"
                >
                  <X size={18} />
                </button>
              </div>
            )}
            <input
              ref={wavInputRef}
              type="file"
              accept=".wav,audio/wav,audio/x-wav"
              onChange={handleWavSelect}
              className="hidden"
            />
          </div>

          {/* Stems Upload */}
          <div>
            <label className="text-sm font-semibold text-white mb-2 block">
              Stems{' '}
              <span className="text-gray-500 text-xs font-normal">
                (pistes séparées — accessibles à l&apos;achat Stems)
              </span>
            </label>
            <div className="space-y-2">
              {stemFiles.length > 0 && (
                <div className="bg-[#13131a] border border-purple-500/30 rounded-2xl p-4 space-y-2">
                  {stemFiles.map((file, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between py-1.5 px-3 rounded-lg bg-white/[0.02]"
                    >
                      <div className="flex items-center gap-2">
                        <Layers size={14} className="text-purple-400" />
                        <span className="text-sm text-white truncate max-w-[200px]">
                          {file.name}
                        </span>
                        <span className="text-xs text-gray-500">
                          ({(file.size / 1024 / 1024).toFixed(1)} MB)
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeStem(index)}
                        className="text-gray-500 hover:text-red-400 transition"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                  <p className="text-xs text-gray-500 pt-1">
                    {stemFiles.length}/30 stems —{' '}
                    {(stemFiles.reduce((s, f) => s + f.size, 0) / 1024 / 1024).toFixed(1)} MB total
                  </p>
                </div>
              )}
              <div
                onClick={() => stemsInputRef.current?.click()}
                className="border-2 border-dashed border-[#1e1e2e] rounded-2xl p-5 text-center cursor-pointer hover:border-purple-500/40 transition group"
              >
                <div className="flex items-center justify-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-purple-500/10 flex items-center justify-center group-hover:scale-110 transition">
                    <Plus size={18} className="text-purple-400" />
                  </div>
                  <div className="text-left">
                    <p className="text-purple-300 text-sm font-semibold">
                      {stemFiles.length > 0 ? "Ajouter d'autres stems" : 'Ajouter les stems'}
                    </p>
                    <p className="text-gray-500 text-xs">
                      Jusqu&apos;à 30 fichiers WAV ou un fichier ZIP contenant tous les stems — 5 GB
                      maximum.
                    </p>
                  </div>
                </div>
              </div>
            </div>
            <input
              ref={stemsInputRef}
              type="file"
              accept=".wav,.zip,audio/wav,audio/x-wav,application/zip"
              multiple
              onChange={handleStemsSelect}
              className="hidden"
            />
          </div>

          {/* ─── MODE DE VENTE ─── */}
          <div className="space-y-4 rounded-2xl border border-[#1e1e2e] bg-[#0d0d14] p-5">
            <div>
              <h2 className="text-sm font-bold text-white">Choisis le mode de vente</h2>
              <p className="mt-1 text-xs leading-relaxed text-gray-500">
                Ce choix détermine les droits vendus et empêche de mélanger leasing et enchère.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <button
                type="button"
                onClick={() => setSaleMode('AUCTION')}
                className={`rounded-xl border p-4 text-left transition ${
                  saleMode === 'AUCTION'
                    ? 'border-[#e11d48] bg-[#e11d48]/10'
                    : 'border-[#29293a] bg-[#13131a] hover:border-[#e11d48]/40'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e11d48]/15">
                    <Gavel size={20} className="text-[#fb7185]" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">Enchère exclusive</p>
                    <p className="mt-1 text-xs leading-relaxed text-gray-400">
                      Une seule vente. Le gagnant obtient les droits exclusifs et les stems.
                    </p>
                    <p className="mt-2 text-[11px] font-bold text-[#fb7185]">Stems obligatoires</p>
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSaleMode('LEASING')}
                className={`rounded-xl border p-4 text-left transition ${
                  saleMode === 'LEASING'
                    ? 'border-emerald-500 bg-emerald-500/10'
                    : 'border-[#29293a] bg-[#13131a] hover:border-emerald-500/40'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15">
                    <ShoppingBag size={20} className="text-emerald-400" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">Leasing</p>
                    <p className="mt-1 text-xs leading-relaxed text-gray-400">
                      Licences Basic MP3 et Premium WAV vendables plusieurs fois, sans exclusivité.
                    </p>
                    <p className="mt-2 text-[11px] font-bold text-emerald-400">
                      Aucune enchère possible
                    </p>
                  </div>
                </div>
              </button>
            </div>

            {enableAuction && (
              <div className="space-y-5 border-t border-[#1e1e2e] pt-5">
                {/* Prix départ + Achat immédiat + Durée */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                  <div>
                    <label className="text-sm font-semibold text-white mb-2 flex items-center gap-1.5">
                      <DollarSign size={14} className="text-green-400" />
                      Prix de la mise de départ (EUR){' '}
                      <span className="relative group/tip ml-1.5 inline-flex items-center justify-center w-5 h-5 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/50 cursor-help hover:bg-blue-500/40 transition">
                        <Info size={11} />
                        <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover/tip:block w-64 p-3 rounded-xl bg-[#1a1a24] border border-[#2a2a3a] text-[11px] text-gray-200 font-normal leading-relaxed z-50 shadow-2xl normal-case">
                          Montant auquel démarre l&apos;enchère. Les acheteurs placeront leurs
                          offres à partir de ce prix. Surenchère minimum : +5€.
                        </span>
                      </span>
                    </label>
                    <input
                      type="number"
                      value={startPrice}
                      onChange={(e) => setStartPrice(e.target.value)}
                      placeholder="5"
                      min="1"
                      step="1"
                      className="w-full bg-[#13131a] border border-[#1e1e2e] rounded-xl px-4 py-3 text-white placeholder-gray-600 text-sm outline-none focus:border-[#e11d4840] transition"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-semibold text-white mb-2 flex items-center gap-1.5">
                      <Tag size={14} className="text-amber-400" />
                      Achat immédiat{' '}
                      <span className="relative group/tip ml-1.5 inline-flex items-center justify-center w-5 h-5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/50 cursor-help hover:bg-amber-500/40 transition">
                        <Info size={11} />
                        <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover/tip:block w-64 p-3 rounded-xl bg-[#1a1a24] border border-[#2a2a3a] text-[11px] text-gray-200 font-normal leading-relaxed z-50 shadow-2xl normal-case">
                          Prix auquel un acheteur peut clore l&apos;enchère instantanément sans
                          attendre la fin. Optionnel : laisse vide pour laisser l&apos;enchère aller
                          jusqu&apos;au bout.
                        </span>
                      </span>
                      <span className="text-gray-500 text-xs font-normal ml-1">optionnel</span>
                    </label>
                    <input
                      type="number"
                      value={buyNowPrice}
                      onChange={(e) => setBuyNowPrice(e.target.value)}
                      placeholder="Ex: 500"
                      min="1"
                      step="1"
                      className="w-full bg-[#13131a] border border-[#1e1e2e] rounded-xl px-4 py-3 text-white placeholder-gray-600 text-sm outline-none focus:border-[#e11d4840] transition"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-semibold text-white mb-2 flex items-center gap-1.5">
                      <Clock size={14} className="text-blue-400" />
                      Durée de l&apos;enchère{' '}
                      <span className="relative group/tip ml-1.5 inline-flex items-center justify-center w-5 h-5 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/50 cursor-help hover:bg-blue-500/40 transition">
                        <Info size={11} />
                        <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover/tip:block w-64 p-3 rounded-xl bg-[#1a1a24] border border-[#2a2a3a] text-[11px] text-gray-200 font-normal leading-relaxed z-50 shadow-2xl normal-case">
                          Temps pendant lequel les acheteurs peuvent enchérir. À la fin, le plus
                          offrant remporte le beat.
                        </span>
                      </span>
                    </label>
                    <select
                      value={auctionDuration}
                      onChange={(e) => setAuctionDuration(e.target.value)}
                      className="w-full bg-[#13131a] border border-[#1e1e2e] rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-[#e11d4840] transition"
                    >
                      <option value="0.25">15 minutes</option>
                      <option value="0.5">30 minutes</option>
                      <option value="1">1 heure</option>
                      <option value="2">2 heures</option>
                      <option value="3">3 heures</option>
                      <option value="4">4 heures</option>
                      <option value="5">5 heures</option>
                      <option value="6">6 heures</option>
                      <option value="7">7 heures</option>
                      <option value="8">8 heures</option>
                      <option value="9">9 heures</option>
                      <option value="10">10 heures</option>
                      <option value="11">11 heures</option>
                      <option value="12">12 heures</option>
                      <option value="13">13 heures</option>
                      <option value="14">14 heures</option>
                      <option value="15">15 heures</option>
                      <option value="16">16 heures</option>
                      <option value="17">17 heures</option>
                      <option value="18">18 heures</option>
                      <option value="19">19 heures</option>
                      <option value="20">20 heures</option>
                      <option value="21">21 heures</option>
                      <option value="22">22 heures</option>
                      <option value="23">23 heures</option>
                      <option value="24">24 heures</option>
                      <option value="48">48 heures</option>
                      <option value="72">3 jours</option>
                      <option value="168">7 jours</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-sm font-semibold text-white mb-2 flex items-center gap-1.5">
                    <Clock size={14} className="text-purple-400" />
                    Date et heure de démarrage
                    <span className="text-gray-500 text-xs font-normal ml-1">optionnel</span>
                    <span className="relative group/tip ml-1.5 inline-flex items-center justify-center w-5 h-5 rounded-full bg-purple-500/20 text-purple-400 border border-purple-500/50 cursor-help hover:bg-purple-500/40 transition">
                      <Info size={11} />
                      <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover/tip:block w-64 p-3 rounded-xl bg-[#1a1a24] border border-[#2a2a3a] text-[11px] text-gray-200 font-normal leading-relaxed z-50 shadow-2xl normal-case">
                        Laisse vide pour démarrer dès l&apos;approbation. Si tu choisis une date
                        future, ton beat restera masqué jusqu&apos;à cette date après sa validation.
                      </span>
                    </span>
                  </label>
                  <input
                    type="datetime-local"
                    value={auctionStartAt}
                    onChange={(e) => setAuctionStartAt(e.target.value)}
                    className="w-full bg-[#13131a] border border-[#1e1e2e] rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-[#e11d4840] transition"
                  />
                  <p className="text-xs text-gray-500 mt-2">
                    Vide = l&apos;enchère démarrera dès que le beat aura été approuvé.
                  </p>
                </div>

                <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-4">
                  <p className="text-sm font-bold text-amber-300">
                    Licence Exclusive — WAV + stems
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-amber-100/70">
                    La licence est fixée automatiquement. Une fois payée, la prod est retirée de la
                    vente et ne peut plus être vendue à un autre artiste.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Prix par licence leasing */}
          {saleMode === 'LEASING' && (
            <div className="border border-emerald-500/20 rounded-2xl p-5 bg-emerald-500/5">
              <label className="text-sm font-semibold text-white mb-1 flex items-center gap-2">
                <DollarSign size={16} className="text-green-400" />
                Prix des licences leasing
              </label>
              <p className="mb-4 text-xs leading-relaxed text-gray-500">
                Tu peux proposer le MP3, le WAV ou les deux. Chaque licence peut être vendue
                plusieurs fois et reste non exclusive.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div
                  className={`p-3 rounded-xl border ${audioFile ? 'border-blue-500/30 bg-blue-500/5' : 'border-gray-700/30 bg-gray-800/5 opacity-50'}`}
                >
                  <p className="text-sm font-bold text-blue-400">
                    MP3 <span className="text-[9px] font-normal opacity-60 ml-1">(Basic)</span>
                  </p>
                  <p className="text-[11px] text-blue-400/70 mb-2 leading-snug min-h-[34px]">
                    Non-commercial · 5K streams max · Crédits requis
                  </p>
                  <div className="relative">
                    <input
                      type="number"
                      value={priceMp3}
                      onChange={(e) => setPriceMp3(e.target.value)}
                      placeholder="19"
                      min="1"
                      disabled={!audioFile}
                      className="w-full bg-[#0a0a12] border border-blue-500/20 rounded-lg px-3 py-2 text-white text-sm outline-none focus:border-blue-500/50 transition disabled:opacity-50"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-500">
                      €
                    </span>
                  </div>
                </div>
                <div
                  className={`p-3 rounded-xl border ${wavFile ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-gray-700/30 bg-gray-800/5 opacity-50'}`}
                >
                  <p className="text-sm font-bold text-emerald-400">
                    WAV <span className="text-[9px] font-normal opacity-60 ml-1">(Premium)</span>
                  </p>
                  <p className="text-[11px] text-emerald-400/70 mb-2 leading-snug min-h-[34px]">
                    Commercial · 50K streams · Crédits requis
                  </p>
                  <div className="relative">
                    <input
                      type="number"
                      value={priceWav}
                      onChange={(e) => setPriceWav(e.target.value)}
                      placeholder="39"
                      min="1"
                      disabled={!wavFile}
                      className="w-full bg-[#0a0a12] border border-emerald-500/20 rounded-lg px-3 py-2 text-white text-sm outline-none focus:border-emerald-500/50 transition disabled:opacity-50"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-500">
                      €
                    </span>
                  </div>
                </div>
              </div>
              <p className="text-xs text-gray-500 mt-3">
                Les fichiers complets ne seront accessibles qu&apos;après le paiement de la licence
                correspondante.
              </p>
            </div>
          )}

          {/* Cover Image */}
          <div>
            <label className="text-sm font-semibold text-white mb-2 block">Cover (optionnel)</label>
            {!coverPreview && !aiCoverUrl && !showAiGenerator ? (
              <div className="flex flex-wrap gap-3">
                <div
                  onClick={() => coverInputRef.current?.click()}
                  className="border-2 border-dashed border-[#1e1e2e] rounded-2xl p-6 text-center cursor-pointer hover:border-[#e11d4840] transition group inline-flex items-center gap-3"
                >
                  <div className="w-12 h-12 rounded-lg bg-[#e11d4810] flex items-center justify-center group-hover:scale-110 transition">
                    <ImageIcon size={20} className="text-[#e11d48]" />
                  </div>
                  <div className="text-left">
                    <p className="text-white text-sm font-semibold">Mettre mon image</p>
                    <p className="text-gray-500 text-xs">JPG, PNG, max 5 MB</p>
                  </div>
                </div>
                <div
                  onClick={() => setShowAiGenerator(true)}
                  className="border-2 border-dashed border-[#1e1e2e] rounded-2xl p-6 text-center cursor-pointer hover:border-[#e11d4840] transition group inline-flex items-center gap-3"
                >
                  <div className="w-12 h-12 rounded-lg bg-[#e11d4810] flex items-center justify-center group-hover:scale-110 transition">
                    <Wand2 size={20} className="text-[#e11d48]" />
                  </div>
                  <div className="text-left">
                    <p className="text-white text-sm font-semibold">Créer avec l&apos;IA</p>
                    <p className="text-gray-500 text-xs">Photo, collage, affiche…</p>
                  </div>
                </div>
              </div>
            ) : showAiGenerator && !aiCoverUrl ? (
              <CoverGenerator
                onSelect={(url) => {
                  setAiCoverUrl(url)
                  setShowAiGenerator(false)
                  setCoverFile(null)
                  setCoverPreview(null)
                }}
                onCancel={() => setShowAiGenerator(false)}
              />
            ) : coverPreview || aiCoverUrl ? (
              <div className="relative inline-block">
                <Image
                  src={(aiCoverUrl || coverPreview)!}
                  alt="Cover"
                  width={128}
                  height={128}
                  className="w-32 h-32 rounded-xl object-cover"
                  unoptimized={!!aiCoverUrl}
                />
                {aiCoverUrl && (
                  <div className="absolute top-1 left-1 px-1.5 py-0.5 rounded-md bg-black/70 backdrop-blur-sm">
                    <span className="text-[9px] text-white font-bold">IA</span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    removeCover()
                    setAiCoverUrl(null)
                    setShowAiGenerator(false)
                  }}
                  className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-500 flex items-center justify-center"
                >
                  <X size={12} className="text-white" />
                </button>
              </div>
            ) : null}
            <input
              ref={coverInputRef}
              type="file"
              accept="image/*"
              onChange={handleCoverSelect}
              className="hidden"
            />
            <p className="mt-2 text-sm text-gray-400">
              Utilise une image qui t&apos;appartient : pas de capture de clip, de film, d&apos;anime
              ou de post Instagram.
            </p>
          </div>

          {/* Title */}
          <div>
            <label className="text-sm font-semibold text-white mb-2 block">
              Titre <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Midnight Vendetta"
              className="w-full bg-[#13131a] border border-[#1e1e2e] rounded-xl px-4 py-3 text-white placeholder-gray-600 text-sm outline-none focus:border-[#e11d4840] transition"
            />
          </div>

          {/* Genre + BPM + Key row */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="text-sm font-semibold text-white mb-2 block">
                Genre <span className="text-red-400">*</span>
              </label>
              <select
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className="w-full bg-[#13131a] border border-[#1e1e2e] rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-[#e11d4840] transition"
              >
                <option value="">Choisir</option>
                {GENRES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-sm font-semibold text-white mb-2 block">
                BPM <span className="text-red-400">*</span>
              </label>
              <input
                type="number"
                value={bpm}
                onChange={(e) => setBpm(e.target.value)}
                placeholder="140"
                min="60"
                max="300"
                className="w-full bg-[#13131a] border border-[#1e1e2e] rounded-xl px-4 py-3 text-white placeholder-gray-600 text-sm outline-none focus:border-[#e11d4840] transition"
              />
            </div>
            <div>
              <label className="text-sm font-semibold text-white mb-2 block">Tonalite</label>
              <select
                value={key}
                onChange={(e) => setKey(e.target.value)}
                className="w-full bg-[#13131a] border border-[#1e1e2e] rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-[#e11d4840] transition"
              >
                <option value="">Choisir</option>
                {KEYS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Mood */}
          <div>
            <label className="text-sm font-semibold text-white mb-2 block">Mood</label>
            <div className="flex flex-wrap gap-2">
              {MOODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMood(mood === m ? '' : m)}
                  className={`px-4 py-2 rounded-full text-xs font-semibold border transition ${
                    mood === m
                      ? 'text-[#e11d48] bg-[#e11d4815] border-[#e11d4830]'
                      : 'text-gray-400 bg-white/[0.02] border-[#1e1e2e] hover:text-white'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="text-sm font-semibold text-white mb-2 block">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Decris ton beat..."
              rows={3}
              className="w-full bg-[#13131a] border border-[#1e1e2e] rounded-xl px-4 py-3 text-white placeholder-gray-600 text-sm outline-none focus:border-[#e11d4840] transition resize-none"
            />
          </div>

          {/* Tags */}
          <div>
            <label className="text-sm font-semibold text-white mb-2 block">Tags</label>
            <input
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="dark, trap, 808, hard (separes par des virgules)"
              className="w-full bg-[#13131a] border border-[#1e1e2e] rounded-xl px-4 py-3 text-white placeholder-gray-600 text-sm outline-none focus:border-[#e11d4840] transition"
            />
          </div>

          {/* Authenticité et usage de l'IA */}
          <section className="space-y-4 rounded-2xl border border-[#e11d48]/30 bg-[#e11d48]/5 p-5">
            <div>
              <h2 className="text-base font-bold text-white">Authenticité de la création</h2>
              <p className="mt-1 text-xs leading-relaxed text-gray-400">
                Ces informations sont examinées par 318 LEGAACY. Un contrôle peut demander le
                projet DAW, des exports intermédiaires ou des captures datées.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-semibold text-white">
                  Logiciel ou matériel de création <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  value={creationSoftware}
                  onChange={(event) => setCreationSoftware(event.target.value)}
                  placeholder="Ex. FL Studio 24, Ableton Live, MPC Live"
                  className="w-full rounded-xl border border-[#2d2d40] bg-[#13131a] px-4 py-3 text-sm text-white outline-none focus:border-[#e11d48]"
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-white">
                  Usage de l&apos;IA <span className="text-red-400">*</span>
                </label>
                <select
                  value={aiUsage}
                  onChange={(event) =>
                    setAiUsage(event.target.value as 'NONE' | 'ASSISTIVE_ONLY' | 'GENERATIVE')
                  }
                  className="w-full rounded-xl border border-[#2d2d40] bg-[#13131a] px-4 py-3 text-sm text-white outline-none focus:border-[#e11d48]"
                >
                  <option value="NONE">Aucune IA utilisée</option>
                  <option value="ASSISTIVE_ONLY">IA d&apos;assistance uniquement</option>
                  <option value="GENERATIVE">IA générative utilisée pour composer</option>
                </select>
              </div>
            </div>

            {aiUsage === 'ASSISTIVE_ONLY' && (
              <div>
                <label className="mb-2 block text-sm font-semibold text-white">
                  Outil utilisé et rôle exact <span className="text-red-400">*</span>
                </label>
                <textarea
                  value={aiUsageDetails}
                  onChange={(event) => setAiUsageDetails(event.target.value)}
                  rows={2}
                  placeholder="Ex. séparation de stems, nettoyage de bruit ou mastering — aucune composition générée"
                  className="w-full resize-none rounded-xl border border-[#2d2d40] bg-[#13131a] px-4 py-3 text-sm text-white outline-none focus:border-[#e11d48]"
                />
              </div>
            )}

            {aiUsage === 'GENERATIVE' && (
              <div className="rounded-xl border border-red-500/35 bg-red-500/10 p-3 text-sm text-red-300">
                Les beats composés intégralement ou de manière substantielle par une IA générative
                ne peuvent pas être envoyés sur 318 LEGAACY.
              </div>
            )}

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/10 bg-black/20 p-4">
              <input
                type="checkbox"
                checked={aiDeclarationAccepted}
                onChange={(event) => setAiDeclarationAccepted(event.target.checked)}
                className="mt-1 h-4 w-4 accent-[#e11d48]"
              />
              <span className="text-sm leading-relaxed text-gray-200">
                Je certifie avoir personnellement composé cette instrumentale. Elle n&apos;a pas été
                générée intégralement ou dans une partie substantielle par une IA générative. Je
                peux fournir mon projet DAW et des preuves de création sur demande.
              </span>
            </label>
          </section>

          {/* Error */}
          {error && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 text-red-400 text-sm">
              {error}
            </div>
          )}

          <div className="flex items-start gap-3 rounded-xl border border-amber-500/25 bg-amber-500/10 p-4">
            <Info size={18} className="mt-0.5 shrink-0 text-amber-400" />
            <p className="text-sm leading-relaxed text-amber-100">
              {enableAuction
                ? 'Après validation par 318 LEGAACY, ton beat sera publié et son enchère exclusive démarrera à la date prévue.'
                : 'Après validation par 318 LEGAACY, ton beat sera disponible en leasing aux prix indiqués, sans enchère et sans exclusivité.'}
            </p>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={
              uploading ||
              (!audioFile && !wavFile) ||
              !title ||
              !genre ||
              !bpm ||
              (enableAuction && (!startPrice || stemFiles.length === 0)) ||
              (saleMode === 'LEASING' &&
                !((audioFile && Number(priceMp3) > 0) || (wavFile && Number(priceWav) > 0))) ||
              !creationSoftware.trim() ||
              aiUsage === 'GENERATIVE' ||
              (aiUsage === 'ASSISTIVE_ONLY' && !aiUsageDetails.trim()) ||
              !aiDeclarationAccepted
            }
            className="w-full py-4 rounded-xl font-bold text-black text-base flex items-center justify-center gap-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed hover:scale-[1.02]"
            style={{ background: 'linear-gradient(135deg, #e11d48 0%, #ff0033 100%)' }}
          >
            {uploading ? (
              <>
                <Loader2 size={20} className="animate-spin" />{' '}
                {uploadProgress || 'Upload en cours...'}
              </>
            ) : (
              <>
                {enableAuction ? <Gavel size={20} /> : <Upload size={20} />}
                Envoyer le beat pour validation
              </>
            )}
          </button>
        </form>
      </main>
    </div>
  )
}
