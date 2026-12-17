import type { Context } from "@netlify/functions"
import { esRefValida } from "../../src/lib/licencia"
import { buscarPagoPorRef, leerLicencia, procesarPagoLicencia } from "./lib/licenciaVenta"

// 17/12: la página /programa pregunta acá (cada pocos segundos) si el código ya está.
// Si el aviso de Mercado Pago todavía no llegó, busca el pago por la referencia y lo
// procesa ella misma (mismo camino idempotente que el webhook). La ref es aleatoria y
// solo la conoce el navegador que compró.
export default async (req: Request, _ctx: Context): Promise<Response> => {
  const headers = { "Cache-Control": "no-store" }
  const ref = new URL(req.url).searchParams.get("ref")
  if (!esRefValida(ref)) return Response.json({ estado: "invalida" }, { status: 400, headers })

  const guardada = await leerLicencia(ref)
  if (guardada) return Response.json({ estado: "lista", codigo: guardada.codigo }, { headers })

  const accessToken = process.env.MP_ACCESS_TOKEN
  if (!accessToken) return Response.json({ estado: "pendiente" }, { headers })

  try {
    const pago = await buscarPagoPorRef(ref, accessToken)
    if (!pago) return Response.json({ estado: "pendiente" }, { headers })
    if (pago.status === "rejected" || pago.status === "cancelled") return Response.json({ estado: "rechazado" }, { headers })
    const r = await procesarPagoLicencia(pago, new URL(req.url).origin)
    if (r.estado === "lista") return Response.json({ estado: "lista", codigo: r.codigo }, { headers })
    if (r.estado === "error") return Response.json({ estado: "demora" }, { headers })
  } catch (err) {
    console.error("[licencia-estado] error:", err)
  }
  return Response.json({ estado: "pendiente" }, { headers })
}

export const config = { path: "/api/licencia-estado" }
