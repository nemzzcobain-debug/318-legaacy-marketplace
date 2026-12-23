'use client'

import { useState, useEffect, Suspense } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter, useSearchParams } from 'next/navigation'
import { loginPath } from '@/lib/login-path'
import Header from '@/components/layout/Header'
import ConversationList from '@/components/chat/ConversationList'
import ChatWindow from '@/components/chat/ChatWindow'
import { MessageCircle, Loader2, Wifi } from 'lucide-react'
import { usePresence } from '@/hooks/usePresence'

interface ConversationItem {
  id: string
  otherUser: {
    id: string
    name: string
    displayName: string | null
    avatar: string | null
    role: string
  }
  lastMessage: any
  lastMessageAt: string | null
  unreadCount: number
}

export default function MessagesPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-paper flex items-center justify-center">
          <Loader2 size={32} className="animate-spin text-gray-400" />
        </div>
      }
    >
      <MessagesPageContent />
    </Suspense>
  )
}

function MessagesPageContent() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const searchParams = useSearchParams()
  const [activeConversation, setActiveConversation] = useState<ConversationItem | null>(null)
  const [loading, setLoading] = useState(true)

  const userId = session?.user?.id || ''

  // Présence en ligne — track qui est connecté
  const { isOnline } = usePresence(userId)

  // Handle ?conv= query param (deep link from notification or producer profile)
  useEffect(() => {
    const convId = searchParams.get('conv')
    const recipientId = searchParams.get('to')

    if (convId && !activeConversation) {
      // Load specific conversation
      fetch(`/api/conversations`)
        .then((r) => r.json())
        .then((data) => {
          const found = data.conversations?.find((c: any) => c.id === convId)
          if (found) setActiveConversation(found)
          setLoading(false)
        })
        .catch(() => setLoading(false))
    } else if (recipientId && !activeConversation) {
      // Start new conversation with a user
      fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipientId }),
      })
        .then((r) => r.json())
        .then((data) => {
          if (data.conversationId) {
            setActiveConversation({
              id: data.conversationId,
              otherUser: data.otherUser,
              lastMessage: null,
              lastMessageAt: null,
              unreadCount: 0,
            })
          }
          setLoading(false)
        })
        .catch(() => setLoading(false))
    } else {
      setLoading(false)
    }
  }, [searchParams])

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push(loginPath())
    }
  }, [status, router])

  if (status === 'loading' || (loading && searchParams.get('conv'))) {
    return (
      <div className="min-h-screen bg-paper flex items-center justify-center">
        <Loader2 size={40} className="animate-spin text-gray-400" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-paper flex flex-col">
      <Header />

      <div
        className="flex-1 flex max-w-7xl mx-auto w-full"
        style={{ height: 'calc(100vh - 64px)' }}
      >
        {/* Sidebar — Conversation List */}
        <div
          className={`w-full md:w-[340px] border-r border-line bg-panel flex-shrink-0 ${
            activeConversation ? 'hidden md:flex md:flex-col' : 'flex flex-col'
          }`}
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-line">
            <div className="flex items-center justify-between">
              <h1 className="h2 flex items-center gap-2">
                <MessageCircle size={20} className="text-gray-400" />
                Messages
              </h1>
              <div className="flex items-center gap-1.5 text-xs text-green-400">
                <Wifi size={12} />
                <span>Live</span>
              </div>
            </div>
          </div>

          <ConversationList
            activeConversationId={activeConversation?.id || null}
            onSelectConversation={(conv) => setActiveConversation(conv)}
            isOnline={isOnline}
          />
        </div>

        {/* Main — Chat Window */}
        <div
          className={`flex-1 flex flex-col bg-paper ${
            activeConversation ? 'flex' : 'hidden md:flex'
          }`}
        >
          {activeConversation ? (
            <ChatWindow
              conversationId={activeConversation.id}
              otherUser={activeConversation.otherUser}
              onBack={() => setActiveConversation(null)}
              isOtherOnline={isOnline(activeConversation.otherUser.id)}
            />
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center px-4">
              <div className="w-20 h-20 rounded-2xl bg-ink/10 flex items-center justify-center mb-5">
                <MessageCircle size={36} className="text-gray-400" />
              </div>
              <h2 className="h2 mb-2">Tes messages</h2>
              <p className="text-sm text-gray-500 max-w-sm">
                Sélectionne une conversation ou contacte un producteur depuis son profil pour
                demarrer une discussion.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
