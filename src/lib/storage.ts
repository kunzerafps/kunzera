import type { FlowState, OrderDraft } from "../types/order"

const DRAFT_KEY = "kz_order_draft_v1"
const DRAFT_TTL_MS = 24 * 3600 * 1000

type StoredDraft = {
  draft: OrderDraft
  state: FlowState
  savedAt: number
}

// Estados desde los que tiene sentido ofrecer "Retomar" un pedido sin
// terminar. Tiene que estar sincronizado con los `case` del reducer
// (chatFlow.ts) y con FlowRenderer: si un draft viejo quedó en un estado que
// ya no existe / no se puede retomar (ej. un paso "askDiscord" de una versión
// anterior), loadDraft() lo descarta en vez de ofrecer un "Retomar" muerto.
const RESUMABLE_STATES: FlowState[] = [
  "planPicked",
  "askName",
  "askWhatsapp",
  "askEmail",
  "pickSlot",
  "armadoTipo",
  "armadoPresupuesto",
  "armadoPcActual",
  "armadoUso",
  "armadoFuturo",
  "review",
  "payment",
  "uploadProof",
]

export function canResume(state: FlowState): boolean {
  return RESUMABLE_STATES.includes(state)
}

export function saveDraft(draft: OrderDraft, stateActual: FlowState): void {
  // Mientras se manda la reserva, el pedido queda guardado en el paso del
  // comprobante: si falla o cierra la página, al volver sigue ahí en vez de
  // empezar de cero (31/12/2026). Se borra recién cuando queda confirmado.
  const state = stateActual === "submitting" ? "uploadProof" : stateActual
  try {
    if (!canResume(state)) {
      clearDraft()
      return
    }
    const { file: _file, ...draftWithoutFile } = draft
    const payload: StoredDraft = {
      draft: draftWithoutFile,
      state,
      savedAt: Date.now(),
    }
    localStorage.setItem(DRAFT_KEY, JSON.stringify(payload))
  } catch {
    // localStorage quota o modo privado — ignoramos
  }
}

export function loadDraft(): StoredDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as StoredDraft
    if (!parsed || !parsed.savedAt) return null
    if (Date.now() - parsed.savedAt > DRAFT_TTL_MS) {
      clearDraft()
      return null
    }
    if (!canResume(parsed.state)) {
      // Draft de una versión anterior en un estado que ya no se puede retomar
      // → descartarlo, para no mostrar un banner "Retomar" que no lleva a nada.
      clearDraft()
      return null
    }
    return parsed
  } catch {
    return null
  }
}

export function clearDraft(): void {
  try {
    localStorage.removeItem(DRAFT_KEY)
  } catch {
    // noop
  }
}

const ADMIN_KEY = "kz_admin_ok"

// Guarda el token de sesión que devuelve /api/admin-login (firmado del lado
// del servidor, con vencimiento) — reemplaza al viejo flag booleano "1" de
// cuando la sesión se decidía enteramente del lado del cliente.
export function setAdminAuthed(token: string): void {
  try {
    sessionStorage.setItem(ADMIN_KEY, token)
  } catch {
    // noop
  }
}

export function isAdminAuthed(): boolean {
  return getAdminToken() !== null
}

export function getAdminToken(): string | null {
  try {
    return sessionStorage.getItem(ADMIN_KEY)
  } catch {
    return null
  }
}

export function clearAdminAuth(): void {
  try {
    sessionStorage.removeItem(ADMIN_KEY)
  } catch {
    // noop
  }
}

// Guard "una vez por sesión de navegador" para el evento turno_seleccionado
// (ver FlowRenderer). Vive en sessionStorage, no en un ref de React, porque
// el chat se desmonta al cerrarse y un ref se reiniciaría. Se limpia cuando
// una reserva se confirma, para que un intento nuevo en la misma sesión
// vuelva a mandar la señal de intención.
const TURNO_SEL_KEY = "kz_turno_sel_fired"

export function turnoSelAlreadyFired(): boolean {
  try {
    return sessionStorage.getItem(TURNO_SEL_KEY) === "1"
  } catch {
    return false
  }
}

export function markTurnoSelFired(): void {
  try {
    sessionStorage.setItem(TURNO_SEL_KEY, "1")
  } catch {
    // modo privado — en el peor caso se manda alguna vez de más
  }
}

export function clearTurnoSelFired(): void {
  try {
    sessionStorage.removeItem(TURNO_SEL_KEY)
  } catch {
    // noop
  }
}

