import { describe, expect, it } from "vitest"
import { DE_PLANES, PREGUNTAS, TEMAS } from "./faqs"

describe("preguntas frecuentes", () => {
  it("están las 19, sin repetir", () => {
    expect(PREGUNTAS).toHaveLength(19)
    expect(new Set(PREGUNTAS.map((p) => p.q)).size).toBe(19)
  })

  it("cada tema tiene preguntas y ninguna queda fuera de un tema", () => {
    for (const t of TEMAS) expect(PREGUNTAS.some((p) => p.tema === t)).toBe(true)
    for (const p of PREGUNTAS) expect(TEMAS).toContain(p.tema)
  })

  it("las 3 de Planes existen", () => {
    expect(DE_PLANES).toHaveLength(3)
    for (const q of DE_PLANES) expect(PREGUNTAS.some((p) => p.q === q)).toBe(true)
  })
})
