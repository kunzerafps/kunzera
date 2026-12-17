import { mpTotal } from "./pricing"

// Venta del programa KUNZERA PC (licencia mensual) desde la web — 17/12.
// Lo usan la página /programa y las funciones licencia-*.mts. El precio vive SOLO acá.

export const LICENCIA_PC = {
  nombre: "KUNZERA PC",
  // Precio base (Eze 17/12: $50.000 por mes). Con 0 la compra queda apagada.
  precio: 50000,
  dias: 30,
} as const

// Lo que se cobra de verdad por Mercado Pago: base + comisión (Eze: "suma la comisión"),
// misma cuenta que las reservas (src/lib/pricing.ts). Front y servidor usan esta función.
export function totalLicenciaPc(): number {
  return LICENCIA_PC.precio > 0 ? mpTotal(LICENCIA_PC.precio) : 0
}

// Link público de descarga del zip. El programa no sirve sin un código de licencia
// (el contenido viaja cifrado), así que el zip puede ser público. /descargar-pc es una
// redirección de netlify.toml al zip en GitHub Releases (repo kunzerafps/kunzera-pc,
// archivo KUNZERA-PC.zip, siempre la última versión). Vacío = no muestra descarga.
export const DESCARGA_PC = "/descargar-pc"

// Referencia de la compra: "LIC-" + id aleatorio. La genera el navegador al tocar
// "Comprar"; viaja a Mercado Pago como external_reference y vuelve en la URL.
export const REF_REGEX = /^LIC-[A-Za-z0-9-]{8,64}$/

export function esRefValida(ref: unknown): ref is string {
  return typeof ref === "string" && REF_REGEX.test(ref)
}

export function esEmailValido(email: unknown): email is string {
  return typeof email === "string" && email.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())
}
