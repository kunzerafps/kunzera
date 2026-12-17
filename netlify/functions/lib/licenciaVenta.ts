import { getStore } from "@netlify/blobs"
import { LICENCIA_PC, esRefValida, totalLicenciaPc } from "../../../src/lib/licencia"
import { notifyDiscord } from "./discordAlert"
import { mandarMailLicencia } from "./licenciaMail"

// Venta automática de la licencia de KUNZERA PC (17/12). Flujo:
//   1. /api/licencia-pago crea la preferencia de Mercado Pago (ref "LIC-...").
//   2. Cuando MP aprueba el pago, /api/licencia-webhook (o /api/licencia-estado, que
//      pregunta él mismo a MP si el aviso todavía no llegó) llama a procesarPagoLicencia.
//   3. procesarPagoLicencia le pide el código al servidor de licencias (Worker /emitir),
//      lo guarda acá por ref y avisa a Discord. El navegador lo muestra en /programa.
// Idempotente en las dos puntas: este store por ref y el Worker por ref (mismo pago =
// mismo código, aunque MP avise dos veces o el webhook y la página lleguen juntos).

export const LICENCIAS_STORE = "licencias-web"
const LICENCIAS_URL_DEFECTO = "https://kunzera-licencias.ezepalmero.workers.dev"

export type LicenciaGuardada = { codigo: string; email: string; paymentId: string; fecha: string; mailEnviado?: boolean }

export type PagoMp = {
  id?: number | string
  status?: string
  external_reference?: string
  transaction_amount?: number
  currency_id?: string
  metadata?: { tipo?: string; email?: string }
}

export type ResultadoLicencia =
  | { estado: "lista"; codigo: string }
  | { estado: "pendiente" }
  | { estado: "no_es_licencia" }
  | { estado: "error"; motivo: string }

export async function leerLicencia(ref: string): Promise<LicenciaGuardada | null> {
  try {
    return ((await getStore(LICENCIAS_STORE).get(ref, { type: "json", consistency: "strong" })) as LicenciaGuardada | null) ?? null
  } catch {
    return null
  }
}

export function esPagoDeLicencia(p: PagoMp): boolean {
  return p.metadata?.tipo === "licencia_pc" && esRefValida(p.external_reference)
}

async function pedirCodigo(ref: string, email: string): Promise<{ ok: true; codigo: string } | { ok: false; motivo: string }> {
  const token = process.env.LICENCIAS_EMITIR_TOKEN
  if (!token) return { ok: false, motivo: "falta LICENCIAS_EMITIR_TOKEN" }
  const base = (process.env.LICENCIAS_URL || LICENCIAS_URL_DEFECTO).replace(/\/+$/, "")
  const controller = new AbortController()
  const t = setTimeout(() => controller.abort(), 6000)
  try {
    const res = await fetch(`${base}/emitir`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ ref, producto: "pc", dias: LICENCIA_PC.dias, cliente: email, nota: `Web ${ref}` }),
      signal: controller.signal,
    })
    const data = (await res.json().catch(() => null)) as { ok?: boolean; licenseKey?: string; error?: string } | null
    if (res.ok && data?.ok && typeof data.licenseKey === "string") return { ok: true, codigo: data.licenseKey }
    return { ok: false, motivo: `servidor de licencias HTTP ${res.status} ${data?.error ?? ""}`.trim() }
  } catch (err) {
    return { ok: false, motivo: `servidor de licencias: ${String(err)}` }
  } finally {
    clearTimeout(t)
  }
}

