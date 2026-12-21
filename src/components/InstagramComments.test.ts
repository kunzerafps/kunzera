import { describe, expect, it } from "vitest"
import { COMMENTS, DESTACADOS } from "./InstagramComments"
import { RESENA_DEL_INICIO } from "./ResenaInicio"
import { RESENAS_POR_PAGINA } from "./ResenasPagina"

// Los destacados de Reseñas muestran números grandes: tienen que salir de lo
// que escribió el cliente, no de otro lado ("nunca sin fundamento").
const plano = (s: string) => s.toLowerCase().replace(/\s+/g, "")

describe("reseña del Inicio", () => {
  it("es una de las destacadas de Reseñas (palabras reales del cliente)", () => {
    expect(DESTACADOS.map((c) => c.u)).toContain(RESENA_DEL_INICIO)
  })
})

describe("reseñas de Armá tu PC y Analizá tu PC", () => {
  it("no se repiten y todas salen de los comentarios reales", () => {
    const todas = [...RESENAS_POR_PAGINA.armado, ...RESENAS_POR_PAGINA.analizador]
    expect(new Set(todas).size).toBe(todas.length)
    for (const u of todas) expect(COMMENTS.map((c) => c.u)).toContain(u)
  })
})

describe("reseñas destacadas", () => {
  it("son 4 y no se repiten", () => {
    expect(DESTACADOS).toHaveLength(4)
    expect(new Set(DESTACADOS.map((c) => c.u)).size).toBe(4)
  })

  it("el antes, el después y la PC están en el comentario del cliente", () => {
    for (const c of DESTACADOS) {
      const d = c.destacado!
      const texto = plano(c.c)
      expect(texto).toContain(plano(d.antes))
      expect(texto).toContain(plano(d.despues.replace("+", "")))
      for (const pieza of (d.pc ?? "").split("·").filter((p) => p.trim())) {
        expect(texto).toContain(plano(pieza))
      }
    }
  })

  it("están los 32 comentarios, sin repetir", () => {
    expect(COMMENTS).toHaveLength(32)
    expect(new Set(COMMENTS.map((c) => c.u)).size).toBe(32)
  })
})
