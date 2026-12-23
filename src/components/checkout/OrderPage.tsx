'use client'

import Link from 'next/link'
import Header from '@/components/layout/Header'
import BeatSleeve from '@/components/ui/BeatSleeve'
import { LICENSE_DETAILS, normalizePublicLicenseType } from '@/lib/licenses'
import { PUBLIC_LICENSE_RIGHTS } from '@/lib/public-license-summary'

export interface Order {
  beatId: string
  title: string
  producer?: string
  cover?: string | null
  bpm?: number | null
  license: string
  files?: string[]
  amount: number
  deadline?: string | null
}

interface OrderPageProps {
  title: string
  order: Order | null
  fr: boolean
  children: React.ReactNode
}

/** Même page pour une enchère gagnée et un achat direct : la commande, puis le paiement. */
export default function OrderPage({ title, order, fr, children }: OrderPageProps) {
  const l = (french: string, english: string) => (fr ? french : english)
  const money = (amount: number) =>
    new Intl.NumberFormat(fr ? 'fr-FR' : 'en-IE', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    }).format(amount)
  const license = normalizePublicLicenseType(order?.license)

  return (
    <div className="s3 page">
      <Header />
      <main id="main-content" className="w page-end">
        <h1 className="ttl">{title}</h1>
        <div className="buy">
          <section>{children}</section>
          {order && (
            <aside>
              <div className="ord">
                <BeatSleeve
                  id={order.beatId}
                  title={order.title}
                  bpm={order.bpm}
                  image={order.cover}
                  sizes="120px"
                />
                <div>
                  <h2>{order.title}</h2>
                  {order.producer && <p className="dim">{order.producer}</p>}
                </div>
              </div>
              <dl className="facts">
                <div>
                  <dt>{l('Licence', 'Licence')}</dt>
                  <dd>
                    {LICENSE_DETAILS[license].label}. {PUBLIC_LICENSE_RIGHTS[license]}.
                  </dd>
                </div>
                {order.files && order.files.length > 0 && (
                  <div>
                    <dt>{l('Fichiers', 'Files')}</dt>
                    <dd>{order.files.join(', ')}</dd>
                  </div>
                )}
                {order.deadline && (
                  <div>
                    <dt>{l('À payer avant', 'Pay before')}</dt>
                    <dd>
                      {new Date(order.deadline).toLocaleString(fr ? 'fr-FR' : 'en-GB', {
                        dateStyle: 'long',
                        timeStyle: 'short',
                        timeZone: 'Europe/Paris',
                      })}
                    </dd>
                  </div>
                )}
                <div>
                  <dt>{l('Édition', 'Publishing')}</dt>
                  <dd>
                    {l(
                      '318 LEGAACY perçoit 5 % de la seule part des revenus nets d’édition revenant au producteur/compositeur. Les parts de l’artiste et des autres auteurs ne sont pas touchées.',
                      '318 LEGAACY receives 5% of the producer/composer’s share of net publishing income only. The shares of the artist and other writers are not affected.'
                    )}
                  </dd>
                </div>
              </dl>
              <p className="tot">
                <span>Total</span>
                <b className="d num">{money(order.amount)}</b>
              </p>
            </aside>
          )}
        </div>
      </main>
    </div>
  )
}
