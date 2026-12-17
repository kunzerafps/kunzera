import type { Context } from "@netlify/functions"
import { LICENCIA_PC, esEmailValido, esRefValida, totalLicenciaPc } from "../../src/lib/licencia"

// 17/12: compra de la licencia de KUNZERA PC. Crea la preferencia de Mercado Pago y
// devuelve el link de pago. No crea nada más: el código recién sale cuando MP confirma
// el pago (licencia-webhook / licencia-estado). Solo lo llama el propio front (same-origin).
export default async (req: Request, _ctx: Context): Promise<Response> => {
  const headers = { "Cache-Control": "no-store" }
  if (req.method !== "POST") return Response.json({ ok: false, error: "method_not_allowed" }, { status: 405, headers })
  if (LICENCIA_PC.precio <= 0) return Response.json({ ok: false, error: "precio_sin_definir" }, { status: 503, headers })

  const accessToken = process.env.MP_ACCESS_TOKEN
  if (!accessToken) return Response.json({ ok: false, error: "mp_not_configured" }, { status: 500, headers })

  let body: { email?: unknown; ref?: unknown }
  try {
    body = (await req.json()) as typeof body
  } catch {
    return Response.json({ ok: false, error: "invalid_json" }, { status: 400, headers })
  }
  if (!esEmailValido(body?.email)) return Response.json({ ok: false, error: "email_invalido" }, { status: 400, headers })
  if (!esRefValida(body?.ref)) return Response.json({ ok: false, error: "ref_invalida" }, { status: 400, headers })

  const email = (body.email as string).trim()
  const ref = body.ref as string
  const origin = new URL(req.url).origin
  const volver = `${origin}/programa?ref=${encodeURIComponent(ref)}`

  const preference = {
    items: [
      {
        title: `${LICENCIA_PC.nombre} - Licencia ${LICENCIA_PC.dias} días`,
        quantity: 1,
        unit_price: totalLicenciaPc(),
        currency_id: "ARS",
      },
    ],
    payer: { email },
    // Sin "turno" a propósito: si la cuenta tiene un webhook general apuntando a
    // mp-webhook (reservas), ese ignora todo pago sin nombre+turno.
    metadata: { tipo: "licencia_pc", email },
    external_reference: ref,
    back_urls: { success: `${volver}&mp=success`, pending: `${volver}&mp=pending`, failure: `${volver}&mp=failure` },
    auto_return: "approved",
    notification_url: `${origin}/api/licencia-webhook`,
    statement_descriptor: "KUNZERA",
    payment_methods: { excluded_payment_types: [{ id: "ticket" }] },
  }

  const mpRes = await fetch("https://api.mercadopago.com/checkout/preferences", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}`, "X-Idempotency-Key": ref },
    body: JSON.stringify(preference),
  })
  if (!mpRes.ok) {
    console.error("[licencia-pago] error de Mercado Pago:", mpRes.status, await mpRes.text().catch(() => ""))
    return Response.json({ ok: false, error: "mp_api_error" }, { status: 502, headers })
  }
  const data = (await mpRes.json()) as { init_point?: string }
  return Response.json({ ok: true, init_point: data.init_point }, { headers })
}

export const config = { path: "/api/licencia-pago" }
