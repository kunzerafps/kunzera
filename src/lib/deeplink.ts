import { openChat } from "./chatBus"
import { PACKS } from "./packs"
import type { Pack } from "../types/order"
import { getFbc } from "./cookies"
import { getStoredUtm } from "./utm"
import { avisarCambioDePagina } from "./router"

// Deep-links para los anuncios. El problema: el anuncio manda a la portada
// y la persona tiene que buscar el precio o el botón de reserva a mano —
// o, peor, toca el ícono de WhatsApp y se queda esperando respuesta. Estos
// links la dejan directo en lo que vino a hacer.
//
//   kunzera.com/packs             -> muestra la pagina de Planes (lo resuelve router.ts)
//   kunzera.com/reservar          -> abre el chat directo en "reservar turno"
//   kunzera.com/reservar/platino  -> abre el chat con Platino ya elegido
//   kunzera.com/reservar/diamante -> abre el chat con Diamante ya elegido
//   kunzera.com/packs/diamante    -> idem (alias)
//   kunzera.com/reservar/formateo -> abre el chat con Diamante + Formateo
//   kunzera.com/reservar/notebooks -> abre el chat con Notebooks
//   kunzera.com/reservar/armado   -> abre el chat con Armado de PC
//
// Alias por query, por si un anuncio arma el link con ?pack= en vez de path:
//   kunzera.com/?pack=platino  ·  kunzera.com/packs?plan=diamante
//
// Netlify ya reescribe cualquier ruta a index.html (SPA fallback en
// netlify.toml), asi que estas URLs cargan la web normal y este modulo
// decide que hacer segun el path. Se llama una sola vez, al montar <App>.

const PACK_SLUGS: Record<string, Pack> = {
  platino: "platino",
  diamante: "diamante",
  formateo: "formateo",
  notebooks: "notebooks",
  armado: "armado",
}

// Paths de planes. Solos muestran la pagina de Planes (router.ts); con un
// pack atras (/packs/diamante) abren el chat con ese pack.
const PACKS_PATHS = new Set(["packs", "planes", "precios", "pricing", "plan"])

// Paths que abren el chat directo en el flujo de reserva.
const RESERVAR_PATHS = new Set([
  "reservar",
  "reserva",
  "reservar-ahora",
  "reservar-turno",
  "turno",
])

// Link del saludo de los anuncios de MENSAJES (lo puso Matías el 24/11/2026:
// kunzera.com/?utm_source=wsp). Esa persona ya vio los precios en WhatsApp y
// tocó el link para reservar: se le abre el chat directo en "¿Qué pack querés
// reservar?", igual que /reservar, sin tener que editar los anuncios (editar
// un anuncio hace que Meta lo revise de nuevo y puede reiniciar su
// aprendizaje). Decisión de Eze, 18/12/2026.
const WSP_UTM_SOURCE = "wsp"
// Una vez por visita: el utm queda en la URL (cleanPath lo conserva a
// propósito), así que sin este tope cada recarga volvería a abrir el chat.
const WSP_OPENED_KEY = "kz_wsp_chat_opened"

function wspChatAlreadyOpened(): boolean {
  try {
    return sessionStorage.getItem(WSP_OPENED_KEY) === "1"
  } catch {
    return false
  }
}

function markWspChatOpened(): void {
  try {
    sessionStorage.setItem(WSP_OPENED_KEY, "1")
  } catch {
    /* modo privado — en el peor caso se abre de nuevo al recargar */
  }
}

// Saca la ruta de reserva de la barra de direcciones para que un F5 no
// vuelva a abrir el chat solo. Deja los utm y cualquier #hash; tambien
// borra los alias ?pack=/?plan= ya consumidos (si no, en un link tipo
// "/?pack=platino" el path ya es "/" y el refresh los volveria a leer).
// `destino`: la pagina que queda detras del chat. Inicio, salvo que el link
// fuera de planes (/packs/diamante, /planes?plan=...): ahi queda Planes.
function cleanPath(destino: "/" | "/planes" = "/"): void {
  try {
    const q = new URLSearchParams(window.location.search)
    q.delete("pack")
    q.delete("plan")
    const qs = q.toString()
    window.history.replaceState(
      null,
      "",
      destino + (qs ? "?" + qs : "") + window.location.hash,
    )
    // La direccion cambio: que la web muestre esa pagina (no es una visita nueva).
    avisarCambioDePagina()
  } catch {
    /* history no disponible — no rompe nada */
  }
}

