import type { Order } from "../../../src/types/order"
import { BINANCE_EMAIL, TIMEZONE, WHATSAPP_NUMBER } from "../../../src/lib/constants"
import { formatTimeAR } from "../../../src/lib/formatters"
import { PACKS, isPack } from "../../../src/lib/packs"
import { getAttribution } from "./attribution"
import { notifyDiscord } from "./discordAlert"
import { orderTime } from "./transferCheck"
import { todayInArgentina } from "./argentinaTime"

// Mail de confirmación de la reserva: día, hora, qué tiene que hacer el
// cliente y cómo se cambia el turno. Lo dispara transfer-check.mts, que ya lee
// la planilla cada 2 minutos: así sale igual para transferencia y para Mercado
// Pago, aunque el cliente cierre la página, y no se toca ni el chat, ni el
// pago, ni el Apps Script.
//
// El mail del cliente NO está en la planilla: es el que dejó en el chat (paso
// askEmail), guardado con el rastro del anuncio (ver lib/attribution.ts).
//
// Sale por Resend con RESEND_API_KEY (variable de Netlify). El plan gratis da
// 100 mails por día; medido el 29/12/2026, el día con más reservas del último
// mes tuvo 16.

const FROM = "KUNZERA <turnos@kunzera.com>"

const MIN = 60 * 1000
// Si Resend estuvo caído se sigue intentando este tiempo; más tarde ya no.
const MAX_EDAD_MS = 6 * 60 * MIN
const MAX_POR_CORRIDA = 4
// La función programada tiene ~30 s en total y leer la planilla puede llevar 16:
// pasado este tiempo desde que arrancó la corrida no se empieza otro envío.
const ULTIMO_ENVIO_MS = 18 * 1000
// Una falla suelta se arregla sola en la corrida siguiente: a Eze se le avisa
// recién cuando una reserva lleva este tiempo sin su mail.
const AVISAR_DESPUES_MS = 10 * MIN
// Los primeros mails van también con copia oculta a Eze, para ver en un caso
// real que llegan y cómo se ven. Se corta solo.
const COPIAS_DE_PRUEBA = 3

export type EstadoMails = {
  // Desde cuándo se mandan: las reservas anteriores a la primera corrida no
  // reciben nada.
  mailsDesde?: number
  mails?: Record<string, number>
  mailsCopias?: number
}

type ResultadoMail = { ok: true } | { ok: false; motivo: string; direccionInvalida?: boolean }

function escapar(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!)
}

// Solo el primer nombre y solo letras: es lo único del mail que escribe el
// cliente, así nadie puede colar un link reservando con un mail ajeno.
function primerNombre(nombre: unknown): string {
  const n = String(nombre ?? "").trim().split(/\s+/)[0].replace(/[^\p{L}'-]/gu, "").slice(0, 20)
  return n ? n[0].toUpperCase() + n.slice(1).toLowerCase() : ""
}

// "sábado 2 de enero". Fecha completa, no "mañana": el mail se lee otro día.
function diaDelTurno(iso: string): string {
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: TIMEZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
  })
    .format(new Date(iso))
    .replace(",", "")
}

// Links dentro de los textos: [palabra](https://...).
const LINK = /\[([^\]]+)\]\(([^)]+)\)/g
const aTexto = (s: string) => s.replace(LINK, (_, t: string, url: string) => (url.includes(t) ? t : `${t} (${url})`))
const aHtml = (s: string) =>
  escapar(s).replace(LINK, (_, t: string, url: string) => `<a href="${url}" style="color:#ffffff;text-decoration:underline">${t}</a>`)

type Contenido = {
  subject: string
  titulo: string
  bajada: string
  caja?: { dia: string; hora: string; pie: string }
  bloques: { titulo: string; renglones: string[] }[]
}

