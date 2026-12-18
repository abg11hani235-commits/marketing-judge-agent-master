import { computeOrder, type OrderEconomics, type OrderInput } from './economics'
import { DISCOVERY_POOL } from './presets'
import { runPricingEngine } from './pricing-engine'
import type { AnalysisEvent, Competitor, Language, ProductInput } from './types'

/**
 * Set NEXT_PUBLIC_MARGINJUDGE_API_URL (e.g. http://localhost:8000) to route calls to the
 * FastAPI backend. When unset, a local deterministic engine mirrors the backend contract.
 */
const API_BASE = process.env.NEXT_PUBLIC_MARGINJUDGE_API_URL?.replace(/\/$/, '')

export const isBackendConnected = Boolean(API_BASE)

function toPayload(input: ProductInput, language: Language) {
  return {
    language,
    product: {
      name: input.name,
      category: input.category,
      purchase_frequency: input.purchaseFrequency,
      value_driver: input.valueDriver,
      uses_per_unit: input.usesPerUnit,
    },
    unit_economics: {
      landed_cogs: input.landedCogs,
      shipping_per_order: input.shippingPerOrder,
      wholesale_buffer_pct: input.wholesaleBufferPct,
      promo_buffer_pct: input.promoBufferPct,
      return_rate_pct: input.returnRateUnknown ? null : input.returnRatePct,
      cac: input.cacUnknown ? null : input.cac,
    },
    competitors: input.competitors.map(({ name, price }) => ({ name, price })),
  }
}

async function postJson<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  })
  if (!res.ok) throw new Error(`${path} failed with ${res.status}`)
  return res.json() as Promise<T>
}

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms)
    signal?.addEventListener('abort', () => {
      clearTimeout(t)
      reject(new DOMException('Aborted', 'AbortError'))
    })
  })

async function mockAnalysisStream(
  input: ProductInput,
  language: Language,
  onEvent: (e: AnalysisEvent) => void,
  signal?: AbortSignal,
) {
  const { result, traces } = runPricingEngine(input, language)
  for (const trace of traces) {
    onEvent({ type: 'stage', stage: trace.stage, status: 'running' })
    for (const line of trace.lines) {
      await wait(380 + Math.random() * 320, signal)
      onEvent({ type: 'stage', stage: trace.stage, status: 'running', trace: line })
    }
    await wait(220, signal)
    onEvent({ type: 'stage', stage: trace.stage, status: trace.status })
  }
  onEvent({ type: 'result', result })
}

/** POST /api/analyze/stream — Server-Sent Events, one JSON AnalysisEvent per `data:` line. */
export async function streamAnalysis(
  input: ProductInput,
  language: Language,
  onEvent: (e: AnalysisEvent) => void,
  signal?: AbortSignal,
) {
  if (!API_BASE) return mockAnalysisStream(input, language, onEvent, signal)

  const res = await fetch(`${API_BASE}/api/analyze/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream', 'Accept-Language': language },
    body: JSON.stringify(toPayload(input, language)),
    signal,
  })
  if (!res.ok || !res.body) throw new Error(`Analysis stream failed with ${res.status}`)

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const events = buffer.split('\n\n')
    buffer = events.pop() ?? ''
    for (const raw of events) {
      const data = raw
        .split('\n')
        .filter((l) => l.startsWith('data:'))
        .map((l) => l.slice(5).trim())
        .join('')
      if (data) onEvent(JSON.parse(data) as AnalysisEvent)
    }
  }
}

/** POST /api/simulate — deterministic what-if math (mirrored locally for instant sliders). */
export async function simulate(params: OrderInput): Promise<OrderEconomics> {
  if (!API_BASE) return computeOrder(params)
  return postJson<OrderEconomics>('/api/simulate', params)
}

/** POST /api/discover-competitors — AI competitor discovery for a product profile. */
export async function discoverCompetitors(
  input: ProductInput,
  language: Language = 'en',
  signal?: AbortSignal,
): Promise<Competitor[]> {
  if (API_BASE) {
    const data = await postJson<{ competitors: { name: string; price: number }[] }>(
      '/api/discover-competitors',
      { language, name: input.name, category: input.category, value_driver: input.valueDriver },
      signal,
    )
    return data.competitors.map((c, i) => ({ id: `d${Date.now()}-${i}`, ...c }))
  }
  await wait(1600, signal)
  const pool = DISCOVERY_POOL[input.category] ?? DISCOVERY_POOL.default
  return pool.slice(0, 5).map((c, i) => ({ id: `d${Date.now()}-${i}`, ...c }))
}