export function handleDeepLink(): void {
  if (typeof window === "undefined") return

  const params = new URLSearchParams(window.location.search)

  // El regreso desde Mercado Pago vuelve a "/?mp=success&ref=..." — eso lo
  // maneja useChatFlow, no lo tocamos.
  if (params.has("mp")) return

  const segments = window.location.pathname
    .split("/")
    .filter(Boolean)
    .map((s) => s.toLowerCase())
  const [first, second] = segments

  const packParam = (params.get("pack") || params.get("plan") || "").toLowerCase()
  const packFromPath =
    first && (RESERVAR_PATHS.has(first) || PACKS_PATHS.has(first))
      ? PACK_SLUGS[second]
      : undefined
  const pack = packFromPath || PACK_SLUGS[packParam]

  // 1) Pack explicito -> abre el chat con ese pack ya seleccionado.
  if (pack) {
    openChat({ pack, auto: true })
    cleanPath(first && PACKS_PATHS.has(first) ? "/planes" : "/")
    return
  }

  // 2) Llegó a la portada desde el saludo de los anuncios de MENSAJES
  //    (?utm_source=wsp) -> mismo efecto que /reservar. Solo en la portada:
  //    un link explícito (/packs, /reservar/<pack>, ?pack=) manda.
  if (!first && (params.get("utm_source") || "").toLowerCase() === WSP_UTM_SOURCE) {
    if (wspChatAlreadyOpened()) return
    markWspChatOpened()
    openChat({ startReservation: true, auto: true })
    return
  }

  if (!first) return

  // 3) Reservar turno directo -> abre el chat en el flujo de reserva.
  if (RESERVAR_PATHS.has(first)) {
    openChat({ startReservation: true, auto: true })
    cleanPath()
    return
  }

  // 4) /packs y sus alias: no hace falta nada aca. Desde que cada titulo es
  //    una pagina aparte (18/12/2026) router.ts ya muestra la pagina de
  //    Planes; el path se deja en la URL a proposito (queda prolijo para
  //    compartir).
}

// Referencia rapida de los links armados, para pegar en los anuncios.
// (No se usa en runtime — es documentacion viva junto al codigo que la
// implementa.)
export const DEEP_LINKS = {
  packs: "https://kunzera.com/packs",
  reservar: "https://kunzera.com/reservar",
  reservarPlatino: `https://kunzera.com/reservar/${PACKS.platino.id}`,
  reservarDiamante: `https://kunzera.com/reservar/${PACKS.diamante.id}`,
  reservarFormateo: `https://kunzera.com/reservar/${PACKS.formateo.id}`,
  reservarNotebooks: `https://kunzera.com/reservar/${PACKS.notebooks.id}`,
  reservarArmado: `https://kunzera.com/reservar/${PACKS.armado.id}`,
} as const

// Saca el fbclid crudo (el que Meta necesita para reconstruir la cookie
// `_fbc`): primero del link actual, y si ya no esta ahi, de la propia cookie
// `_fbc` que tiene el formato `fb.1.<timestamp>.<fbclid>` — el fbclid es
// TODO lo que viene despues del 3er punto (puede contener puntos, por eso no
// se usa split().pop()).
function readFbclid(): string | undefined {
  const fromUrl = new URLSearchParams(window.location.search).get("fbclid")
  if (fromUrl) return fromUrl
  const fbc = getFbc()
  if (!fbc) return undefined
  const parts = fbc.split(".")
  return parts.length > 3 ? parts.slice(3).join(".") : undefined
}

// Link de regreso para dejar pre-escrito en el mensaje del boton flotante de
// WhatsApp (ver WhatsAppFloat.tsx). El problema que resuelve: cuando alguien
// que vino de un anuncio toca WhatsApp en vez de reservar en el sitio, se va
// a la app de WhatsApp y despues vuelve por un link que le pasan en el chat,
// abierto en OTRO navegador (Chrome/Safari) donde ya no esta la cookie
// `_fbc` con la que Meta le atribuye la compra al anuncio. Este link lleva
// de nuevo el `fbclid` (y los utm) en la query: el script inline de
// index.html los ve al cargar y reconstruye `_fbc`, asi la compra que se
// cierra despues sigue contando para el anuncio que la trajo.
//
// Devuelve null si no hay nada que arrastrar (visita organica, sin fbclid ni
// utm) — en ese caso el mensaje de WhatsApp queda igual que siempre, sin
// sumarle un link ruidoso.
export function buildAdReturnLink(): string | null {
  if (typeof window === "undefined") return null

  const params = new URLSearchParams(window.location.search)
  // Los utm sobreviven la navegacion dentro del sitio via sessionStorage
  // (ver utm.ts) aunque el link ya no los tenga; el del link actual gana.
  const utm = getStoredUtm()
  const fbclid = readFbclid()
  const utmSource = params.get("utm_source") || utm.utm_source
  const utmMedium = params.get("utm_medium") || utm.utm_medium
  const utmCampaign = params.get("utm_campaign") || utm.utm_campaign
  const utmContent = params.get("utm_content") || utm.utm_content
  const utmTerm = params.get("utm_term") || utm.utm_term

  if (!fbclid && !utmSource) return null

  const q = new URLSearchParams()
  if (fbclid) q.set("fbclid", fbclid)
  if (utmSource) q.set("utm_source", utmSource)
  if (utmMedium) q.set("utm_medium", utmMedium)
  if (utmCampaign) q.set("utm_campaign", utmCampaign)
  if (utmContent) q.set("utm_content", utmContent)
  if (utmTerm) q.set("utm_term", utmTerm)

  return `${DEEP_LINKS.reservar}?${q.toString()}`
}

// Le suma a un mensaje de WhatsApp pre-escrito el link de regreso con
// fbclid+utm, SOLO si la visita vino de un anuncio. Si no, devuelve el
// mensaje igual. Un unico lugar para no repetir el mismo ternario en el
// boton flotante, el footer y los botones "Ir a WhatsApp" del chat.
export function withAdReturnLink(message: string): string {
  const back = buildAdReturnLink()
  return back
    ? `${message}\n\n» Si querés reservar directo, entrá acá: ${back}`
    : message
}
