'use client'

// ─── 318 LEGAACY Marketplace - Follow Button Component ───
// Reusable follow/unfollow button with real-time count

import { useState, useEffect, useCallback } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { loginPath } from '@/lib/login-path'
import { useTranslation } from '@/i18n/LanguageContext'

interface FollowButtonProps {
  producerId: string
  /** Prévient la page du nouveau nombre d'abonnés. */
  onCount?: (count: number) => void
}

export default function FollowButton({ producerId, onCount }: FollowButtonProps) {
  const fr = useTranslation().locale === 'fr'
  const { data: session } = useSession()
  const router = useRouter()
  const [isFollowing, setIsFollowing] = useState(false)
  const [loading, setLoading] = useState(false)

  // Fetch real status on mount
  useEffect(() => {
    async function fetchStatus() {
      try {
        const res = await fetch(`/api/follows?producerId=${producerId}`)
        if (res.ok) {
          const data = await res.json()
          setIsFollowing(data.isFollowing)
        }
      } catch {
        // Keep initial values
      }
    }
    fetchStatus()
  }, [producerId])

  const handleClick = useCallback(
    async (e: React.MouseEvent) => {
      e.preventDefault()
      e.stopPropagation()

      if (!session?.user) {
        router.push(loginPath())
        return
      }

      // Don't follow yourself
      if (session.user.id === producerId) return

      setLoading(true)

      // Optimistic update
      const wasFollowing = isFollowing
      setIsFollowing(!wasFollowing)

      try {
        const res = await fetch('/api/follows', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ producerId }),
        })

        if (res.ok) {
          const data = await res.json()
          setIsFollowing(data.followed)
          onCount?.(data.count)
        } else {
          // Revert
          setIsFollowing(wasFollowing)
        }
      } catch {
        // Revert
        setIsFollowing(wasFollowing)
      } finally {
        setLoading(false)
      }
    },
    [session, producerId, isFollowing, router, onCount]
  )

  // Don't show follow button for your own profile
  if (session?.user?.id === producerId) return null

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={loading}
      className={`btn${isFollowing ? '' : ' f'}`}
      aria-pressed={isFollowing}
    >
      {isFollowing ? (fr ? 'Suivi' : 'Following') : fr ? 'Suivre' : 'Follow'}
    </button>
  )
}
