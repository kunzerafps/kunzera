export type Pack = "platino" | "diamante" | "formateo" | "notebooks" | "armado"

export type PackInfo = {
  id: Pack
  name: string
  price: number
  // Precio de referencia en USD (Binance) — vive acá para que sea la única
  // fuente de verdad; antes estaba copiado a mano en prices.ts, waMessages.ts
  // y wa-messages.mts, y podía desincronizarse (mismo bug que ya pasó una vez
  // con los precios en ARS).
  usdPrice: number
  tagline: string
  emoji: string
}

export type FlowState =
  | "idle"
  | "greeting"
  | "exploring"
  | "planPicked"
  | "askName"
  | "askWhatsapp"
  | "askEmail"
  | "askDiscord"
  | "pickSlot"
  // Cuestionario del servicio "Armado de PC" (ver src/lib/armado.ts): va en
  // lugar de "pickSlot", porque ese servicio no tiene turno.
  | "armadoTipo"
  | "armadoPresupuesto"
  | "armadoPcActual"
  | "armadoUso"
  | "armadoFuturo"
  | "review"
  | "payment"
  | "uploadProof"
  | "submitting"
  | "confirmed"
  | "error"

export type OrderDraft = {
  pack?: Pack
  monto?: number
  nombre?: string
  whatsapp?: string
  // Opcional ("para la factura"). NO viaja al Apps Script: el campo `email`
  // de ese payload es un HONEYPOT anti-spam — Code.gs:108 rechaza la reserva
  // entera con "spam_detected" si viene con algo. Se manda al servidor por
  // capture-attribution y vive en el blob de atribución, de donde lo lee
  // capi-confirmar-pago para sumarlo al evento de Compra de Meta.
  email?: string
  discord?: string
  turno?: string
  // Respuestas del cuestionario de "Armado de PC". Al mandar el pedido se
  // juntan en una línea dentro de `discord` (ver armadoResumen).
  armadoTipo?: "cero" | "mejora"
  armadoPresupuesto?: string
  armadoPcActual?: string
  armadoUso?: string
  armadoFuturo?: "si" | "no"
  file?: {
    base64: string
    mime: string
    name: string
    size: number
  }
  idempotencyKey?: string
  // Ya subió el comprobante de este pedido. Si la reserva no se guarda o se
  // ocupa el turno, no se le vuelve a pedir la plata (31/12/2026).
  yaPago?: boolean
}

export type Order = {
  timestamp: string
  nombre: string
  whatsapp: string
  discord: string
  plan: Pack
  monto: number
  turno: string
  comprobante: string
  estado: string
  idempotencykey?: string
}

export type Slot = {
  iso: string
  label: string
  dayKey: string
  hour: string
  taken: boolean
}

export type AdminMetrics = {
  totalARS: number
  todayCount: number
  byPlan: Record<Pack, number>
  last7Days: { date: string; count: number; monto: number }[]
  last30Days: { date: string; count: number; monto: number }[]
}

export type ChatMessage = {
  id: number
  from: "bot" | "user"
  text: string
  chips?: { label: string; payload: string }[]
  link?: { label: string; href: string }
  variant?: "success" | "error" | "default"
}

export type FlowEvent =
  | { type: "OPEN" }
  | { type: "CLOSE" }
  | { type: "SELECT_CHIP"; payload: string; label: string }
  | { type: "FREE_TEXT"; text: string }
  | { type: "PICK_PACK"; pack: Pack }
  | { type: "START_RESERVATION" }
  | { type: "SET_NAME"; value: string }
  | { type: "SET_WHATSAPP"; value: string }
  | { type: "SET_EMAIL"; value: string }
  | { type: "SET_DISCORD"; value: string }
  | { type: "PICK_SLOT"; slotIso: string }
  | { type: "ARMADO_ANSWER"; value: string }
  | { type: "CONFIRM_REVIEW" }
  | { type: "CONFIRM_PAYMENT" }
  | { type: "UPLOAD_FILE"; file: NonNullable<OrderDraft["file"]> }
  | { type: "SUBMIT_START" }
  | { type: "SUBMIT_OK"; fileUrl: string }
  | { type: "SUBMIT_ERR"; error: string }
  | { type: "RESET" }
  | { type: "BACK" }
  | { type: "HYDRATE"; draft: OrderDraft; state: FlowState }
  | { type: "MP_RETURN"; status: "success" | "pending" | "failure"; draft: OrderDraft }
  | { type: "SET_ORDER_KEY"; key: string }
