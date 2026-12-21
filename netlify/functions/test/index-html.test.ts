import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { ALIAS, PAGINAS } from "../../../src/lib/paginas"

// index.html arma el primer PageView de cada visita (el píxel, antes de que
// cargue la web). Acá y no en src/lib/router.test.ts porque lee el archivo con
// node:fs, y los tests de src/ los revisa también tsc (que no tiene los tipos
// de Node).

describe("index.html (el primer PageView)", () => {
  const html = readFileSync(new URL("../../../index.html", import.meta.url), "utf8")

  it("tiene la misma tabla de links viejos que paginas.ts", () => {
    const m = html.match(/var alias = (\{[^}]*\});/)
    expect(m).not.toBeNull()
    expect(JSON.parse(m![1])).toEqual(ALIAS)
  })

  it("cada ancla vieja va a una página que existe", () => {
    const m = html.match(/var anclas = (\{[^}]*\});/)
    expect(m).not.toBeNull()
    const anclas = JSON.parse(m![1]) as Record<string, string>
    for (const destino of Object.values(anclas)) expect(PAGINAS.map((p) => p.ruta)).toContain(destino)
  })

  it("no fija og:url (si no, cualquier página compartida se toma como el Inicio)", () => {
    expect(html).not.toMatch(/<meta[^>]+property="og:url"/)
  })

  it("deja pasar el 2º PageView de la misma carga (cambios de página), antes del primer PageView", () => {
    const permitir = html.indexOf("fbq.allowDuplicatePageViews = true")
    expect(permitir).toBeGreaterThan(0)
    expect(permitir).toBeLessThan(html.indexOf("fbq('init'"))
  })

  it("apaga el PageView automático del píxel y cambia la dirección, las dos cosas ANTES del primer PageView", () => {
    const init = html.indexOf("fbq('init'")
    const apagado = html.indexOf("fbq.disablePushState = true")
    const cambio = html.indexOf("history.replaceState(null, '', alias[tramo]")
    expect(init).toBeGreaterThan(0)
    expect(apagado).toBeGreaterThan(0)
    expect(cambio).toBeGreaterThan(0)
    expect(apagado).toBeLessThan(init)
    expect(cambio).toBeLessThan(init)
  })

  describe("el cambio de dirección de los links viejos", () => {
    const codigo = html.match(/\(function \(\) \{\s*try \{\s*var alias[\s\S]*?\}\)\(\);/)?.[0]

    function correr(pathname: string, search = "", hash = "") {
      const llamadas: string[] = []
      const win = { location: { pathname, search, hash } }
      const history = { replaceState: (_s: unknown, _t: string, url: string) => void llamadas.push(url) }
      new Function("window", "history", codigo!)(win, history)
      return llamadas
    }

    it("está en index.html", () => {
      expect(codigo).toBeTruthy()
    })

    it.each([
      ["/packs", "", "", "/planes"],
      ["/PACKS/", "?fbclid=IwAR0abc&utm_source=meta", "", "/planes?fbclid=IwAR0abc&utm_source=meta"],
      ["/precios", "", "#x", "/planes#x"],
    ])("%s%s%s → %s (conserva ?fbclid/utm)", (pathname, search, hash, esperado) => {
      expect(correr(pathname, search, hash)).toEqual([esperado])
    })

    it.each(["/", "/planes", "/packs/platino", "/reservar", "/programa", "/constructor", "/toString"])(
      "%s no se toca",
      (pathname) => {
        expect(correr(pathname)).toEqual([])
      },
    )

    // Links viejos con ancla de la web de una sola página (19/12/2026).
    it.each([
      ["/", "", "#pricing", "/planes"],
      ["/", "?fbclid=IwAR0abc", "#PRICING", "/planes?fbclid=IwAR0abc"],
      ["/", "", "#faq", "/faq"],
      ["/", "", "#how", "/como-trabajo"],
      ["/", "", "#resultados", "/como-trabajo"],
    ])("%s%s%s → %s", (pathname, search, hash, esperado) => {
      expect(correr(pathname, search, hash)).toEqual([esperado])
    })

    it.each([
      ["/", "#hero"],
      ["/", "#sobre-mi"],
      ["/", "#constructor"],
      ["/planes", "#faq"],
      ["/faq", "#pricing"],
    ])("%s%s no se toca", (pathname, hash) => {
      expect(correr(pathname, "", hash)).toEqual([])
    })
  })
})
