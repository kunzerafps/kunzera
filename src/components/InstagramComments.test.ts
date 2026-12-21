import { describe, expect, it } from "vitest"
import { COMMENTS, DESTACADOS } from "./InstagramComments"
import { RESENA_DEL_INICIO } from "./ResenaInicio"

// Los destacados de Reseñas muestran números grandes: tienen que salir de lo
// que escribió el cliente, no de otro lado ("nunca sin fundamento").
const plano = (s: string) => s.toLowerCase().replace(/\s+/g, "")

describe("reseña del Inicio", () => {
  it("es una de las destacadas de Reseñas (palabras reales del cliente)", () => {
    expect(DESTACADOS.map((c) => c.u)).toContain(RESENA_DEL_INICIO)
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

  it("siguen estando los 20 comentarios", () => {
    expect(COMMENTS).toHaveLength(20)
  })
})
