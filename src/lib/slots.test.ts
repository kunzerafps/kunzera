import { describe, expect, it } from "vitest"
import { generateSlots, turnoVencido } from "./slots"

// Lunes 30/11/2026 a las 08:00 AR: la semana entera queda por delante.
const NOW = new Date("2026-11-30T08:00:00-03:00")

function hoursOf(dayKey: string): string[] {
  return generateSlots([], NOW)
    .filter((s) => s.dayKey === dayKey)
    .map((s) => s.hour)
}

describe("turnoVencido", () => {
  const TURNO = "2026-11-30T17:00:00.000Z" // 14:00 AR
  const alas = (hora: string) => new Date(`2026-11-30T${hora}:00-03:00`)

  it("antes de la hora, o unos minutos tarde, el turno sigue valiendo", () => {
    expect(turnoVencido(TURNO, alas("13:00"))).toBe(false)
    expect(turnoVencido(TURNO, alas("14:00"))).toBe(false)
    expect(turnoVencido(TURNO, alas("14:19"))).toBe(false)
  })

  it("cuando ya pasó el siguiente, no", () => {
    expect(turnoVencido(TURNO, alas("14:20"))).toBe(true)
    expect(turnoVencido(TURNO, alas("17:00"))).toBe(true)
  })

  it("sin turno (o con uno que no se entiende) no frena nada", () => {
    expect(turnoVencido(undefined, alas("17:00"))).toBe(false)
    expect(turnoVencido("cualquier cosa", alas("17:00"))).toBe(false)
  })
})

describe("generateSlots — horario por día", () => {
  it("lunes, martes, miércoles y viernes terminan a las 19:20 (sin 19:40)", () => {
    for (const day of ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-04"]) {
      const hours = hoursOf(day)
      expect(hours[0]).toBe("14:00")
      expect(hours[hours.length - 1]).toBe("19:20")
      expect(hours).not.toContain("19:40")
      expect(hours).toHaveLength(17)
    }
  })

  it("jueves y sábado mantienen el de 19:40", () => {
    for (const day of ["2026-12-03", "2026-12-05"]) {
      const hours = hoursOf(day)
      expect(hours[hours.length - 1]).toBe("19:40")
      expect(hours).toHaveLength(18)
    }
  })

  it("domingo sigue sin turnos", () => {
    expect(hoursOf("2026-12-06")).toHaveLength(0)
  })
})
