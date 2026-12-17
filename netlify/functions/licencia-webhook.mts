import type { Context } from "@netlify/functions"
import { procesarPagoLicencia, type PagoMp } from "./lib/licenciaVenta"
import { notifyDiscord } from "./lib/discordAlert"

// 17/12: aviso de Mercado Pago para las compras de licencia (notification_url de
// licencia-pago). Separado de mp-webhook (reservas) a propósito: no toca nada de ese
// flujo. Nunca confía en el aviso: vuelve a pedir el pago a la API de MP.
async function getPaymentId(req: Request): Promise<string | null> {
  const url = new URL(req.url)
  const topic = url.searchParams.get("topic") || url.searchParams.get("type")
  const fromQuery = url.searchParams.get("data.id") || url.searchParams.get("id")
  if (fromQuery) return !topic || topic === "payment" ? fromQuery : null
  if (req.method === "POST") {
    try {
      const body = (await req.json()) as { type?: unknown; data?: { id?: unknown } }
      const t = typeof body?.type === "string" ? body.type : null
      if (body?.data?.id) return !t || t === "payment" ? String(body.data.id) : null
    } catch {
      // body vacío o no JSON
    }
  }
  return null
}

export default async (req: Request, _ctx: Context): Promise<Response> => {
  const accessToken = process.env.MP_ACCESS_TOKEN
  const paymentId = await getPaymentId(req)
  if (!accessToken || !paymentId || !/^\d{1,20}$/.test(paymentId)) return new Response(null, { status: 200 })

  try {
    const res = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
    if (!res.ok) {
      await notifyDiscord(`licencia-webhook-${paymentId}`, `⚠️ **No se pudo leer un pago de licencia en Mercado Pago** (pago ${paymentId}, HTTP ${res.status}). Revisarlo a mano.`)
      return new Response(null, { status: 200 })
    }
    await procesarPagoLicencia((await res.json()) as PagoMp, new URL(req.url).origin)
  } catch (err) {
    console.error("[licencia-webhook] error:", err)
  }
  // Siempre 200: si no, Mercado Pago reintenta sin fin.
  return new Response(null, { status: 200 })
}

export const config = { path: "/api/licencia-webhook" }
