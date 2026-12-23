'use client'

import dynamic from 'next/dynamic'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

const BPMChatbot = dynamic(() => import('@/components/ui/BPMChatbot'), {
  ssr: false,
})

export default function LazyBPMChatbot() {
  const pathname = usePathname()
  const [ready, setReady] = useState(false)
  const [asked, setAsked] = useState(false)

  useEffect(() => {
    const open = () => setAsked(true)
    window.addEventListener('open-bpm', open)
    return () => window.removeEventListener('open-bpm', open)
  }, [])

  useEffect(() => {
    const delay = window.matchMedia('(max-width: 767px)').matches ? 3500 : 1500
    let timer: ReturnType<typeof setTimeout> | undefined
    let idleId: number | undefined

    const showChatbot = () => setReady(true)

    if ('requestIdleCallback' in window) {
      idleId = window.requestIdleCallback(showChatbot, { timeout: delay })
    } else {
      timer = setTimeout(showChatbot, delay)
    }

    return () => {
      if (idleId !== undefined && 'cancelIdleCallback' in window) {
        window.cancelIdleCallback(idleId)
      }
      if (timer) clearTimeout(timer)
    }
  }, [])

  // Pas de chatbot sur l'écran affiché pendant les lives TikTok.
  if (pathname?.startsWith('/live/')) return null
  // Sur l'accueil, les enchères et les fiches, la bulle couvrirait les boutons : l'assistant s'ouvre depuis « Poser une question ».
  if (asked) return <BPMChatbot initialOpen />
  if (
    /^\/($|marketplace$|nouveautes$|checkout\/|login$|register$|verify-email$|forgot-password$|reset-password$|onboarding$|producers$|producer\/|auction\/|beat\/)/.test(
      pathname ?? ''
    )
  )
    return null
  return ready ? <BPMChatbot /> : null
}
