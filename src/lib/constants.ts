export const WHATSAPP_NUMBER = "5493382677871"

export const WHATSAPP_MESSAGE_PLATINO =
  "Hola! Quiero reservar el pack *Platino* de optimización de PC."
export const WHATSAPP_MESSAGE_DIAMANTE =
  "Hola! Quiero reservar el pack *Diamante* de optimización de PC."
export const WHATSAPP_MESSAGE_GENERAL =
  "Hola! Quiero info sobre la optimización de PC."

// Mensaje que queda pre-escrito al tocar el botón flotante de WhatsApp de la
// web (WhatsAppFloat.tsx). Trae todo lo clave + empuja a auto-reservar en el
// sitio (texto exacto elegido por Eze).
//
// SIN EMOJIS a propósito: los emojis "grandes" (astral plane) que viajan en
// un link wa.me se rompen en WhatsApp de escritorio/web (se ven como
// cuadraditos). Los símbolos de acá (» ·) sí sobreviven en todas las
// plataformas. Los *asteriscos* son negrita de WhatsApp: no se ven, la app
// los convierte. OJO: WhatsApp NO autoenvía — la persona toca "enviar".
export const WHATSAPP_FLOAT_MESSAGE = [
  "» ¡Hola! *No hace falta que te conteste para reservar* — lo hacés solo en kunzera.com en 2 minutos: elegís pack, día y hora, pagás y subís el comprobante. Queda confirmado al toque.",
  "» Turnos de lunes a sábado de *14 a 20h*.",
  "",
  "» *PLATINO $50.000* → optimización completa de Windows: limpieza, procesos, CPU/placa de video/RAM al máximo, mouse y teclado sin demora y conexión estable. Más FPS y menos input lag.",
  "» *DIAMANTE $70.000* → todo eso de Windows (lo que hace el plan Platino) + entro al BIOS, algo que Windows ni te deja tocar y que hace una diferencia enorme: es donde tu PC pega el salto de FPS más grande. Es el que más eligen.",
  "» *DIAMANTE + FORMATEO $100.000* → lo mismo que Diamante, pero con Windows instalado desde cero.",
  "» *NOTEBOOKS $60.000* → optimización completa pensada para notebooks: máximo rendimiento sin forzar el procesador.",
  "",
  "» El día del turno te escribo unos minutos antes y arrancamos. Me conecto por AnyDesk, ves todo lo que hago en tu pantalla en vivo, hago un punto de restauración antes de tocar nada y no abro nada personal tuyo. Dura 20 minutos más o menos.",
  "",
  "» Ya lo hice en *+7.000 PCs*. Elegí tu turno en kunzera.com — te espero.",
].join("\n")

export const waLink = (message: string) =>
  `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`

// ────────────────────────────────────────────────────────────
//  Apps Script / pagos
// ────────────────────────────────────────────────────────────

// Pegar aquí la URL del Web App de Apps Script después de deployar
// (ver google-apps-script/README.md)
export const APPS_SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbzV4aBgPzLgRKnecqmisEhJ77l_yGWiFgqip-rE1kXdesYjMKkuB-70ahsV58eXf7-KWA/exec"

// 2026-11-04: facturación desde la web DESACTIVADA a pedido de Eze. Factura la
// contadora, a consumidor final, con las fotos de Mercado Pago que él le pasa
// los domingos. En false se esconde el botón "Generar factura" del panel y
// /api/generar-factura rechaza todo. Para reactivar: poner true.
export const FACTURACION_WEB_ACTIVA: boolean = false

// Alias de Mercado Pago donde el cliente transfiere
export const MP_ALIAS = "kunzera.mp"
// Titular de la cuenta — se muestra junto al alias en el paso de pago para
// dar confianza (una compra de $50–70 mil a un alias "pelado" frena).
export const MP_ALIAS_TITULAR = "Ezequiel Martin Palmero"

// Email asociado a Binance Pay para cobrar en USDT
export const BINANCE_EMAIL = "ezepalmero@gmail.com"

// ────────────────────────────────────────────────────────────
//  Turnos
// ────────────────────────────────────────────────────────────

export const SLOT_SESSION_MIN = 20
export const SLOT_BREAK_MIN = 0
export const SLOT_STEP_MIN = SLOT_SESSION_MIN + SLOT_BREAK_MIN // 20
export const SLOT_START_HOUR = 14 // 14:00 (primer turno)
export const SLOT_END_HOUR = 20 // 20:00 exclusivo → último turno 19:40
// Días de la semana SIN turnos (0 = domingo … 6 = sábado, en hora AR).
// Se atiende de lunes a sábado. Los bloqueos puntuales (viaje, feriado)
// se siguen cargando desde el panel admin, no acá.
export const SLOT_CLOSED_WEEKDAYS: number[] = [0]
// Turnos que NO se dan ciertos días (hora AR "HH:MM"). Desde 24/11/2026:
// lunes, miércoles y viernes sin el de 19:40 porque a las 20 Eze va al gym.
// Desde 1/12/2026 también el martes.
export const SLOT_SKIPPED_BY_WEEKDAY: Record<number, string[]> = {
  1: ["19:40"],
  2: ["19:40"],
  3: ["19:40"],
  5: ["19:40"],
}
export const TIMEZONE = "America/Argentina/Buenos_Aires"

// ────────────────────────────────────────────────────────────
//  Admin
// ────────────────────────────────────────────────────────────

// Fallback si nunca se guardó un hash custom en la config del sitio (ver
// site-config en Blobs). Ya no se usa del lado del cliente (useAdminGate.ts
// manda la contraseña hasheada a /api/admin-login, que es quien compara
// contra esto) — solo lo leen las funciones server-side.
export const ADMIN_PASSWORD_HASH =
  "790467bb0d4ce77ebbd225f3419c138c25730d30c32bdf8c4ed4bc2d8621639e"

// Token fijo que el front manda al Apps Script (getOrders/deleteOrder/etc,
// vía appsScript.ts) — debe coincidir con la Script Property ADMIN_TOKEN
// ahí. Sigue siendo un valor estático visible en el bundle público a
// propósito: migrarlo a sesión firmada (como se hizo para facturación,
// comprobantes y config del sitio, ver adminSession.ts) requeriría tocar
// el código del Apps Script del lado de Google, que queda fuera de lo que
// se toca en este repo.
//
// ⚠️ SI SE ROTA ESTE VALOR: también hay que actualizar a mano la Script
// Property ADMIN_TOKEN en el proyecto de Google Apps Script (google-apps-
// script/Code.gs, línea con `props.setProperty('ADMIN_TOKEN', ...)`). No hay
// forma técnica de compartir este valor entre los dos sistemas — si se
// olvida el lado de Apps Script, el panel admin empieza a fallar en
// silencio (401 en getOrders/deleteOrder) sin ningún aviso.
export const ADMIN_SECRET_TOKEN = "1bf8f203f7d5428c88da097596f51551"

// ────────────────────────────────────────────────────────────
//  Archivos
// ────────────────────────────────────────────────────────────

export const MAX_FILE_BYTES = 6 * 1024 * 1024 // 6 MB real
export const ACCEPTED_MIME = [
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
  "application/pdf",
]
