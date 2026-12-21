import { useEffect } from "react"
import { mandarCopiaDelPageView } from "../lib/pageView"
import { isStaffSession } from "../lib/pixel"

// Manda a Meta, desde el servidor, el mismo PageView que index.html ya
// manda desde el navegador — comparten eventID (generado ahí, guardado en
// window.__kunzeraPvId) para que Meta los trate como un solo evento
// deduplicado, no como dos visitas.
//
// El único guard contra el doble-mount que hace React StrictMode en
// desarrollo es el setTimeout/clearTimeout de abajo (el primer timer se
// cancela en el cleanup, sobrevive el del segundo mount) — a propósito NO
// hay un flag de módulo tipo "alreadySent" además de eso: con StrictMode
// el flag quedaba en true ANTES de que el segundo mount (el real) llegara
// a armar su propio timer, así que el fetch terminaba sin dispararse
// nunca en desarrollo (bug real, encontrado en review).
export function useServerPageView(): void {
  useEffect(() => {
    // Sesión interna (panel de admin / dispositivo del equipo): no mandar el
    // PageView server-side. El de index.html tampoco se dispara en ese caso
    // (misma lógica, duplicada allá). Ver isStaffSession.
    if (isStaffSession()) return
    const pvId = (window as unknown as { __kunzeraPvId?: string }).__kunzeraPvId
    if (!pvId) return

    // La página en la que entró, tomada ya: es la del PageView del navegador.
    // (Este efecto corre antes que el de deeplink.ts, que puede limpiar
    // /reservar/<pack> a "/": useServerPageView va primero en App.)
    const path = window.location.pathname

    // Pequeña espera: fbevents.js carga async y recién cuando termina pone
    // la cookie _fbp. Si a los 400ms todavía no está, se manda igual sin
    // fbp — degrada el matching, no bloquea el evento (ver
    // metaCapiPageView.ts, mismo criterio de "mejor esfuerzo" que Purchase
    // usa para fbp/fbc). El envío (con keepalive) está en pageView.ts.
    const timer = setTimeout(() => {
      mandarCopiaDelPageView(pvId, path)
    }, 400)

    return () => clearTimeout(timer)
  }, [])
}
