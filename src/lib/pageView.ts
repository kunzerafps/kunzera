// PageView de Meta por las dos vías: el píxel del navegador y una copia desde
// el servidor (/api/capi-pageview), con el mismo eventID para que Meta los
// cuente como UNA visita. La copia hace que la visita le llegue igual cuando
// un bloqueador de anuncios o Safari frenan el píxel, y lleva la IP real.
//   - Primera carga: el del navegador lo manda index.html; la copia,
//     useServerPageView.
//   - Cambio de página sin recargar (menú, links, atrás/adelante): los dos
//     desde acá (lo llama router.ts).
// Nada de esto puede frenar la navegación: si algo falla, se sigue igual.
import { getFbc, getFbp } from "./cookies"
import { randomId } from "./crypto"
import { isStaffSession, trackPixelEvent } from "./pixel"
import { getVisitorId } from "./visitorId"

// Copia server-side de un PageView que el navegador ya mandó con `eventId`.
// `path`: la página de ese PageView (solo el camino, sin ?utm...). El
// servidor se la pasa a Meta como dirección del evento si es una página de la
// web (ver capi-pageview.mts).
export function mandarCopiaDelPageView(eventId: string, path: string): void {
  try {
    void fetch("/api/capi-pageview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventId,
        fbp: getFbp(),
        fbc: getFbc(),
        // ID propio del navegador (external_id) — es lo que le deja a Meta
        // unir esta visita con una compra posterior aunque se pierda la
        // cookie del píxel en el medio.
        externalId: getVisitorId(),
        path,
      }),
      // CLAVE. Sin esto el navegador MATA el pedido si la página se
      // descarga antes de que termine, y acá eso pasa todo el tiempo: el
      // envío de la primera carga arranca recién a los 400ms (esperando la
      // cookie _fbp) y mucha gente que llega de un anuncio rebota o toca un
      // link antes.
      //
      // Se nota en los datos de Meta: la geo del PageView (que solo puede
      // venir de esta copia server-side) llegaba al ~30%, mientras que en
      // ViewContent —mismo origen de geo, pero disparado cuando la persona
      // ya está navegando— llega al 96%. El PageView del navegador sí
      // salía siempre, así que la visita se contaba igual: lo que faltaba
      // era la mitad rica del dato (IP real, geo, resistencia a
      // bloqueadores), justo en el tráfico pago.
      keepalive: true,
    }).catch(() => {})
  } catch {
    // sin fetch o sin cookies: queda solo el del navegador
  }
}

// PageView de un cambio de página sin recargar. Sesión del equipo: nada (igual
// que el de index.html, ver isStaffSession).
export function mandarPageViewDeCambioDePagina(): void {
  try {
    if (isStaffSession()) return
    const eventId = randomId()
    try {
      trackPixelEvent("PageView", {}, eventId)
    } catch {
      // el píxel falló: igual va la copia del servidor
    }
    mandarCopiaDelPageView(eventId, window.location.pathname)
  } catch {
    // nunca frena el cambio de página
  }
}
