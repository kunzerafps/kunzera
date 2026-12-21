import type { Config, Context } from "@netlify/functions"
import { todayInArgentina } from "./lib/argentinaTime"
import { sendMetaDescargaEvent, type OrigenDescarga } from "./lib/metaCapiDescarga"
import { sha256Hex } from "./lib/metaUserData"
import { isRateLimited } from "./lib/rateLimit"

// Descarga del KUNZERA Analizador (kunzera.com/analizador): le avisa a Meta
// que alguien bajó el programa ("descarga_analizador") y manda al .exe, igual
// que antes. Hasta el 20/12/2026 esto era una redirección de netlify.toml y
// _redirects, y Meta no se enteraba de las descargas: solo de que tocaron el
// botón (y en el celular ni eso, porque el link se abre después en la compu).
// NO volver a poner esa redirección: la descarga tiene que pasar por acá.
//
// El .exe vive en el repo kunzerafps/kunzera-analizador (rama main): al subir
// una versión nueva con el mismo nombre, el link no cambia.
//
// Lo que nunca puede pasar: que la descarga falle por el aviso a Meta. Pase
// lo que pase, se manda al .exe.
export const ANALIZADOR_EXE_URL =
  "https://github.com/kunzerafps/kunzera-analizador/raw/main/KUNZERA_Analizador.exe"

// Mismo formato que el id del navegador (src/lib/visitorId.ts) y que KEY_RE
// de los otros endpoints.
const VID_RE = /^[a-zA-Z0-9-]{6,80}$/
// Freno por IP para el aviso (la descarga nunca se frena).
const RATE_LIMIT_MAX = 20
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000
// Si la plataforma no deja terminar el aviso después de responder
// (waitUntil), se espera como mucho esto antes de mandar a la descarga.
const ESPERA_MAXIMA_MS = 1500

// Lo que pide el link sin ser una persona bajando el programa: las vistas
// previas de los chats (WhatsApp, Telegram, Discord, iMessage, Facebook...),
// el chequeo previo de Outlook y robots o programas. El navegador de adentro
// de Instagram o Facebook (FBAN, Instagram) SÍ es una persona: no está acá.
const NO_ES_PERSONA_RE =
  /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|embedly|iframely|vkshare|microsoft office|ms-office|curl|wget|python|httpclient|okhttp|go-http|java\/|node-fetch|axios|undici|libwww|scrapy|headless|lighthouse/i

// Solo se avisa la descarga en una compu con Windows (el programa es solo
// para Windows). En el celular o en una Mac se descarga igual, sin aviso.
export function esDescargaEnWindows(userAgent: string): boolean {
  if (!userAgent || NO_ES_PERSONA_RE.test(userAgent)) return false
  return /Windows NT/i.test(userAgent)
}

function aLaDescarga(): Response {
  return new Response(null, {
    status: 302,
    headers: { Location: ANALIZADOR_EXE_URL, "Cache-Control": "no-store" },
  })
}

// Cookies del píxel (_fbp/_fbc), si esta compu ya entró a la web.
function cookieDeMeta(header: string, nombre: string): string | undefined {
  const m = header.match(new RegExp(`(?:^|;\\s*)${nombre}=([^;]*)`))
  if (!m) return undefined
  let valor: string
  try {
    valor = decodeURIComponent(m[1])
  } catch {
    return undefined
  }
  return valor.startsWith("fb.") && valor.length <= 300 ? valor : undefined
}

async function avisarDescarga(req: Request, ctx: Context, userAgent: string): Promise<void> {
  const url = new URL(req.url)
  // Del equipo (el link lo armó una sesión del panel): no se cuenta.
  if (url.searchParams.get("s") === "1") return
  if (await isRateLimited("analizador-descarga-rate-limit", ctx.ip, RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS)) {
    return
  }

  const v = url.searchParams.get("v") || ""
  const externalId = VID_RE.test(v) ? v : undefined
  const origen: OrigenDescarga =
    url.searchParams.get("o") === "cel" ? "link_celular" : externalId ? "web" : "directo"

  // Una por persona por día: el eventId sale de quién es (su id de navegador
  // o, sin eso, IP + navegador) y de la fecha. Si baja el programa dos veces
  // el mismo día, Meta recibe una sola descarga.
  const quien = externalId || `${ctx.ip}|${userAgent}`
  const eventId = `dl-${(await sha256Hex(quien)).slice(0, 32)}-${todayInArgentina()}`

  const cookies = req.headers.get("cookie") || ""
  await sendMetaDescargaEvent({
    eventId,
    origen,
    externalId,
    fbp: cookieDeMeta(cookies, "_fbp"),
    fbc: cookieDeMeta(cookies, "_fbc"),
    clientIpAddress: ctx.ip || undefined,
    clientUserAgent: userAgent,
    // Geo que Netlify ya resolvió desde la IP, igual que capi-pageview.mts.
    city: ctx.geo?.city || undefined,
    region: ctx.geo?.subdivision?.name || undefined,
    postalCode: ctx.geo?.postalCode || undefined,
    countryCode: ctx.geo?.country?.code || undefined,
  })
}

export default async (req: Request, ctx: Context): Promise<Response> => {
  try {
    const userAgent = req.headers.get("user-agent") || ""
    if (req.method === "GET" && esDescargaEnWindows(userAgent)) {
      const aviso = avisarDescarga(req, ctx, userAgent).catch((err) => {
        console.error("[analizador] no se pudo avisar la descarga:", err)
      })
      // Lo ideal: responder ya y que el aviso termine después. Si la
      // plataforma no lo ofrece, se espera un rato corto.
      const waitUntil = (ctx as unknown as { waitUntil?: (p: Promise<unknown>) => void }).waitUntil
      if (typeof waitUntil === "function") {
        waitUntil.call(ctx, aviso)
      } else {
        let timer: ReturnType<typeof setTimeout> | undefined
        await Promise.race([
          aviso,
          new Promise<void>((listo) => {
            timer = setTimeout(listo, ESPERA_MAXIMA_MS)
          }),
        ])
        clearTimeout(timer)
      }
    }
  } catch (err) {
    console.error("[analizador] error inesperado:", err)
  }
  return aLaDescarga()
}

// Netlify distingue mayúsculas: /Analizador (el celular la pone sola) va
// aparte. Con y sin barra final, como la redirección de antes.
export const config: Config = {
  path: ["/analizador", "/Analizador", "/analizador/", "/Analizador/"],
}
