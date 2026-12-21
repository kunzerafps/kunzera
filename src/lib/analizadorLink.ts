// Links de descarga del KUNZERA Analizador con la marca de la visita, para
// que la descarga le llegue a Meta (la avisa el servidor:
// netlify/functions/analizador.mts).
import { isStaffSession } from "./pixel"
import { getVisitorId } from "./visitorId"

export const ANALIZADOR_URL = "https://kunzera.com/analizador"

// v = el id de este navegador (el mismo external_id que llevan los demás
// eventos): así Meta une la descarga con la persona que vio el anuncio,
// aunque la baje en otra compu con el link que se mandó desde el celular.
// o=cel: el link salió del celular. s=1: es del equipo y no se cuenta (igual
// que los demás eventos, ver isStaffSession).
export function linkDelAnalizador(base: string, desdeCelular = false): string {
  const q = new URLSearchParams()
  if (isStaffSession()) {
    q.set("s", "1")
  } else {
    const vid = getVisitorId()
    if (vid) q.set("v", vid)
    if (desdeCelular) q.set("o", "cel")
  }
  const qs = q.toString()
  return qs ? `${base}?${qs}` : base
}
