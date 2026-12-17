import { DESCARGA_PC, LICENCIA_PC } from "../../../src/lib/licencia"

// 17/12: mail con el código de licencia, por Resend (https://resend.com, plan gratis:
// 100 mails/día, 3.000/mes). Necesita:
//   RESEND_API_KEY  -> la clave de Resend (Secret en Netlify)
//   MAIL_FROM       -> opcional, ej "KUNZERA <licencias@kunzera.com>" (el dominio tiene que
//                      estar verificado en Resend: se agregan unos registros DNS una vez)
// Sin RESEND_API_KEY no manda nada y devuelve "sin_configurar" (el código igual se ve en
// pantalla y llega a Discord).

const FROM_DEFECTO = "KUNZERA <licencias@kunzera.com>"

function escapar(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!)
}

export function armarMail(codigo: string, origen: string): { subject: string; html: string; text: string } {
  const descarga = DESCARGA_PC ? (DESCARGA_PC.startsWith("http") ? DESCARGA_PC : origen + DESCARGA_PC) : ""
  const c = escapar(codigo)
  const subject = `Tu código de ${LICENCIA_PC.nombre}`
  const pasos = [
    descarga ? `Descargá KUNZERA PC: ${descarga}` : "Descargá KUNZERA PC desde kunzera.com/programa",
    "Descomprimilo en C:\\KUNZERA (no en el Escritorio ni en Documentos si usás OneDrive).",
    "Abrí KUNZERA_Protegido.exe y pegá tu código.",
    `Dura ${LICENCIA_PC.dias} días desde que lo activás, en 1 sola PC.`,
  ]
  const text = [`¡Gracias por tu compra!`, ``, `Tu código: ${codigo}`, ``, ...pasos.map((p, i) => `${i + 1}. ${p}`), ``, `KUNZERA`].join("\n")
  const html = `<!doctype html><html><body style="margin:0;background:#08090a;font-family:Arial,Helvetica,sans-serif;color:#ffffff">
<div style="max-width:520px;margin:0 auto;padding:32px 24px">
  <div style="font-size:26px;font-weight:900;letter-spacing:1px;color:#ff2a2a">KUNZERA</div>
  <h1 style="font-size:22px;margin:24px 0 8px">¡Gracias por tu compra!</h1>
  <p style="color:#bbbbbb;margin:0 0 20px">Este es tu código de licencia de ${escapar(LICENCIA_PC.nombre)}:</p>
  <div style="background:#141517;border:1px solid #ff2a2a;border-radius:12px;padding:18px;text-align:center;font-family:Consolas,monospace;font-size:22px;letter-spacing:2px">${c}</div>
  <ol style="color:#dddddd;line-height:1.7;padding-left:20px;margin:24px 0">
    ${pasos.map((p) => `<li>${escapar(p)}</li>`).join("")}
  </ol>
  ${descarga ? `<a href="${escapar(descarga)}" style="display:inline-block;background:#c50c0c;color:#ffffff;text-decoration:none;padding:14px 22px;border-radius:10px;font-weight:bold">Descargar KUNZERA PC</a>` : ""}
  <p style="color:#777777;font-size:12px;margin-top:32px">Guardá este mail: es tu comprobante del código.</p>
</div></body></html>`
  return { subject, html, text }
}

export async function mandarMailLicencia(
  email: string,
  codigo: string,
  origen: string,
  idempotencia: string,
): Promise<{ ok: true } | { ok: false; motivo: string }> {
  const key = process.env.RESEND_API_KEY
  if (!key) return { ok: false, motivo: "sin_configurar" }
  if (!email.includes("@")) return { ok: false, motivo: "sin_email" }
  const { subject, html, text } = armarMail(codigo, origen)
  const controller = new AbortController()
  const t = setTimeout(() => controller.abort(), 6000)
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
        // Resend no manda dos veces el mismo mail con la misma clave (aviso repetido de MP).
        "Idempotency-Key": idempotencia,
      },
      body: JSON.stringify({ from: process.env.MAIL_FROM || FROM_DEFECTO, to: [email], subject, html, text }),
      signal: controller.signal,
    })
    if (res.ok) return { ok: true }
    return { ok: false, motivo: `Resend HTTP ${res.status} ${(await res.text().catch(() => "")).slice(0, 200)}` }
  } catch (err) {
    return { ok: false, motivo: `Resend: ${String(err)}` }
  } finally {
    clearTimeout(t)
  }
}
