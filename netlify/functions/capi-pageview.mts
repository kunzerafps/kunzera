import type { Config, Context } from "@netlify/functions"
import { rutaDe } from "../../src/lib/paginas"
import { sendMetaPageViewEvent } from "./lib/metaCapiPageView"
import { isRateLimited } from "./lib/rateLimit"

const KEY_RE = /^[a-zA-Z0-9-]{6,80}$/
// Antes 20. Igual que capi-funnel.mts: en redes de celular compartidas
// (CGNAT) 20/hora por IP quedaba corto y descartaba en silencio el PageView
// server-side de visitantes reales detrás de esa misma IP. Después 150, y
// 300 desde el 20/12/2026: ahora también llega la copia de cada cambio de
// página (antes, solo la de la primera carga), así que una visita manda
// varias.
const RATE_LIMIT_MAX = 300
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000

type Body = {
  eventId?: string
  fbp?: string
  fbc?: string
  externalId?: string
  // La página del PageView (la manda la web, src/lib/pageView.ts).
  path?: string
}

// Respaldo server-side del PageView del navegador (ver useServerPageView.ts
// / index.html) — mismo criterio de "nunca romperle la experiencia a nadie"
// que capture-attribution.mts: sin sesión admin, siempre 200, falla en
// silencio hacia el cliente.
export default async (req: Request, ctx: Context): Promise<Response> => {
  if (req.method !== "POST") {
    return new Response(null, { status: 200 })
  }

  if (await isRateLimited("capi-pageview-rate-limit", ctx.ip, RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS)) {
    return new Response(null, { status: 200 })
  }

  let body: Body
  try {
    body = (await req.json()) as Body
  } catch {
    return new Response(null, { status: 200 })
  }

  if (!body.eventId || !KEY_RE.test(body.eventId)) {
    return new Response(null, { status: 200 })
  }

  // Dirección del evento para Meta: la de la página, solo si es una página de
  // la web (el endpoint es público: no se le cree cualquier cosa). Si no, la
  // de siempre (kunzera.com/).
  const pagina = typeof body.path === "string" ? rutaDe(body.path.slice(0, 200)) : null

  try {
    await sendMetaPageViewEvent({
      eventId: body.eventId,
      eventSourceUrl: pagina ? `https://kunzera.com${pagina}` : undefined,
      fbp: typeof body.fbp === "string" && body.fbp ? body.fbp : undefined,
      fbc: typeof body.fbc === "string" && body.fbc ? body.fbc : undefined,
      externalId:
        typeof body.externalId === "string" && body.externalId
          ? body.externalId.slice(0, 200)
          : undefined,
      clientIpAddress: ctx.ip || undefined,
      clientUserAgent: req.headers.get("user-agent") || undefined,
      // Geo que Netlify ya resolvió en el edge desde la IP — gratis, no se le
      // pide nada al visitante. `subdivision.name` (no `.code`), igual criterio
      // que capi-funnel.mts / capture-attribution.mts.
      city: ctx.geo?.city || undefined,
      region: ctx.geo?.subdivision?.name || undefined,
      postalCode: ctx.geo?.postalCode || undefined,
      countryCode: ctx.geo?.country?.code || undefined,
    })
  } catch (err) {
    console.error("[capi-pageview] error inesperado:", err)
  }

  return new Response(null, { status: 200 })
}

export const config: Config = {
  path: "/api/capi-pageview",
}
