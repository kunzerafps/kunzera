import { getStore } from "@netlify/blobs"
import { normalizePhoneForHash, sha256Hex } from "./metaUserData"

const STORE_NAME = "attribution-data"

// Datos de contexto del comprador capturados en el momento en que entra a
// pagar (ver capture-attribution.mts / PaymentStep.tsx), NO cuando se
// confirma el pago después — para transferencia/binance eso puede ser horas
// o días más tarde, momento en el que ya no hay forma de leer la IP/cookies
// reales del comprador. `fbp`/`fbc` viajan tal cual las puso el propio píxel
// de Meta en las cookies del navegador (nunca se inventan). Meta no pide
// que estos 4 campos vayan hasheados — a diferencia de teléfono/nombre/email.
export type AttributionData = {
  fbp?: string
  fbc?: string
  ip?: string
  userAgent?: string
  // De qué campaña vino la visita, leído de los parámetros utm_* del link
  // (ver src/lib/utm.ts) — solo se guarda si el link traía utm_source. Se usa
  // para mostrarlo en el panel admin (get-attribution.mts), no se le manda a
  // Meta.
  utmSource?: string
  utmMedium?: string
  utmCampaign?: string
  // Nombre del anuncio (utm_content) y del conjunto (utm_term), para ver en
  // el panel qué anuncio puntual trajo la venta.
  utmContent?: string
  utmTerm?: string
  // Geolocalización aproximada que Netlify ya resuelve gratis a partir de la
  // IP del request (ctx.geo) — no se le pregunta nada nuevo al cliente. Sin
  // hashear acá (igual que fbp/fbc/ip/userAgent); metaCapi.ts es quien hashea
  // antes de mandarlo a Meta como ct/st/zp/country.
  city?: string
  region?: string
  postalCode?: string
  countryCode?: string
  // ID propio y estable del navegador (ver src/lib/visitorId.ts) — se guarda
  // acá sin hashear; metaCapi.ts lo hashea antes de mandarlo como external_id
  // en el evento de Compra. Deja que Meta una esa compra con la visita
  // anónima previa (el PageView server-side manda el mismo id).
  visitorId?: string
  // Mail que la persona dejó en el chat (paso opcional askEmail). Se guarda
  // acá, y NO en el Sheet, porque el campo `email` del payload del Apps
  // Script es un honeypot anti-spam: Code.gs:108 rechaza la reserva entera
  // con "spam_detected" si llega con algo. Sin hashear — metaCapi.ts lo
  // normaliza y hashea antes de mandarlo como `em`.
  //
  // Es la señal que más sube la calidad de coincidencia de Meta y la que más
  // faltaba: llegaba solo en el 40% de las compras (Mercado Pago lo trae
  // solo, las ventas manuales lo piden, pero transferencia y Binance —la
  // mayoría— no lo pedían en ningún paso).
  email?: string
  capturedAt: number
}

export async function saveAttribution(idempotencyKey: string, data: AttributionData): Promise<void> {
  const store = getStore(STORE_NAME)

  // No pisar con vacío un rastro que ya estaba completo. Mismo criterio que
  // savePhoneAttribution de más abajo, que ya tenía este guard; acá faltaba,
  // y este blob es el que alimenta la Compra de transferencia y de Mercado
  // Pago (o sea, la mayoría de las ventas del sitio).
  //
  // Por qué pasa: PaymentStep.tsx vuelve a capturar CADA vez que se entra a
  // la pantalla de pago, a propósito, como red de seguridad. Un borrador se
  // puede retomar hasta 24hs después con el MISMO idempotencyKey. Si en el
  // medio venció la cookie _fbc, la persona cambió de perfil o entró sin
  // pasar por el anuncio, la segunda captura llegaba sin fbc/email y
  // sobrescribía el rastro bueno de la primera.
  //
  // Se conserva campo por campo (no se descarta la escritura entera): lo
  // nuevo gana cuando trae dato, y lo viejo sobrevive sólo donde lo nuevo
  // viene vacío.
  let previous: AttributionData | null = null
  try {
    previous = (await store.get(idempotencyKey, { type: "json" })) as AttributionData | null
  } catch {
    // Lectura falló: se guarda lo nuevo tal cual, como antes de este guard.
  }

  if (previous) {
    const merged = { ...previous } as Record<string, unknown>
    for (const [key, value] of Object.entries(data)) {
      if (value !== undefined && value !== "") merged[key] = value
    }
    // capturedAt siempre es el de esta captura, aunque el resto se conserve.
    merged.capturedAt = data.capturedAt
    await store.setJSON(idempotencyKey, merged as AttributionData)
    return
  }

  await store.setJSON(idempotencyKey, data)
}

// Best-effort: si Blobs falla o no hay nada guardado (reserva vieja, de
// antes de este cambio; o venta manual, que no tiene sesión de navegador),
// el evento de Compra se manda igual, solo que sin estos campos — degrada
// el Event Match Quality, no bloquea el tracking de la venta.
export async function getAttribution(idempotencyKey: string): Promise<AttributionData | null> {
  try {
    return (await getStore(STORE_NAME).get(idempotencyKey, { type: "json" })) as AttributionData | null
  } catch {
    return null
  }
}