// Manda el mail y lo anota. Si falla, avisa a Discord (una vez) para reenviarlo a mano; un
// aviso posterior de MP o la página del cliente lo reintentan mientras no quede anotado.
async function mailYAnotar(ref: string, registro: LicenciaGuardada, origen: string): Promise<void> {
  const m = await mandarMailLicencia(registro.email, registro.codigo, origen, `licencia/${ref}`)
  if (m.ok) {
    try {
      await getStore(LICENCIAS_STORE).setJSON(ref, { ...registro, mailEnviado: true })
    } catch (err) {
      console.error("[licenciaVenta] no se pudo anotar el mail enviado:", err)
    }
    return
  }
  if (m.motivo === "sin_configurar") return
  await notifyDiscord(
    `licencia-mail-${ref}`,
    `⚠️ **No se pudo mandar el mail con el código** a ${registro.email || "-"} (código ${registro.codigo}). Mandáselo a mano.\n${m.motivo}`,
  )
}

export async function procesarPagoLicencia(p: PagoMp, origen = "https://kunzera.com"): Promise<ResultadoLicencia> {
  if (!esPagoDeLicencia(p)) return { estado: "no_es_licencia" }
  const ref = p.external_reference as string
  const paymentId = String(p.id ?? "")

  const guardada = await leerLicencia(ref)
  if (guardada) {
    if (!guardada.mailEnviado) await mailYAnotar(ref, guardada, origen)
    return { estado: "lista", codigo: guardada.codigo }
  }

  if (p.status !== "approved") return { estado: "pendiente" }

  // Nunca confiar en el aviso: lo cobrado tiene que ser el total actual (base + comisión MP), en pesos.
  if (p.currency_id !== "ARS" || !(Number(p.transaction_amount) >= totalLicenciaPc()) || totalLicenciaPc() <= 0) {
    await notifyDiscord(
      `licencia-monto-${paymentId}`,
      `⚠️ **Pago de licencia con monto raro** (pago ${paymentId}, ${p.transaction_amount} ${p.currency_id}). No se emitió código. Revisar a mano.`,
    )
    return { estado: "error", motivo: "monto" }
  }

  const email = typeof p.metadata?.email === "string" ? p.metadata.email.slice(0, 120) : ""
  const r = await pedirCodigo(ref, email)
  if (!r.ok) {
    await notifyDiscord(
      `licencia-fallo-${ref}`,
      [
        "⚠️ **Licencia pagada pero no se pudo crear el código**",
        `Email: ${email || "-"} — pago ${paymentId}`,
        `Motivo: ${r.motivo}`,
        "Se reintenta solo (aviso de Mercado Pago / la página del cliente). Si no, crearla a mano en el panel de licencias.",
      ].join("\n"),
    )
    return { estado: "error", motivo: r.motivo }
  }

  const registro: LicenciaGuardada = { codigo: r.codigo, email, paymentId, fecha: new Date().toISOString() }
  try {
    await getStore(LICENCIAS_STORE).setJSON(ref, registro)
  } catch (err) {
    // No es grave: el Worker es idempotente por ref, el próximo intento recupera el mismo código.
    console.error("[licenciaVenta] no se pudo guardar el código:", err)
  }
  await notifyDiscord(
    `licencia-vendida-${ref}`,
    [`🔑 **Licencia KUNZERA PC vendida por la web**`, `Email: ${email || "-"}`, `Código: ${r.codigo}`, `Pago MP: ${paymentId}`].join("\n"),
  )
  await mailYAnotar(ref, registro, origen)
  return { estado: "lista", codigo: r.codigo }
}

// Busca el pago en Mercado Pago por la referencia (para cuando el aviso del webhook
// todavía no llegó). Devuelve el más relevante: aprobado si hay alguno, si no el último.
export async function buscarPagoPorRef(ref: string, accessToken: string): Promise<PagoMp | null> {
  const url = `https://api.mercadopago.com/v1/payments/search?external_reference=${encodeURIComponent(ref)}&sort=date_created&criteria=desc`
  const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } })
  if (!res.ok) return null
  const data = (await res.json().catch(() => null)) as { results?: PagoMp[] } | null
  const pagos = data?.results ?? []
  return pagos.find((x) => x.status === "approved") ?? pagos[0] ?? null
}
