import { Metadata } from 'next'
import Link from 'next/link'
import Header from '@/components/layout/Header'

export const metadata: Metadata = {
  title: 'Conditions Générales de Vente — 318 LEGAACY Marketplace',
  description:
    'CGV de la plateforme 318 LEGAACY Marketplace. Conditions applicables aux enchères et transactions de beats.',
}

export default function CGVPage() {
  return (
    <div className="min-h-screen bg-paper">
      <Header />

      <main className="max-w-3xl mx-auto px-4 py-20">
        <h1 className="h1 mb-2">Conditions Générales de Vente</h1>
        <p className="text-sm text-gray-500 mb-12">Dernière mise à jour : 13 août 2026</p>

        {/* Article 1 */}
        <section className="mb-10">
          <h2 className="h2 mb-4 pb-2 border-b border-line">Article 1 — Objet</h2>
          <div className="space-y-2 text-sm text-gray-400 leading-relaxed">
            <p>
              Les présentes Conditions Générales de Vente (CGV) régissent l&apos;utilisation de la
              plateforme <strong className="text-white">318 LEGAACY Marketplace</strong>{' '}
              (www.318marketplace.com) et les transactions effectuées entre acheteurs et producteurs
              de beats via le système d&apos;enchères.
            </p>
            <p>
              Toute utilisation du Site implique l&apos;acceptation pleine et entière des présentes
              CGV.
            </p>
          </div>
        </section>

        {/* Article 2 */}
        <section className="mb-10">
          <h2 className="h2 mb-4 pb-2 border-b border-line">
            Article 2 — Inscription et compte utilisateur
          </h2>
          <div className="space-y-2 text-sm text-gray-400 leading-relaxed">
            <p>
              L&apos;inscription est gratuite et ouverte à toute personne majeure (18 ans minimum).
              L&apos;utilisateur s&apos;engage à fournir des informations exactes et à jour.
            </p>
            <p>
              Chaque utilisateur est responsable de la confidentialité de ses identifiants. Toute
              activité réalisée depuis son compte est présumée être de son fait.
            </p>
            <p>
              318 LEGAACY Studio se réserve le droit de suspendre ou supprimer tout compte en cas de
              violation des présentes CGV.
            </p>
          </div>
        </section>

        {/* Article 3 */}
        <section className="mb-10">
          <h2 className="h2 mb-4 pb-2 border-b border-line">
            Article 3 — Fonctionnement des enchères
          </h2>
          <div className="space-y-2 text-sm text-gray-400 leading-relaxed">
            <p>
              Les producteurs mettent en vente des beats (instrumentales musicales) sous forme
              d&apos;enchères à durée limitée. Les acheteurs peuvent placer des enchères sur les
              beats de leur choix.
            </p>
            <div className="bg-panel border border-line rounded-xl p-5 mt-3 space-y-2">
              <p>
                <strong className="text-white">Règles des enchères :</strong>
              </p>
              <p>
                — Chaque enchère doit être supérieure à la précédente selon le pas minimum défini
              </p>
              <p>
                — Une enchère placée est{' '}
                <strong className="text-red-400">fermée et définitive</strong> : elle ne peut être
                annulée
              </p>
              <p>— À la fin du temps imparti, le dernier enchérisseur remporte le beat</p>
              <p>— Le gagnant dispose d&apos;un délai pour finaliser le paiement</p>
              <p>
                — Le producteur choisit le type de licence attribuee (basique, premium, exclusive)
              </p>
            </div>
          </div>
        </section>

        {/* Article 4 */}
        <section className="mb-10">
          <h2 className="h2 mb-4 pb-2 border-b border-line">Article 4 — Prix et paiement</h2>
          <div className="space-y-2 text-sm text-gray-400 leading-relaxed">
            <p>Les prix sont affichés en euros (EUR) toutes taxes comprises.</p>
            <p>
              Les paiements sont traités de manière sécurisée par{' '}
              <strong className="text-white">Stripe</strong>. Les moyens de paiement acceptés
              incluent les cartes bancaires (Visa, Mastercard, etc.).
            </p>
            <div className="bg-panel border border-line rounded-xl p-5 mt-3 space-y-2">
              <p>
                <strong className="text-white">Répartition du prix de vente :</strong>
              </p>
              <p>
                — <strong className="text-green-400">85%</strong> reverses au producteur (vendeur)
              </p>
              <p>
                — <strong className="text-red-400">15%</strong> de commission pour la plateforme 318
                LEGAACY
              </p>
            </div>
            <p className="mt-3">
              Le versement au producteur est effectué via Stripe Connect dans un délai standard de 7
              jours ouvrables après la transaction.
            </p>
          </div>
        </section>

        {/* Article 5 */}
        <section className="mb-10">
          <h2 className="h2 mb-4 pb-2 border-b border-line">
            Article 5 — Licences et droits d&apos;utilisation
          </h2>
          <div className="space-y-2 text-sm text-gray-400 leading-relaxed">
            <p>
              L&apos;achat d&apos;un beat via une enchère confère à l&apos;acheteur une{' '}
              <strong className="text-white">licence d&apos;utilisation</strong> dont les termes
              sont définis par le producteur (type de licence choisi lors de la mise en vente).
            </p>
            <p>
              Après confirmation du paiement, un contrat de licence individuel est généré au format
              PDF. Il reprend les parties, le beat, le prix, la transaction, les fichiers remis, les
              droits concédés et leurs limites. Ce document est joint à l&apos;email de confirmation
              et reste disponible dans l&apos;espace « Mes Achats ».
            </p>
            <p>
              Sauf licence exclusive mentionnant expressément le transfert de propriété, le
              producteur reste titulaire des droits d&apos;auteur sur ses compositions.
            </p>
            <div className="bg-panel border border-line rounded-xl p-5 mt-3 space-y-2">
              <p>
                <strong className="text-white">
                  Participation sur les éditions à compter du 3 août 2026 :
                </strong>
              </p>
              <p>
                318 LEGAACY perçoit{' '}
                <strong className="text-red-400">
                  5 % des revenus nets d&apos;édition revenant au producteur/compositeur du beat
                </strong>{' '}
                au titre de l&apos;œuvre musicale qui l&apos;incorpore.
              </p>
              <p>
                Pour 100 EUR de revenus nets d&apos;édition revenant au producteur/compositeur, 5
                EUR sont dus à 318 LEGAACY et il conserve 95 EUR. Les parts de l&apos;artiste et des
                autres auteurs ou compositeurs ne sont pas affectées.
              </p>
              <p>
                Cette participation ne transfère aucun droit d&apos;auteur à 318 LEGAACY et ne
                concerne ni les revenus du master, ni les droits voisins, ni le prix payé pour la
                licence.
              </p>
              <p>
                Le producteur/compositeur, ou l&apos;entité qui collecte sa part pour son compte,
                fournit une reddition de comptes annuelle et règle la somme due dans les trente
                jours suivant la demande de paiement correspondante.
              </p>
            </div>
            <p>L&apos;acheteur s&apos;engage a respecter les conditions de la licence acquise.</p>
          </div>
        </section>

        {/* Article 6 */}
        <section className="mb-10">
          <h2 className="h2 mb-4 pb-2 border-b border-line">Article 6 — Droit de rétractation</h2>
          <div className="space-y-2 text-sm text-gray-400 leading-relaxed">
            <p>
              Conformément à l&apos;article L.221-28 du Code de la consommation, le droit de
              rétractation <strong className="text-white">ne s&apos;applique pas</strong> aux
              contenus numériques fournis sur un support immatériel dont l&apos;exécution a commencé
              avec l&apos;accord du consommateur.
            </p>
            <p>
              En validant son achat et en accédant au téléchargement du beat, l&apos;acheteur
              renonce expressément à son droit de rétractation.
            </p>
          </div>
        </section>

        {/* Article 7 */}
        <section className="mb-10">
          <h2 className="h2 mb-4 pb-2 border-b border-line">
            Article 7 — Obligations des producteurs
          </h2>
          <div className="space-y-2 text-sm text-gray-400 leading-relaxed">
            <p>En publiant un beat sur la plateforme, le producteur garantit :</p>
            <div className="bg-panel border border-line rounded-xl p-5 mt-3 space-y-2">
              <p>— Être l&apos;auteur original du beat ou détenir tous les droits nécessaires</p>
              <p>— Que le beat ne contient aucun sample non autorisé</p>
              <p>— Que le contenu ne viole aucun droit de tiers</p>
              <p>— Disposer de la capacite juridique pour vendre des licences</p>
              <p>— Avoir personnellement composé l&apos;instrumentale soumise</p>
              <p>
                — Ne pas soumettre une instrumentale générée intégralement ou dans une partie
                substantielle par une IA générative
              </p>
              <p>
                — Déclarer sincèrement tout outil d&apos;IA utilisé à des fins d&apos;assistance,
                sans génération de la composition
              </p>
              <p>
                — Pouvoir fournir sur demande le projet DAW, des exports intermédiaires, des
                captures datées ou tout autre élément raisonnable de création
              </p>
            </div>
            <p className="mt-3">
              318 LEGAACY peut limiter le nombre de soumissions en attente, réaliser un audit
              technique ou documentaire, demander des preuves de création et masquer temporairement
              un beat pendant son examen.
            </p>
            <p>
              Un score automatisé constitue uniquement un indicateur de priorité pour le contrôle
              humain. Aucune suppression n&apos;est décidée sur ce seul score. Une fausse
              déclaration ou un refus de fournir les éléments raisonnablement demandés peut
              entraîner le refus du beat ou la suspension du compte.
            </p>
            <p>
              En cas de litige relatif à la propriété intellectuelle, le producteur assume
              l&apos;entière responsabilité.
            </p>
          </div>
        </section>

        {/* Article 8 */}
        <section className="mb-10">
          <h2 className="h2 mb-4 pb-2 border-b border-line">
            Article 8 — Responsabilite de la plateforme
          </h2>
          <div className="space-y-2 text-sm text-gray-400 leading-relaxed">
            <p>
              318 LEGAACY Marketplace agit en tant qu&apos;intermédiaire technique entre acheteurs
              et producteurs. La plateforme ne saurait être tenue responsable :
            </p>
            <p>— Du contenu publié par les producteurs</p>
            <p>— De la qualité ou de l&apos;originalité des beats mis en vente</p>
            <p>— Des litiges entre acheteurs et producteurs relatifs aux licences</p>
            <p>— Des interruptions temporaires du service</p>
          </div>
        </section>

        {/* Article 9 */}
        <section className="mb-10">
          <h2 className="h2 mb-4 pb-2 border-b border-line">
            Article 9 — Litiges et droit applicable
          </h2>
          <div className="space-y-2 text-sm text-gray-400 leading-relaxed">
            <p>
              Les présentes CGV sont soumises au{' '}
              <strong className="text-white">droit français</strong>.
            </p>
            <p>
              En cas de litige, les parties s&apos;engagent à rechercher une solution amiable avant
              toute action judiciaire. À défaut, les tribunaux français seront seuls compétents.
            </p>
            <p>
              Conformément à la réglementation, le consommateur peut recourir à un médiateur de la
              consommation en cas de litige non résolu.
            </p>
          </div>
        </section>

        {/* Article 10 */}
        <section className="mb-10">
          <h2 className="h2 mb-4 pb-2 border-b border-line">Article 10 — Contact</h2>
          <div className="space-y-2 text-sm text-gray-400 leading-relaxed">
            <p>Pour toute question relative aux presentes CGV, vous pouvez nous contacter a :</p>
            <p>
              <a href="mailto:contact@318marketplace.com" className="text-red-400 hover:text-ink">
                contact@318marketplace.com
              </a>
            </p>
          </div>
        </section>

        {/* Liens */}
        <section className="mb-10">
          <div className="flex flex-wrap gap-3 pt-6 border-t border-line">
            <Link
              href="/mentions-legales"
              className="text-sm text-gray-400 hover:text-ink border border-line px-4 py-2 rounded-lg hover:border-ink/30 transition-all"
            >
              Mentions Légales
            </Link>
            <Link
              href="/confidentialite"
              className="text-sm text-gray-400 hover:text-ink border border-line px-4 py-2 rounded-lg hover:border-ink/30 transition-all"
            >
              Politique de Confidentialité
            </Link>
          </div>
        </section>
      </main>
    </div>
  )
}
