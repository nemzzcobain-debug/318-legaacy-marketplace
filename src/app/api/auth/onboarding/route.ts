import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth/next'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { sendAdminNewApplicationEmail } from '@/lib/emails/resend'

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })
    }

    const currentUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { role: true },
    })

    if (!currentUser) {
      return NextResponse.json({ error: 'Compte introuvable' }, { status: 404 })
    }

    // Un administrateur arrivé ici via un callback OAuth contourne l'onboarding.
    // On renvoie un succès sans toucher à son rôle afin d'éviter tout blocage.
    if (currentUser.role === 'ADMIN') {
      return NextResponse.json({
        success: true,
        redirectTo: '/admin',
        user: {
          id: session.user.id,
          name: session.user.name,
          role: 'ADMIN',
        },
      })
    }

    // Un beatmaker déjà inscrit garde son statut (validé, suspendu…).
    if (currentUser.role === 'PRODUCER') {
      return NextResponse.json({
        success: true,
        redirectTo: '/dashboard',
        user: { id: session.user.id, name: session.user.name, role: 'PRODUCER' },
      })
    }

    const { role, name } = await req.json()

    if (!role || !['ARTIST', 'PRODUCER'].includes(role)) {
      return NextResponse.json({ error: 'Rôle invalide' }, { status: 400 })
    }

    const updateData: Record<string, unknown> = { role }

    // If producer, set pending status
    if (role === 'PRODUCER') {
      updateData.producerStatus = 'PENDING'
    }

    // Update name if provided (for Apple Sign In which may hide email/name)
    if (name && name.trim().length >= 2) {
      updateData.name = name.trim()
    }

    const user = await prisma.user.update({
      where: { id: session.user.id },
      data: updateData,
    })

    // If producer, notify admins
    if (role === 'PRODUCER') {
      const admins = await prisma.user.findMany({
        where: { role: 'ADMIN' },
        select: { id: true, email: true },
      })

      if (admins.length > 0) {
        await prisma.notification.createMany({
          data: admins.map((admin) => ({
            type: 'SYSTEM',
            title: 'Nouveau producteur',
            message: `${user.name ?? user.email} souhaite devenir beatmaker (via connexion sociale).`,
            link: `/producer/${session.user.id}`,
            userId: admin.id,
          })),
        })

        for (const a of admins) {
          if (a.email) {
            sendAdminNewApplicationEmail({
              adminEmail: a.email,
              applicantName: user.name || 'Inconnu',
              applicantEmail: user.email || '',
              applicantId: session.user.id,
              bio: 'Inscription via connexion sociale — bio pas encore renseignée.',
              portfolio: undefined,
            }).catch((err) => console.error('Email admin notification échoué:', err))
          }
        }
      }
    }

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        role: user.role,
        producerStatus: user.producerStatus,
      },
    })
  } catch (error) {
    console.error('Onboarding error:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
