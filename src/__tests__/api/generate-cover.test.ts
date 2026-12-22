import { beforeEach, describe, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({ session: vi.fn(), generate: vi.fn(), upload: vi.fn() }))
vi.mock('next-auth', () => ({ getServerSession: m.session }))
vi.mock('@/lib/auth', () => ({ authOptions: {} }))
vi.mock('openai', () => ({
  default: class {
    images = { generate: m.generate }
  },
}))
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    storage: {
      from: () => ({
        upload: m.upload,
        getPublicUrl: (n: string) => ({ data: { publicUrl: `https://cdn.test/${n}` } }),
      }),
    },
  }),
}))
import { POST } from '@/app/api/ai/generate-cover/route'

const call = (body: unknown) =>
  POST(new Request('http://t/api', { method: 'POST', body: JSON.stringify(body) }))
const ok = { prompt: 'une cabine vide', style: 'flash' }

describe('générateur de pochettes', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    process.env.OPENAI_API_KEY = 'test'
    m.generate.mockResolvedValue({ data: [{ b64_json: Buffer.from('img').toString('base64') }] })
    m.upload.mockResolvedValue({ error: null })
  })

  it('refuse un visiteur', async () => {
    m.session.mockResolvedValue(null)
    expect((await call(ok)).status).toBe(401)
  })

  it('n’utilise plus DALL·E et enregistre l’image dans le stockage', async () => {
    m.session.mockResolvedValue({ user: { id: 'a' } })
    const res = await call(ok)
    const data = await res.json()
    expect(res.status).toBe(200)
    expect(m.generate.mock.calls[0][0].model).toBe('gpt-image-2.6-sunburst')
    expect(m.generate.mock.calls[0][0].prompt).toContain('direct flash')
    expect(m.upload.mock.calls[0][1].toString()).toBe('img')
    expect(data.imageUrl).toMatch(/^https:\/\/cdn\.test\/a\/\d+-cover-ai\.webp$/)
  })

  it('limite à 5 par jour, sans compter les échecs', async () => {
    m.session.mockResolvedValue({ user: { id: 'b' } })
    m.generate.mockRejectedValueOnce({ status: 403 })
    expect((await call(ok)).status).toBe(503)
    expect((await call({ prompt: 'x' })).status).toBe(400)
    for (let i = 0; i < 5; i++) expect((await call(ok)).status).toBe(200)
    expect((await call(ok)).status).toBe(429)
  })

  it('signale une erreur si l’image n’a pas pu être enregistrée', async () => {
    m.session.mockResolvedValue({ user: { id: 'c' } })
    m.upload.mockResolvedValue({ error: new Error('plein') })
    expect((await call(ok)).status).toBe(500)
  })
})
