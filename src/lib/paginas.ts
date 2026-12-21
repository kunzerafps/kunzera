// Las páginas de la web (una por título del menú) y qué dirección muestra
// cada una. Va aparte de router.ts (que usa React) para que también lo use el
// servidor: la copia server-side del PageView (capi-pageview.mts) le pasa a
// Meta la dirección de la página solo si es una de estas.

export type Pagina = "/" | "/planes" | "/arma-tu-pc" | "/analiza-tu-pc" | "/como-trabajo" | "/resenas" | "/faq"

// titulo = cómo se llama en el menú. pestana = el título de la pestaña del
// navegador, que es también el que muestra Google. Antes las 7 se llamaban
// igual (propuesta 7, 20/12/2026). Inicio queda con el de index.html.
export const PAGINAS: ReadonlyArray<{ ruta: Pagina; titulo: string; pestana: string }> = [
  { ruta: "/", titulo: "Inicio", pestana: "Kunzera · Optimización de PC gamer remota" },
  { ruta: "/planes", titulo: "Planes", pestana: "Planes y precios · Kunzera" },
  { ruta: "/arma-tu-pc", titulo: "Armá tu PC", pestana: "Armá tu PC · Kunzera" },
  { ruta: "/analiza-tu-pc", titulo: "Analizá tu PC", pestana: "Analizá tu PC gratis · Kunzera" },
  { ruta: "/como-trabajo", titulo: "Cómo hago mi trabajo", pestana: "Cómo hago mi trabajo · Kunzera" },
  { ruta: "/resenas", titulo: "Reseñas", pestana: "Reseñas · Kunzera" },
  { ruta: "/faq", titulo: "FAQ", pestana: "Preguntas frecuentes · Kunzera" },
]

// Links de los anuncios que ya apuntaban a los precios (kunzera.com/packs y
// sus alias, ver deeplink.ts): ahora muestran la página de Planes.
// index.html tiene una copia de esta tabla: con ella cambia la dirección a la
// de la página ANTES del primer PageView, así Meta cuenta esa visita con la
// dirección real. Si se toca acá, tocarla también allá (un test,
// netlify/functions/test/index-html.test.ts, chequea que sean iguales).
export const ALIAS: Readonly<Record<string, Pagina>> = {
  packs: "/planes",
  precios: "/planes",
  pricing: "/planes",
  plan: "/planes",
  // Sin "programa" (19/12/2026): esa dirección queda libre para otra página.
}

// Qué página corresponde a una dirección ("/planes", "/PACKS/", "/packs/oro",
// "/planes?utm_source=meta"...). Se mira solo el primer tramo. null = no es
// una página de la web (p. ej. /analizador o /privacidad.html: esos los
// resuelve Netlify).
export function rutaDe(path: string): Pagina | null {
  const primero = path.split(/[?#]/)[0].split("/").filter(Boolean)[0]?.toLowerCase()
  if (!primero) return "/"
  const pagina = PAGINAS.find((p) => p.ruta === "/" + primero)
  if (pagina) return pagina.ruta
  // hasOwnProperty: que /constructor o /toString no cuenten como alias.
  return Object.prototype.hasOwnProperty.call(ALIAS, primero) ? ALIAS[primero] : null
}
