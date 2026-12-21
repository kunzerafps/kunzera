// Evento "descarga_analizador": alguien bajó el KUNZERA Analizador
// (kunzera.com/analizador, ver analizador.mts). Sale solo del servidor: es el
// único que se entera de la descarga de verdad (el botón de la web ya manda
// su propio evento, "analizador", cuando lo tocan).
// Evento propio, no Lead ni Purchase: sirve para armar públicos y para medir;
// las campañas de ventas no aprenden de esto.
//
// Arma los datos igual que metaCapiPageView.ts (sin datos personales: no hay
// nombre ni teléfono en este punto). Va aparte a propósito, mismo criterio
// que ese archivo: no tocar lo que ya anda para ahorrar unas líneas.
import { getStore } from "@netlify/blobs"
import { metaEventsUrl } from "./metaPixelId"
import { sha256Hex, stripAccents } from "./metaUserData"
import { logMetaResponse } from "./metaResponseLog"

const EVENT_NAME = "descarga_analizador"
const EVENT_SOURCE_URL = "https://kunzera.com/analizador"
const ALREADY_SENT_STORE = "capi-descarga-events-sent"
// Identifica la integración ante Meta (recomendado por su spec de CAPI).
const PARTNER_AGENT = "kunzera-web"

// De dónde salió el link: el botón de la web en la compu, el link que la
// persona se mandó desde el celular, o lo escribió a mano (sin marca).
export type OrigenDescarga = "web" | "link_celular" | "directo"

export type MetaCapiDescarga = {
  eventId: string
  origen: OrigenDescarga
  // Id del navegador de la visita (src/lib/visitorId.ts), el mismo
  // external_id que llevan los demás eventos: une la descarga con la persona
  // que vio el anuncio aunque la haga desde otra compu.
  externalId?: string
  fbp?: string
  fbc?: string
  clientIpAddress?: string
  clientUserAgent?: string
  city?: string
  region?: string
  postalCode?: string
  countryCode?: string
}

export type MetaCapiResult = { ok: true } | { ok: false; error: string }

export async function sendMetaDescargaEvent(params: MetaCapiDescarga): Promise<MetaCapiResult> {
  const accessToken = process.env.META_CAPI_ACCESS_TOKEN
  if (!accessToken) return { ok: false, error: "no_access_token" }

  // El eventId ya es "una por persona por día" (ver analizador.mts): si ya se
  // mandó, no se manda de nuevo.
  try {
    const already = await getStore(ALREADY_SENT_STORE).get(params.eventId, { consistency: "strong" })
    if (already !== null) return { ok: true }
  } catch {
    // Si falla la lectura, seguimos: en el peor caso Meta recibe un
    // duplicado y lo deduplica él mismo por event_id.
  }

  // Misma normalización que metaCapiPageView.ts (valores hasheados como
  // string pelado; Meta acepta string o array).
  const userData: Record<string, string> = {}
  if (params.fbp) userData.fbp = params.fbp
  if (params.fbc) userData.fbc = params.fbc
  if (params.externalId) {
    userData.external_id = await sha256Hex(params.externalId.trim().toLowerCase())
  }
  if (params.clientIpAddress) userData.client_ip_address = params.clientIpAddress
  if (params.clientUserAgent) userData.client_user_agent = params.clientUserAgent
  if (params.city) {
    userData.ct = await sha256Hex(stripAccents(params.city.trim().toLowerCase().replace(/\s+/g, "")))
  }
  if (params.region) {
    userData.st = await sha256Hex(stripAccents(params.region.trim().toLowerCase().replace(/\s+/g, "")))
  }
  if (params.postalCode) {
    userData.zp = await sha256Hex(params.postalCode.trim().toLowerCase().replace(/\s+/g, ""))
  }
  if (params.countryCode) {
    userData.country = await sha256Hex(params.countryCode.trim().toLowerCase())
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 8000)
  try {
    const res = await fetch(metaEventsUrl(accessToken), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        // En el deploy de prueba va a "Eventos de prueba" de Meta, igual que
        // el resto de los eventos server-side.
        ...(process.env.META_CAPI_TEST_EVENT_CODE
          ? { test_event_code: process.env.META_CAPI_TEST_EVENT_CODE }
          : {}),
        data: [
          {
            event_name: EVENT_NAME,
            event_time: Math.floor(Date.now() / 1000),
            action_source: "website",
            event_source_url: EVENT_SOURCE_URL,
            event_id: params.eventId,
            partner_agent: PARTNER_AGENT,
            user_data: userData,
            custom_data: { content_name: params.origen },
          },
        ],
      }),
      signal: controller.signal,
    })

    if (!res.ok) {
      const errText = await res.text().catch(() => "")
      const error = `http_${res.status}: ${errText}`
      console.error("[metaCapiDescarga] Meta rechazó el evento:", error)
      return { ok: false, error }
    }

    await logMetaResponse(res, "metaCapiDescarga")

    try {
      await getStore(ALREADY_SENT_STORE).set(params.eventId, "1")
    } catch (err) {
      console.error("[metaCapiDescarga] no se pudo marcar el evento como enviado:", err)
    }

    return { ok: true }
  } catch (err) {
    console.error("[metaCapiDescarga] error inesperado mandando el evento:", err)
    return { ok: false, error: String(err) }
  } finally {
    clearTimeout(timer)
  }
}