// Los textos son los del "¡Listo!" del chat (confirmedMessages en
// chatFlow.ts): si cambia una regla ahí, cambiarla también acá.
function contenido(o: Order): Contenido {
  const nombre = primerNombre(o.nombre)
  const titulo = nombre ? `¡Listo, ${nombre}!` : "¡Listo!"

  // Armado de PC no tiene turno: su "turno" es la fecha límite de entrega.
  if (o.plan === "armado") {
    return {
      subject: "Pedido recibido: Armado de PC",
      titulo,
      bajada: "Recibí tu pedido de Armado de PC. No hace falta que me escribas para confirmar.",
      bloques: [
        {
          titulo: "Cómo sigue",
          renglones: [
            "En 24 a 48 hs te mando por WhatsApp qué comprar según tu presupuesto.",
            "La lista se entrega una sola vez, sin ajustes.",
          ],
        },
      ],
    }
  }

  const dia = diaDelTurno(o.turno)
  const hora = `${formatTimeAR(o.turno)} hs`
  const pack = isPack(o.plan) ? `Pack ${PACKS[o.plan].name} · ` : ""
  const pasos = [
    "Descargá AnyDesk en tu PC desde [anydesk.com](https://anydesk.com).",
    "Te escribo al WhatsApp 10 minutos antes de la hora de tu turno.",
  ]
  if (o.plan === "diamante" || o.plan === "formateo") {
    pasos.push("Para la BIOS te hago una videollamada por WhatsApp: enfocás el monitor y la hacemos juntos.")
  }
  return {
    subject: `Turno reservado: ${dia}, ${hora}`,
    titulo,
    bajada: "Tu turno quedó reservado. No hace falta que me escribas para confirmar.",
    caja: { dia: dia[0].toUpperCase() + dia.slice(1), hora, pie: `${pack}hora de Argentina` },
    bloques: [
      { titulo: "Cómo sigue", renglones: pasos },
      {
        titulo: "Si necesitás cambiar el turno",
        renglones: [
          `Se puede una sola vez, avisándome por [WhatsApp](https://wa.me/${WHATSAPP_NUMBER}) con al menos 24 horas de anticipación.`,
        ],
      },
      { titulo: "Soporte", renglones: ["Tenés 10 días de soporte por WhatsApp desde el día de la optimización."] },
    ],
  }
}

// kunzera.com no tiene casilla: lo que respondan a este mail rebota.
const PIE = "Este mail sale solo y no recibe respuestas."

export function armarMailTurno(o: Order): { subject: string; html: string; text: string } {
  const c = contenido(o)
  const numerar = (b: Contenido["bloques"][number]) => b.renglones.length > 1

  const text = [
    c.titulo,
    c.bajada,
    ...(c.caja ? ["", `${c.caja.dia}, ${c.caja.hora}`, c.caja.pie] : []),
    ...c.bloques.flatMap((b) => ["", b.titulo, ...b.renglones.map((r, i) => (numerar(b) ? `${i + 1}. ` : "") + aTexto(r))]),
    "",
    PIE,
    "",
    "KUNZERA",
  ].join("\n")

  // A prueba de Gmail: descarta el estilo del <body>, así que el fondo oscuro
  // va en tablas con bgcolor y cada texto lleva su propio color.
  const fila = (estilo: string, contenidoHtml: string) => `<tr><td style="${estilo}">${contenidoHtml}</td></tr>`
  const caja = c.caja
    ? `<tr><td style="padding:0 12px 4px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="#1a1b1e" style="background:#1a1b1e;border:2px solid #ff2a2a;border-radius:14px;padding:18px 10px">
<div style="font-size:19px;font-weight:bold;color:#ffffff">${escapar(c.caja.dia)}</div>
<div style="font-size:38px;line-height:1.25;font-weight:900;color:#ffffff">${escapar(c.caja.hora)}</div>
<div style="font-size:13px;color:#bbbbbb">${escapar(c.caja.pie)}</div>
</td></tr></table></td></tr>`
    : ""
  const bloques = c.bloques
    .map((b) =>
      [
        fila("padding:20px 12px 4px;font-size:16px;font-weight:bold;color:#ffffff", escapar(b.titulo)),
        ...b.renglones.map((r, i) =>
          fila(
            "padding:3px 12px;font-size:15px;line-height:1.5;color:#dddddd",
            (numerar(b) ? `<span style="color:#ff4d4d;font-weight:bold">${i + 1}.</span> ` : "") + aHtml(r),
          ),
        ),
      ].join("\n"),
    )
    .join("\n")
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark light"><meta name="supported-color-schemes" content="dark light"><title>${escapar(c.subject)}</title></head>
<body style="margin:0;padding:0;background:#08090a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#08090a" style="background:#08090a"><tr><td align="center" style="padding:20px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#08090a" style="max-width:520px;background:#08090a;font-family:Arial,Helvetica,sans-serif">
${fila("padding:4px 12px;font-size:24px;font-weight:900;letter-spacing:1px;color:#ff2a2a", "KUNZERA")}
${fila("padding:16px 12px 4px;font-size:24px;font-weight:bold;color:#ffffff", escapar(c.titulo))}
${fila("padding:0 12px 16px;font-size:15px;line-height:1.5;color:#dddddd", escapar(c.bajada))}
${caja}
${bloques}
${fila("padding:24px 12px 8px;font-size:12px;line-height:1.6;color:#999999", PIE)}
</table></td></tr></table></body></html>`

  return { subject: c.subject, html, text }
}

async function mandar(email: string, o: Order, conCopia: boolean): Promise<ResultadoMail> {
  const key = process.env.RESEND_API_KEY
  if (!key) return { ok: false, motivo: "falta RESEND_API_KEY en Netlify" }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
        // Resend recuerda esta clave 24 horas y no manda dos veces el mismo
        // mail, aunque la corrida se corte antes de anotar que ya salió.
        "Idempotency-Key": `turno-${o.idempotencykey}`,
      },
      body: JSON.stringify({
        from: FROM,
        to: [email],
        ...(conCopia ? { bcc: [BINANCE_EMAIL] } : {}),
        ...armarMailTurno(o),
      }),
      signal: AbortSignal.timeout(6000),
    })
    if (res.ok) return { ok: true }
    const cuerpo = await res.text().catch(() => "")
    // 409 = esa clave ya se usó: el mail ya salió. Salvo que el primer envío siga
    // en curso ("concurrent_idempotent_requests"): ese se reintenta.
    if (res.status === 409 && !cuerpo.includes("concurrent")) return { ok: true }
    const detalle = cuerpo.slice(0, 150)
    // Solo cuando se queja del destinatario ("Invalid `to` field"). Cualquier otro
    // rechazo es un problema nuestro: hay que avisarlo y seguir intentando.
    const direccionInvalida = (res.status === 400 || res.status === 422) && /[`'"]to[`'"]/.test(detalle)
    return { ok: false, motivo: `Resend respondió ${res.status} ${detalle}`, direccionInvalida }
  } catch (err) {
    return { ok: false, motivo: String(err).slice(0, 150) }
  }
}