// ─────────────────── Índice por teléfono (ventas por WhatsApp) ───────────────
//
// El problema que resuelve: una venta cerrada por WhatsApp y cargada a mano
// en el panel le llega a Meta con teléfono + mail + nombre + país y NADA MÁS
// — sin la cookie del clic del anuncio (fbc), sin fbp, sin IP, sin id de
// visitante. El evento "Contact" que la persona disparó al tocar WhatsApp SÍ
// llevaba todo eso, pero era fire-and-forget: no quedaba guardado en ningún
// lado. Entre el Contact y la Compra de esa misma persona, el único campo en
// común era `country`.
//
// Este índice guarda el rastro del anuncio contra el teléfono, para que
// capi-venta-manual.mts pueda recuperarlo al cargar la venta.
//
// ALCANCE HONESTO: solo cubre a quien dejó su teléfono EN EL SITIO (evento
// Lead) y después terminó cerrando por WhatsApp — checkouts abandonados, el
// link de recuperación del chat tras un error o un pago pendiente. A quien
// hizo clic en un anuncio de INTERACCIÓN y fue derecho a WhatsApp sin pasar
// por la web NO lo cubre: para eso hace falta el `ctwa_clid`, que solo se
// puede capturar con la WhatsApp Business Platform API.
//
// La CLAVE es el hash SHA-256 del teléfono normalizado, no el teléfono en
// claro: así el listado del store no expone números de clientes. Como el
// hash es determinístico, la búsqueda desde la venta manual da igual.
const PHONE_INDEX_STORE = "attribution-by-phone"

// 90 días: la ventana de atribución más larga de Meta es de 28, pero una
// conversación de WhatsApp puede tardar en cerrarse y guardar de más no
// cuesta nada. Se filtra al leer (Blobs no tiene expiración nativa).
const PHONE_INDEX_TTL_MS = 90 * 24 * 60 * 60 * 1000

export type PhoneAttribution = {
  fbp?: string
  fbc?: string
  ip?: string
  userAgent?: string
  city?: string
  region?: string
  postalCode?: string
  countryCode?: string
  visitorId?: string
  capturedAt: number
}

// `phoneKey` tiene que venir ya hasheado por el caller (sha256Hex de
// normalizePhoneForHash), para no arrastrar el teléfono en claro hasta acá.
export async function savePhoneAttribution(
  phoneKey: string,
  data: PhoneAttribution,
): Promise<void> {
  try {
    const store = getStore(PHONE_INDEX_STORE)
    const previous = (await store.get(phoneKey, { type: "json" })) as PhoneAttribution | null
    // No pisar un rastro que YA tenía la cookie del clic del anuncio con uno
    // que no la tiene: la primera visita desde el anuncio es la que vale, y
    // una visita orgánica posterior de la misma persona no debe borrarla.
    if (previous?.fbc && !data.fbc) {
      await store.setJSON(phoneKey, { ...data, fbc: previous.fbc })
      return
    }
    await store.setJSON(phoneKey, data)
  } catch (err) {
    // Nunca romper el envío del evento por esto — es un índice de apoyo.
    console.error("[attribution] no se pudo guardar el índice por teléfono:", err)
  }
}

// Respaldo del clic del anuncio (fbc) para la Compra/Reserva de una venta del
// SITIO. El rastro principal es el de attribution-data, capturado en el
// navegador donde la persona entró a pagar. Pero es común entrar desde el
// anuncio en el navegador de Instagram (ahí el fbc está el 99% de las veces)
// y terminar comprando en Chrome, donde no hay cookie del anuncio. Medido el
// 29/09/2026: en navegador normal sólo 36 de 186 checkouts traían fbc, y de
// 78 compras sin fbc, al menos 13 lo tenían guardado en este índice (cota
// baja: el cruce se hizo por id de visitante, no por teléfono).
//
// SÓLO el fbc, y el caller lo usa sólo si el principal no lo trae
// (`attribution?.fbc || phoneFbc`): fbp/IP/geo son del navegador donde se
// compró y ahí el principal es el dato correcto. Se lee EN PARALELO con
// getAttribution para no sumarle tiempo a mp-webhook, que corre cerca del
// límite de 10s de Netlify.
// Best-effort: cualquier falla devuelve undefined y la venta sale igual.
// `whatsapp` puede llegar como número si viene de la planilla (Sheets
// convierte celdas de sólo dígitos): se pasa a texto antes de normalizar.
export async function getPhoneFbc(whatsapp: unknown): Promise<string | undefined> {
  if ((typeof whatsapp !== "string" && typeof whatsapp !== "number") || whatsapp === "") return undefined
  try {
    const trail = await getPhoneAttribution(await sha256Hex(normalizePhoneForHash(String(whatsapp))))
    return trail?.fbc || undefined
  } catch {
    return undefined
  }
}

export async function getPhoneAttribution(phoneKey: string): Promise<PhoneAttribution | null> {
  try {
    const data = (await getStore(PHONE_INDEX_STORE).get(phoneKey, {
      type: "json",
    })) as PhoneAttribution | null
    if (!data) return null
    if (Date.now() - data.capturedAt > PHONE_INDEX_TTL_MS) return null
    return data
  } catch {
    return null
  }
}
