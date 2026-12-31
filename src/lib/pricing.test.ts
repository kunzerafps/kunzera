import { describe, expect, it } from "vitest"
import { MP_FEE_RATE, TRANSFER_DISCOUNT_PCT, mpTotal } from "./pricing"

// 18/12/2026: las tarjetas dicen "Con transferencia (12% de descuento)" en
// todas, y el precio de Mercado Pago se arma para que eso sea cierto.
describe("precio de Mercado Pago y el 12% de las tarjetas", () => {
  it.each([
    [65000, 74000], // Platino (hasta 12/2026: 50.000 / 57.000)
    [85000, 97000], // Diamante (hasta 12/2026: 70.000 / 80.000)
    [125000, 143000], // Diamante + Formateo (hasta 12/2026: 100.000 / 114.000)
    [75000, 86000], // Notebooks (hasta 12/2026: 60.000 / 69.000)
    [50000, 57000], // Armado de PC (hasta 12/2026: 30.000 / 35.000)
  ])("transferencia $%i → Mercado Pago $%i", (base, mp) => {
    expect(mpTotal(base)).toBe(mp)
  })

  it("las tarjetas dicen 12%", () => {
    expect(TRANSFER_DISCOUNT_PCT).toBe(12)
  })

  const PRECIOS = Array.from({ length: 117 }, (_, i) => 10000 + i * 2500)

  it("el 12% es cierto para cualquier precio: nunca promete más descuento del real", () => {
    for (const base of PRECIOS) {
      const mp = mpTotal(base)
      expect(((mp - base) / mp) * 100 + 1e-9).toBeGreaterThanOrEqual(TRANSFER_DISCOUNT_PCT)
    }
  })

  it("el neto después de la comisión de MP nunca baja del precio base", () => {
    for (const base of PRECIOS) {
      expect(mpTotal(base) * (1 - MP_FEE_RATE)).toBeGreaterThanOrEqual(base)
    }
  })

  it("sigue redondeado al mil (lo pide la contadora)", () => {
    for (const base of PRECIOS) {
      expect(mpTotal(base) % 1000).toBe(0)
    }
  })
})
