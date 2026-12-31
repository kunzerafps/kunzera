import { describe, expect, it } from "vitest"
import { formatSlotFull } from "./formatters"

describe("formatSlotFull (día y hora completos)", () => {
  it("escribe el día de la semana, la fecha y la hora de Argentina", () => {
    expect(formatSlotFull("2027-01-02T17:00:00.000Z")).toBe("sábado 2/1 a las 14:00")
    expect(formatSlotFull("2026-12-31T22:40:00.000Z")).toBe("jueves 31/12 a las 19:40")
  })

  it("usa el día de Argentina aunque en otro país ya sea el siguiente", () => {
    expect(formatSlotFull("2027-01-05T01:30:00.000Z")).toBe("lunes 4/1 a las 22:30")
  })

  it("no rompe si falta el turno o está mal escrito", () => {
    expect(formatSlotFull(undefined)).toBe("—")
    expect(formatSlotFull("cualquier cosa")).toBe("—")
  })
})
