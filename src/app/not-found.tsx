import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-paper px-4">
      <div className="max-w-md w-full text-center">
        {/* 404 Header */}
        <div className="mb-8">
          <h1 className="h1 mb-4">404</h1>
          <p className="text-xl font-semibold text-white mb-2">Page non trouvée</p>
          <p className="text-gray-400 text-sm">
            La page que vous recherchez n'existe pas ou a été supprimée.
          </p>
        </div>

        {/* Decorative Element */}
        <div className="mb-8 flex justify-center">
          <div className="w-24 h-px bg-ink"></div>
        </div>

        {/* Description */}
        <p className="text-gray-500 text-sm mb-8">
          Retournez à l'accueil pour explorer la plateforme des enchères de beats.
        </p>

        {/* Action Button */}
        <Link
          href="/"
          className="inline-block px-8 py-3 font-semibold rounded-lg transition duration-300 transform bg-ink text-paper"
        >
          Retour à l'accueil
        </Link>

        {/* Additional Links */}
        <div className="mt-8 flex justify-center gap-6 text-sm">
          <Link href="/marketplace" className="text-gray-400 hover:text-rose-500 transition">
            Marketplace
          </Link>
          <div className="text-gray-600">•</div>
          <Link href="/producers" className="text-gray-400 hover:text-rose-500 transition">
            Producteurs
          </Link>
        </div>
      </div>
    </div>
  )
}