// Guard "una vez por sesión de navegador" para Lead: si el cliente vuelve
// atrás y avanza de nuevo (corrigió el teléfono), el evento se disparaba otra
// vez e inflaba la cuenta / ensuciaba el aprendizaje de Meta. Se limpia al
// confirmar una reserva, igual que turno_seleccionado.
const FIRED_ONCE_KEYS = {
  lead: "kz_lead_fired",
  // "Vio los precios". Se disparaba con el scroll y el guard era el
  // `viewport={{once:true}}` de framer-motion, que es POR MONTAJE del
  // componente: cada recarga de página sumaba otro. En los datos de Meta la
  // relación ViewContent/PageView pasó de ~15% a ~60% en una semana.
  viewContent: "kz_viewcontent_fired",
  // "Vio el Armado de PC" (página Armá tu PC). Aparte del de Planes: cada uno
  // se cuenta una vez por visita.
  viewContentArmado: "kz_viewcontent_armado_fired",
  // "Tocó WhatsApp". Un solo tope COMPARTIDO por los 4 botones (flotante,
  // pie de página, link de recuperación del chat y apertura del chat). Antes
  // solo el chat tenía tope, y era un ref de React (por carga de página):
  // una persona podía generar 3 o 4 Contact en la misma visita.
  contact: "kz_contact_fired",
  // "Tocó el botón del Analizador" (descarga en la compu o mandar el link
  // desde el celular): una vez por visita, aunque lo toque varias veces.
  analizador: "kz_analizador_fired",
} as const

type FiredOnceEvent = keyof typeof FIRED_ONCE_KEYS

export function firedOnceInSession(ev: FiredOnceEvent): boolean {
  try {
    return sessionStorage.getItem(FIRED_ONCE_KEYS[ev]) === "1"
  } catch {
    return false
  }
}

export function markFiredOnceInSession(ev: FiredOnceEvent): void {
  try {
    sessionStorage.setItem(FIRED_ONCE_KEYS[ev], "1")
  } catch {
    // modo privado — en el peor caso se manda alguna vez de más
  }
}

// AddToCart guarda QUÉ pack se disparó, no un simple "ya salió". Dos razones:
//
// 1. Antes el guard era booleano y quedaba pegado al primer pack elegido: el
//    que comparaba Platino y terminaba comprando Diamante le mandaba a Meta
//    "agregó Platino $50.000" y después "compró Diamante $70.000". La
//    optimización por valor aprendía un precio que no era el de la venta.
// 2. El evento pasó a dispararse desde el reducer (ver ChatBot.tsx), que es
//    el único punto por el que pasan los CUATRO caminos de elegir pack: el
//    chip del chat, el botón "Reservar" de la sección de precios, los
//    deep-links de anuncios (/reservar/<pack>, ?pack=) y el texto libre.
//    Antes solo el chip lo disparaba, así que el tráfico pago con link
//    directo al pack —el de más intención— nunca lo mandaba.
const ADD_TO_CART_PACK_KEY = "kz_addtocart_pack"

export function addToCartFiredForPack(): string | null {
  try {
    return sessionStorage.getItem(ADD_TO_CART_PACK_KEY)
  } catch {
    return null
  }
}

export function markAddToCartFiredForPack(pack: string): void {
  try {
    sessionStorage.setItem(ADD_TO_CART_PACK_KEY, pack)
  } catch {
    // modo privado — en el peor caso se manda alguna vez de más
  }
}

export function clearFiredOnceInSession(): void {
  try {
    for (const key of Object.values(FIRED_ONCE_KEYS)) {
      sessionStorage.removeItem(key)
    }
    sessionStorage.removeItem(ADD_TO_CART_PACK_KEY)
  } catch {
    // noop
  }
}

const SUBMIT_COOLDOWN_KEY = "kz_last_submit"
const SUBMIT_COOLDOWN_MS = 30 * 1000

// Cuánto hay que esperar para mandar (0 = ya se puede). Es para el que cierra
// la página mientras se manda y vuelve enseguida: el primer envío todavía
// puede estar guardándose, y otro igual quedaría duplicado en la planilla.
export function submitWaitMs(): number {
  try {
    const last = parseInt(localStorage.getItem(SUBMIT_COOLDOWN_KEY) || "", 10) || 0
    const falta = last + SUBMIT_COOLDOWN_MS - Date.now()
    return Math.min(Math.max(falta, 0), SUBMIT_COOLDOWN_MS)
  } catch {
    return 0
  }
}

export function markSubmitted(): void {
  try {
    localStorage.setItem(SUBMIT_COOLDOWN_KEY, String(Date.now()))
  } catch {
    // noop
  }
}

// El envío falló: "Reintentar" (o elegir otro turno) tiene que andar en el
// momento. Antes quedaba 30 segundos sin hacer nada (31/12/2026).
export function clearSubmitted(): void {
  try {
    localStorage.removeItem(SUBMIT_COOLDOWN_KEY)
  } catch {
    // noop
  }
}

// Marca de "este pedido ya fue al checkout de Mercado Pago". Sirve para NO
// reabrir solo la pantalla de pago al volver a la web: si pagó con MP y
// entra de nuevo sin el ?mp= de regreso, mostrarle "pagá" de nuevo podría
// terminar en un pago duplicado. Guarda la clave del pedido, no un sí/no.
const MP_STARTED_KEY = "kz_mp_started"

export function markMpStarted(idempotencyKey: string): void {
  try {
    localStorage.setItem(MP_STARTED_KEY, idempotencyKey)
  } catch {
    // modo privado — sin marca, simplemente no se reabre solo
  }
}

export function mpStartedFor(): string | null {
  try {
    return localStorage.getItem(MP_STARTED_KEY)
  } catch {
    return null
  }
}