// Reservas que todavía esperan su mail, las más nuevas primero: si alguna no se
// puede mandar, no traba a las que entran después.
// De cada clave cuenta solo la primera fila de la planilla: la misma reserva
// puede estar dos veces (aviso doble de Mercado Pago), y así una reserva falsa
// con la clave de otra persona no le manda un mail a esa persona. Por lo mismo
// se piden solo letras, números y guiones, como en capture-attribution.mts.
export function reservasParaMail(orders: Order[], estado: EstadoMails, now: number): Order[] {
  const vistas = new Set<string>()
  const esperan = orders.filter((o) => {
    const key = o.idempotencykey
    if (!key || !/^[a-zA-Z0-9-]+$/.test(key) || vistas.has(key) || estado.mails?.[key]) return false
    vistas.add(key)
    const hecha = orderTime(o)
    if (!(hecha >= (estado.mailsDesde ?? now)) || now - hecha > MAX_EDAD_MS) return false
    return o.plan === "armado" || new Date(o.turno).getTime() > now
  })
  return esperan.sort((a, b) => orderTime(b) - orderTime(a))
}

// Nunca rechaza: un problema con el mail no puede frenar el control de
// transferencias, que corre al mismo tiempo.
export async function mandarMailsDeTurno(orders: Order[], estado: EstadoMails, now: number): Promise<void> {
  try {
    estado.mailsDesde ??= now
    estado.mails ??= {}
    let intentos = 0
    for (const o of reservasParaMail(orders, estado, now)) {
      if (intentos >= MAX_POR_CORRIDA || Date.now() - now > ULTIMO_ENVIO_MS) return
      const key = o.idempotencykey as string
      const email = (await getAttribution(key))?.email
      if (!email) continue

      const copias = estado.mailsCopias ?? 0
      const conCopia = copias < COPIAS_DE_PRUEBA
      intentos++
      const r = await mandar(email, o, conCopia)
      if (r.ok) {
        estado.mails[key] = now
        if (conCopia) estado.mailsCopias = copias + 1
        continue
      }
      console.error("[turnoMail] no salió el mail:", key, r.motivo)
      if (r.direccionInvalida) {
        estado.mails[key] = now
        await notifyDiscord(
          `mail-turno-${key}`,
          `✉️ **${o.nombre}** dejó un mail mal escrito: no le llegó la confirmación del turno. La reserva está bien.`,
        )
      } else if (now - orderTime(o) > AVISAR_DESPUES_MS) {
        // Una vez por día: es el servicio el que falla, no esta reserva.
        await notifyDiscord(
          `mail-turno-${todayInArgentina()}`,
          `❗ No está saliendo el mail de confirmación de turno (por ejemplo, el de **${o.nombre}**). La reserva está bien. Sigo intentando cada 2 minutos.\n${r.motivo}`,
        )
      }
    }
  } catch (err) {
    console.error("[turnoMail] error general:", err)
  }
}
