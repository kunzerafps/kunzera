import { describe, expect, it } from "vitest"
import { MP_FEE_RATE, TRANSFER_DISCOUNT_PCT, mpTotal } from "./pricing"

// 18/12/2026: las tarjetas dicen "Con transferencia (12% de descuento)" en
// todas, y el precio de Mercado Pago se arma para que eso sea cierto.
describe("precio de Mercado Pago y el 12% de las tarjetas", () => {
  it.each([
    [50000, 57000], // Platino (no cambió)
    [70000, 80000], // Diamante (antes 79.000 = 11,4%)
    [100000, 114000], // Diamante + Formateo (antes 113.000)
    [60000, 69000], // Notebooks (antes 68.000)
    [30000, 35000], // Armado de PC (antes 34.000)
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
