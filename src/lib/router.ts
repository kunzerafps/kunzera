import { useEffect, useSyncExternalStore } from "react"
import { mandarPageViewDeCambioDePagina } from "./pageView"
import { PAGINAS, rutaDe, type Pagina } from "./paginas"

// La lista de páginas vive en paginas.ts (sin React: también la usa el
// servidor). Se reexporta para que todo lo demás la siga importando de acá.
export { ALIAS, PAGINAS, rutaDe, type Pagina } from "./paginas"

// Páginas de la web: cada título del menú es una página aparte, con su propia
// dirección (pedido de Eze, 18/12/2026: "cada título, otra sección aparte").
// El menú es el que propuso un amigo de Eze: la opción B, que Eze pidió
// respetar el 18/12/2026 (antes se había armado la A, con "Quién soy").
// "Analizá tu PC" (hasta el 20/12/2026 se llamó "Programa") es el Analizador
// gratis; el Armado de PC tiene su página.
// Sigue siendo una sola app: Netlify ya devuelve index.html para cualquier
// ruta (SPA fallback en netlify.toml), así que pasar de una página a otra no
// recarga nada; solo cambia la dirección y lo que se muestra.
//
// Meta: cada cambio de página manda su PageView desde acá (irA y atrás/
// adelante), con la dirección de la página nueva, así se pueden armar
// públicos por página (p. ej. "vio /planes y no compró"). Sale por las dos
// vías con el mismo eventID (pageView.ts): el píxel del navegador y una copia
// desde el servidor, así Meta los cuenta como uno solo y le llega igual
// cuando un bloqueador o Safari frenan el píxel. Hasta el 20/12/2026 los
// mandaba el píxel solo, en cada history.pushState/replaceState: sin eventID,
// sin copia del servidor y también cuando la web solo limpia la dirección
// (/reservar → /, la vuelta de Mercado Pago), que no es una visita nueva. Eso
// ahora está apagado en index.html (fbq.disablePushState = true; lo verifiqué
// en el código del píxel, fbevents.js). La primera carga la sigue mandando
// index.html, con su copia en useServerPageView.

export function tituloDePestana(ruta: Pagina): string {
  return PAGINAS.find((p) => p.ruta === ruta)?.pestana ?? PAGINAS[0].pestana
}

// Va ANTES de cambiar la dirección: así el PageView de la página nueva ya
// sale con su título.
function ponerTituloDePestana(ruta: Pagina): void {
  if (typeof document !== "undefined") document.title = tituloDePestana(ruta)
}

const CAMBIO_DE_PAGINA = "kz:pagina"

// Lo que no es una página (/reservar, /foo...) muestra Inicio, como siempre.
export function paginaActual(): Pagina {
  if (typeof window === "undefined") return "/"
  return rutaDe(window.location.pathname) ?? "/"
}

// La página que Meta ya tiene contada: la primera la cuenta index.html al
// cargar; después, cada cambio de página.
let paginaContada: Pagina = paginaActual()

function contarVista(ruta: Pagina): void {
  paginaContada = ruta
  mandarPageViewDeCambioDePagina()
}

// Atrás/adelante del navegador: cuenta la página a la que volvió, si es otra
// (un #ancla no es una visita nueva).
export function contarVistaAlVolver(): void {
  const actual = paginaActual()
  if (actual !== paginaContada) contarVista(actual)
}

// Una sola vez en toda la app (App.tsx): usePagina está en varios componentes
// y cada uno contaría la misma vuelta.
export function useContarVistasAlVolver(): void {
  useEffect(() => {
    window.addEventListener("popstate", contarVistaAlVolver)
    return () => window.removeEventListener("popstate", contarVistaAlVolver)
  }, [])
}

// Avisa que la dirección cambió por código: history.replaceState no dispara
// ningún evento. Lo usa deeplink.ts cuando limpia /reservar/<pack>: eso no es
// una visita nueva (no manda PageView); la página que queda pasa a ser la
// contada.
export function avisarCambioDePagina(): void {
  paginaContada = paginaActual()
  window.dispatchEvent(new Event(CAMBIO_DE_PAGINA))
}

export function irA(ruta: Pagina): void {
  if (ruta === paginaActual()) {
    window.scrollTo({ top: 0, behavior: "smooth" })
    return
  }
  ponerTituloDePestana(ruta)
  window.history.pushState(null, "", ruta)
  contarVista(ruta)
  avisarCambioDePagina()
  window.scrollTo(0, 0)
}

// Todos los componentes que dependen de la página se enteran JUNTOS
// (19/12/2026). Antes cada uno escuchaba "Atrás" por su cuenta: el navegador
// los avisa de a uno y React los dibujaba por separado, así que la barra de
// abajo buscaba la portada antes de que apareciera el Inicio y quedaba fija.
const avisos = new Set<() => void>()

function avisarATodos(): void {
  avisos.forEach((aviso) => aviso())
}

function alVolver(): void {
  avisarATodos()
  // Atrás/adelante del navegador: la página nueva arranca desde arriba.
  window.scrollTo(0, 0)
}

function suscribir(aviso: () => void): () => void {
  if (avisos.size === 0) {
    window.addEventListener(CAMBIO_DE_PAGINA, avisarATodos)
    window.addEventListener("popstate", alVolver)
  }
  avisos.add(aviso)
  return () => {
    avisos.delete(aviso)
    if (avisos.size === 0) {
      window.removeEventListener(CAMBIO_DE_PAGINA, avisarATodos)
      window.removeEventListener("popstate", alVolver)
    }
  }
}

export function usePagina(): Pagina {
  const pagina = useSyncExternalStore(suscribir, paginaActual)
  // Al entrar directo (kunzera.com/planes) y con atrás/adelante.
  useEffect(() => {
    ponerTituloDePestana(pagina)
  }, [pagina])
  return pagina
}

// Los <a href="/planes"> de toda la web cambian de página sin recargar.
// Ctrl/clic del medio siguen abriendo otra pestaña, y lo que no es una
// página (/analizador, /privacidad.html, links externos) navega normal.
export function useLinksInternos(): void {
  useEffect(() => {
    const alTocar = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0) return
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = (e.target as Element | null)?.closest?.("a")
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return
      const href = a.getAttribute("href") || ""
      if (!href.startsWith("/") || href.startsWith("//")) return
      const ruta = rutaDe(href)
      if (!ruta) return
      e.preventDefault()
      irA(ruta)
    }
    document.addEventListener("click", alTocar)
    return () => document.removeEventListener("click", alTocar)
  }, [])
}
