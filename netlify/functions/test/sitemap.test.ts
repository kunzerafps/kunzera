import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { PAGINAS } from "../../../src/lib/paginas"

// El sitemap (lo que se le pasa a Google) tiene que listar las mismas páginas
// que el menú. Hasta el 19/12/2026 tenía solo el Inicio.
describe("public/sitemap.xml", () => {
  const xml = readFileSync(new URL("../../../public/sitemap.xml", import.meta.url), "utf8")
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])

  it("tiene las 7 páginas del menú, ni una más ni una menos", () => {
    expect(urls).toEqual(PAGINAS.map((p) => `https://kunzera.com${p.ruta}`))
  })
})
