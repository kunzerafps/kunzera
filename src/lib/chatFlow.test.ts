import { describe, expect, it } from "vitest"
import { GREETING, eventoDelBoton, initialContext, isExpanded, reduce } from "./chatFlow"
import type { FlowContext } from "./chatFlow"
import type { FlowEvent, OrderDraft } from "../types/order"

// El reducer del chat es una función pura — se prueba directo, sin DOM.
function run(events: FlowEvent[], start: FlowContext = initialContext()): FlowContext {
  return events.reduce((ctx, ev) => reduce(ctx, ev), start)
}

const SLOT = "2026-09-05T15:00:00.000Z"

function lastChips(ctx: FlowContext): string[] {
  for (let i = ctx.messages.length - 1; i >= 0; i--) {
    const c = ctx.messages[i].chips
    if (c && c.length) return c.map((x) => x.payload)
  }
  return []
}

describe("chatFlow reducer — happy path", () => {
  it("OPEN saca de idle a greeting y muestra el saludo", () => {
    const ctx = run([{ type: "OPEN" }])
    expect(ctx.state).toBe("greeting")
    expect(ctx.messages.length).toBe(GREETING.length)
    expect(lastChips(ctx)).toContain("reservar")
  })

  it("recorrido completo hasta uploadProof", () => {
    const ctx = run([
      { type: "OPEN" },
      { type: "SELECT_CHIP", payload: "diamante", label: "Quiero Diamante" },
      { type: "SELECT_CHIP", payload: "reservar", label: "Sí, reservar" },
      { type: "SET_NAME", value: "Juan Perez" },
      { type: "SET_WHATSAPP", value: "3511234567" },
      { type: "SET_EMAIL", value: "juan@gmail.com" },
      { type: "PICK_SLOT", slotIso: SLOT },
      { type: "CONFIRM_REVIEW" },
      { type: "CONFIRM_PAYMENT" },
    ])
    expect(ctx.state).toBe("uploadProof")
    expect(ctx.draft.pack).toBe("diamante")
    expect(ctx.draft.nombre).toBe("Juan Perez")
    expect(ctx.draft.whatsapp).toBe("3511234567")
    expect(ctx.draft.email).toBe("juan@gmail.com")
    expect(ctx.draft.discord).toBe("-")
    expect(ctx.draft.turno).toBe(SLOT)
  })
})

// ─────────── Paso del mail (opcional) ───────────
// Es la señal que más sube la precisión con la que Meta reconoce al comprador
// y la que más faltaba: llegaba solo en el 40% de las compras. Tiene que
// Era salteable; desde el 19/10 es obligatorio (lo dejaba ~8 de cada 10).
describe("chatFlow reducer — paso del mail (obligatorio)", () => {
  const hastaElMail = [
    { type: "OPEN" } as const,
    { type: "SELECT_CHIP", payload: "platino", label: "Quiero Platino" } as const,
    { type: "SELECT_CHIP", payload: "reservar", label: "Sí, reservar" } as const,
    { type: "SET_NAME", value: "Ana Gomez" } as const,
    { type: "SET_WHATSAPP", value: "3511234567" } as const,
  ]

  it("después del WhatsApp pregunta el mail, no salta directo al calendario", () => {
    const ctx = run([...hastaElMail])
    expect(ctx.state).toBe("askEmail")
  })

  it("dejando el mail sigue al calendario y lo guarda", () => {
    const ctx = run([...hastaElMail, { type: "SET_EMAIL", value: "ana@gmail.com" }])
    expect(ctx.state).toBe("pickSlot")
    expect(ctx.draft.email).toBe("ana@gmail.com")
  })

  it("sin mail no avanza: elegir turno desde el paso del mail no hace nada", () => {
    const ctx = run([...hastaElMail, { type: "PICK_SLOT", slotIso: SLOT }])
    expect(ctx.state).toBe("askEmail")
    expect(ctx.draft.turno).toBeUndefined()
  })

  it("BACK desde el mail vuelve al WhatsApp, y desde el calendario vuelve al mail", () => {
    const enMail = run([...hastaElMail])
    expect(reduce(enMail, { type: "BACK" }).state).toBe("askWhatsapp")

    const enSlot = run([...hastaElMail, { type: "SET_EMAIL", value: "ana@gmail.com" }])
    expect(reduce(enSlot, { type: "BACK" }).state).toBe("askEmail")
  })

  it("al retomar un pedido guardado en el paso del mail, el chat vuelve a preguntarlo", () => {
    const ctx = reduce(initialContext(), {
      type: "HYDRATE",
      state: "askEmail",
      draft: { pack: "platino", monto: 50000, nombre: "Ana", whatsapp: "3511234567" },
    })
    expect(ctx.state).toBe("askEmail")
    expect(ctx.messages.length).toBeGreaterThan(0)
  })
})

// ─────────── BUG 1 — RESET no debe dejar el chat clavado en "idle" ───────────
describe("chatFlow reducer — RESET (bug: chat muerto tras 'Descartar')", () => {
  it("RESET deja el estado en 'greeting', NO en 'idle'", () => {
    const before = run([
      { type: "OPEN" },
      { type: "SELECT_CHIP", payload: "platino", label: "Quiero Platino" },
    ])
    const ctx = reduce(before, { type: "RESET" })
    expect(ctx.state).toBe("greeting")
    expect(ctx.state).not.toBe("idle")
    expect(ctx.messages.length).toBe(GREETING.length)
  })

  it("después de RESET, el chat SIGUE respondiendo a los clics", () => {
    const ctx = run([
      { type: "OPEN" },
      { type: "SELECT_CHIP", payload: "platino", label: "Quiero Platino" },
      { type: "RESET" },
      { type: "SELECT_CHIP", payload: "packs", label: "Ver packs" },
    ])
    // si RESET dejara "idle" esto sería un no-op y el estado seguiría en "idle"
    expect(ctx.state).toBe("exploring")
    expect(lastChips(ctx)).toEqual(expect.arrayContaining(["platino", "diamante"]))
  })

  it("después de RESET se puede arrancar una reserva de cero", () => {
    const ctx = run([
      { type: "OPEN" },
      { type: "SELECT_CHIP", payload: "diamante", label: "Quiero Diamante" },
      { type: "RESET" },
      { type: "SELECT_CHIP", payload: "reservar", label: "Reservar turno" },
    ])
    // sin pack elegido tras el reset → pregunta el pack (no queda clavado)
    expect(ctx.state).toBe("exploring")
    expect(lastChips(ctx)).toEqual(expect.arrayContaining(["reservar:platino", "reservar:diamante"]))
  })

  it("'Empezar de nuevo' desde el estado de error también deja 'greeting' navegable", () => {
    const errored = run([
      { type: "OPEN" },
      { type: "SELECT_CHIP", payload: "platino", label: "Quiero Platino" },
      { type: "SELECT_CHIP", payload: "reservar", label: "Sí, reservar" },
      { type: "SET_NAME", value: "Ana Gomez" },
      { type: "SET_WHATSAPP", value: "3511234567" },
      { type: "SET_EMAIL", value: "ana@gmail.com" },
      { type: "PICK_SLOT", slotIso: SLOT },
      { type: "CONFIRM_REVIEW" },
      { type: "CONFIRM_PAYMENT" },
      { type: "UPLOAD_FILE", file: { base64: "x", mime: "image/png", name: "c.png", size: 10 } },
      { type: "SUBMIT_ERR", error: "algo_falló" },
    ])
    expect(errored.state).toBe("error")

    const afterReset = reduce(errored, { type: "SELECT_CHIP", payload: "reset", label: "Empezar de nuevo" })
    expect(afterReset.state).toBe("greeting")

    const clicked = reduce(afterReset, { type: "SELECT_CHIP", payload: "reservar", label: "Reservar turno" })
    expect(clicked.state).toBe("exploring") // responde, no está muerto
  })
})

// ─────── BUG 2 — HYDRATE a 'planPicked' dejaba la ventana en blanco ───────
describe("chatFlow reducer — HYDRATE (bug: 'Retomar' con solo el plan → chat en blanco)", () => {
  it("HYDRATE a planPicked regenera el mensaje con los botones", () => {
    const draft: OrderDraft = { pack: "platino", monto: 50000 }
    const ctx = reduce(initialContext(), { type: "HYDRATE", draft, state: "planPicked" })
    expect(ctx.state).toBe("planPicked")
    expect(ctx.messages.length).toBeGreaterThan(0) // ya NO queda vacío
    expect(lastChips(ctx)).toEqual(expect.arrayContaining(["reservar", "packs"]))
  })

  it("tras HYDRATE a planPicked, 'Sí, reservar' avanza a askName", () => {
    const draft: OrderDraft = { pack: "platino", monto: 50000 }
    const ctx = run(
      [
        { type: "HYDRATE", draft, state: "planPicked" },
        { type: "SELECT_CHIP", payload: "reservar", label: "Sí, reservar" },
      ],
    )
    expect(ctx.state).toBe("askName")
  })

  it("en planPicked, escribir texto NO queda en silencio: pasa a exploring y responde", () => {
    const before = run([
      { type: "OPEN" },
      { type: "SELECT_CHIP", payload: "platino", label: "Quiero Platino" },
    ])
    expect(before.state).toBe("planPicked")

    const afterText = reduce(before, { type: "FREE_TEXT", text: "sí dale quiero reservar" })
    expect(afterText).not.toBe(before) // ya no es un no-op
    // "reservar" detectado → arranca la reserva; el pack elegido se conserva
    expect(["askName", "exploring"]).toContain(afterText.state)
    expect(afterText.draft.pack).toBe("platino")

    const afterGibberish = reduce(before, { type: "FREE_TEXT", text: "asdkjh" })
    expect(afterGibberish.state).toBe("exploring")
    expect(afterGibberish.draft.pack).toBe("platino")
  })

  it("HYDRATE a askName / pickSlot / review trae el mensaje que corresponde", () => {
    const forName = reduce(initialContext(), {
      type: "HYDRATE",
      draft: { pack: "platino", monto: 50000 },
      state: "askName",
    })
    expect(forName.messages.length).toBeGreaterThan(0)

    const forSlot = reduce(initialContext(), {
      type: "HYDRATE",
      draft: { pack: "platino", monto: 50000, nombre: "Juan", whatsapp: "3511234567" },
      state: "pickSlot",
    })
    expect(forSlot.messages.length).toBeGreaterThan(0)

    const forReview = reduce(initialContext(), {
      type: "HYDRATE",
      draft: { pack: "diamante", monto: 70000, nombre: "Juan", whatsapp: "3511234567", turno: SLOT },
      state: "review",
    })
    expect(forReview.messages.length).toBeGreaterThan(0)
    expect(forReview.messages.some((m) => m.text.includes("Juan"))).toBe(true)
  })

  it("HYDRATE a planPicked SIN pack (dato corrupto) no rompe y no deja mensajes basura", () => {
    const ctx = reduce(initialContext(), { type: "HYDRATE", draft: {}, state: "planPicked" })
    expect(ctx.state).toBe("planPicked")
    expect(ctx.messages).toEqual([])
    // y sigue siendo navegable por texto/deep-link → START_RESERVATION
    const next = reduce(ctx, { type: "START_RESERVATION" })
    expect(["exploring", "askName"]).toContain(next.state)
  })

  it("HYDRATE con un pack INVÁLIDO (localStorage corrupto/viejo) no crashea el reducer", () => {
    const bad = { pack: "oro-viejo", monto: 999 } as unknown as OrderDraft
    expect(() => reduce(initialContext(), { type: "HYDRATE", draft: bad, state: "planPicked" })).not.toThrow()
    const ctx = reduce(initialContext(), { type: "HYDRATE", draft: bad, state: "planPicked" })
    expect(ctx.state).toBe("planPicked")
    expect(ctx.messages).toEqual([]) // sin mensaje basura
    expect(() =>
      reduce(initialContext(), { type: "HYDRATE", draft: { ...bad, turno: SLOT }, state: "review" }),
    ).not.toThrow()
  })

  it("HYDRATE a payment / uploadProof trae su mensaje y no rompe", () => {
    const forPayment = reduce(initialContext(), {
      type: "HYDRATE",
      draft: { pack: "platino", monto: 50000, nombre: "Juan", whatsapp: "3511234567", turno: SLOT },
      state: "payment",
    })
    expect(forPayment.state).toBe("payment")
    expect(forPayment.messages.length).toBeGreaterThan(0)

    const forUpload = reduce(initialContext(), {
      type: "HYDRATE",
      draft: { pack: "platino", monto: 50000, nombre: "Juan", whatsapp: "3511234567", turno: SLOT },
      state: "uploadProof",
    })
    expect(forUpload.state).toBe("uploadProof")
    expect(forUpload.messages.length).toBeGreaterThan(0)
  })

  it("RESET desde 'exploring' también deja 'greeting' navegable", () => {
    const ctx = run([
      { type: "OPEN" },
      { type: "SELECT_CHIP", payload: "packs", label: "Ver packs" },
      { type: "RESET" },
    ])
    expect(ctx.state).toBe("greeting")
    const clicked = reduce(ctx, { type: "SELECT_CHIP", payload: "seguro", label: "¿Es seguro?" })
    expect(clicked.state).toBe("exploring")
  })

  it("HYDRATE restaura draft y mode expandido para estados de formulario", () => {
    const ctx = reduce(initialContext(), {
      type: "HYDRATE",
      draft: { pack: "platino", monto: 50000, nombre: "Juan", whatsapp: "3511234567" },
      state: "pickSlot",
    })
    expect(ctx.draft.nombre).toBe("Juan")
    expect(ctx.mode).toBe(isExpanded("pickSlot") ? "expanded" : "compact")
  })
})

// ───────────────── comportamiento existente que no se debe romper ─────────────
describe("chatFlow reducer — regresiones", () => {
  it("MP_RETURN success → confirmed", () => {
    const ctx = reduce(initialContext(), {
      type: "MP_RETURN",
      status: "success",
      draft: { pack: "platino", monto: 50000, nombre: "Juan", whatsapp: "3511234567", turno: SLOT },
    })
    expect(ctx.state).toBe("confirmed")
  })

  it("MP_RETURN success sin pedido guardado (solo turno) → confirmed con el ¡Listo! de siempre", () => {
    const ctx = reduce(initialContext(), {
      type: "MP_RETURN",
      status: "success",
      draft: { turno: SLOT, idempotencyKey: "abc123" },
    })
    expect(ctx.state).toBe("confirmed")
    const last = ctx.messages[ctx.messages.length - 1]
    expect(JSON.stringify(last)).toContain("Tu turno quedó reservado")
  })

  it("MP_RETURN failure → payment", () => {
    const ctx = reduce(initialContext(), {
      type: "MP_RETURN",
      status: "failure",
      draft: { pack: "platino", monto: 50000, nombre: "Juan", whatsapp: "3511234567", turno: SLOT },
    })
    expect(ctx.state).toBe("payment")
  })

  it("MP_RETURN pending → error (con mensaje de pendiente, sin reusar el de éxito)", () => {
    const ctx = reduce(initialContext(), {
      type: "MP_RETURN",
      status: "pending",
      draft: { pack: "platino", monto: 50000, nombre: "Juan", whatsapp: "3511234567", turno: SLOT },
    })
    expect(ctx.state).toBe("error")
    expect(ctx.messages.some((m) => /pendiente/i.test(m.text))).toBe(true)
  })

  it("desde 'error' (pago MP pendiente, sin chips) se puede volver al saludo con RESET", () => {
    const pending = reduce(initialContext(), {
      type: "MP_RETURN",
      status: "pending",
      draft: { pack: "platino", monto: 50000, nombre: "Juan", whatsapp: "3511234567", turno: SLOT },
    })
    // el botón "Empezar de nuevo" del footer despacha RESET (evento global)
    const back = reduce(pending, { type: "RESET" })
    expect(back.state).toBe("greeting")
    const clicked = reduce(back, { type: "SELECT_CHIP", payload: "reservar", label: "x" })
    expect(clicked.state).toBe("exploring")
  })

  it("BACK desde askWhatsapp vuelve a askName", () => {
    const ctx = run([
      { type: "OPEN" },
      { type: "SELECT_CHIP", payload: "platino", label: "Quiero Platino" },
      { type: "SELECT_CHIP", payload: "reservar", label: "Sí, reservar" },
      { type: "SET_NAME", value: "Juan Perez" },
      { type: "BACK" },
    ])
    expect(ctx.state).toBe("askName")
  })

  it("SUBMIT_ERR slot_taken vuelve a pickSlot y limpia el turno", () => {
    const submitting = run([
      { type: "OPEN" },
      { type: "SELECT_CHIP", payload: "platino", label: "Quiero Platino" },
      { type: "SELECT_CHIP", payload: "reservar", label: "Sí, reservar" },
      { type: "SET_NAME", value: "Juan" },
      { type: "SET_WHATSAPP", value: "3511234567" },
      { type: "SET_EMAIL", value: "ana@gmail.com" },
      { type: "PICK_SLOT", slotIso: SLOT },
      { type: "CONFIRM_REVIEW" },
      { type: "CONFIRM_PAYMENT" },
      { type: "UPLOAD_FILE", file: { base64: "x", mime: "image/png", name: "c.png", size: 10 } },
    ])
    const ctx = reduce(submitting, { type: "SUBMIT_ERR", error: "slot_taken" })
    expect(ctx.state).toBe("pickSlot")
    expect(ctx.draft.turno).toBeUndefined()
  })

  it("el ¡Listo! dice el día y la fecha, no 'Hoy' ni 'Pasado'", () => {
    const ctx = reduce(initialContext(), {
      type: "MP_RETURN",
      status: "success",
      draft: { pack: "platino", monto: 50000, nombre: "Juan", whatsapp: "3511234567", turno: SLOT },
    })
    expect(ctx.messages[0].text).toContain("reservado para *sábado 5/9 a las 12:00*")
  })

  it("confirmed es terminal: solo RESET lo saca (salvo el chip de Diamante del armado)", () => {
    const confirmed = reduce(initialContext(), {
      type: "MP_RETURN",
      status: "success",
      draft: { pack: "platino", monto: 50000, nombre: "Juan", whatsapp: "3511234567", turno: SLOT },
    })
    const ignored = reduce(confirmed, { type: "SELECT_CHIP", payload: "reservar", label: "x" })
    expect(ignored).toBe(confirmed) // no cambió
    const reset = reduce(confirmed, { type: "RESET" })
    expect(reset.state).toBe("greeting")
  })
})

// ─────── Ya pagó y la reserva no se guardó (31/12/2026) ───────
describe("chatFlow reducer — ya mandó el comprobante y algo falla", () => {
  const OTRO = "2026-09-07T18:20:00.000Z"
  const archivo = { base64: "x", mime: "image/png", name: "c.png", size: 10 }
  const enviando = () =>
    run([
      { type: "OPEN" },
      { type: "PICK_PACK", pack: "diamante" },
      { type: "SET_NAME", value: "Juan Perez" },
      { type: "SET_WHATSAPP", value: "3511234567" },
      { type: "SET_EMAIL", value: "juan@gmail.com" },
      { type: "PICK_SLOT", slotIso: SLOT },
      { type: "CONFIRM_REVIEW" },
      { type: "SET_ORDER_KEY", key: "clave-1" },
      { type: "CONFIRM_PAYMENT" },
      { type: "UPLOAD_FILE", file: archivo },
    ])
  const vecesQuePidePagar = (ctx: FlowContext) => ctx.messages.filter((m) => m.text.includes("Pagá *")).length

  // Sin botón de WhatsApp a propósito: por ahí el turno queda sin cargar y
  // otra persona lo puede sacar.
  it.each(["diamante", "armado"] as const)(
    "le dice que no transfiera de nuevo y no lo manda a WhatsApp (%s)",
    (pack) => {
      const base = enviando()
      const ctx = reduce({ ...base, draft: { ...base.draft, pack } }, { type: "SUBMIT_ERR", error: "network" })
      expect(ctx.state).toBe("error")
      const ultimo = ctx.messages[ctx.messages.length - 1]
      expect(ultimo.text).toContain("no lo hagas de nuevo")
      expect(ultimo.text).not.toMatch(/whatsapp/i)
      expect(ultimo.link).toBeUndefined()
      expect(ultimo.chips?.map((c) => c.payload)).toEqual(["retry", "reset"])
    },
  )

  it("Reintentar vuelve a mandar el mismo pedido, con su comprobante", () => {
    const fallo = reduce(enviando(), { type: "SUBMIT_ERR", error: "network" })
    const ctx = reduce(fallo, { type: "SELECT_CHIP", payload: "retry", label: "Reintentar" })
    expect(ctx.state).toBe("submitting")
    expect(ctx.draft).toEqual(fallo.draft)
    expect(ctx.draft.file).toEqual(archivo)
  })

  it("si le ocuparon el turno, elige otro y se manda sin volver a pagar", () => {
    const ocupado = reduce(enviando(), { type: "SUBMIT_ERR", error: "slot_taken" })
    expect(ocupado.messages.some((m) => m.text.includes("No tenés que pagar de nuevo"))).toBe(true)
    const ctx = reduce(ocupado, { type: "PICK_SLOT", slotIso: OTRO })
    expect(ctx.state).toBe("submitting")
    expect(ctx.draft.turno).toBe(OTRO)
    expect(ctx.draft.file).toEqual(archivo)
    expect(ctx.draft.idempotencyKey).toBe("clave-1")
    expect(vecesQuePidePagar(ctx)).toBe(1)
    const listo = reduce(ctx, { type: "SUBMIT_OK", fileUrl: "" })
    expect(listo.state).toBe("confirmed")
    expect(listo.messages[listo.messages.length - 1].text).toContain("lunes 7/9 a las 15:20")
  })

  it("si además cerró la página, al elegir turno le pide el comprobante y no la plata", () => {
    const { file: _file, ...guardado } = reduce(enviando(), { type: "SUBMIT_ERR", error: "slot_taken" }).draft
    const vuelve = reduce(initialContext(), { type: "HYDRATE", draft: guardado, state: "pickSlot" })
    expect(vuelve.messages.some((m) => m.text.includes("No tenés que pagar de nuevo"))).toBe(true)
    const ctx = reduce(vuelve, { type: "PICK_SLOT", slotIso: OTRO })
    expect(ctx.state).toBe("uploadProof")
    expect(ctx.draft.turno).toBe(OTRO)
    expect(vecesQuePidePagar(ctx)).toBe(0)
  })

  it("el que todavía no pagó sigue pasando por el resumen y el pago", () => {
    const ctx = run([
      { type: "OPEN" },
      { type: "PICK_PACK", pack: "diamante" },
      { type: "SET_NAME", value: "Juan Perez" },
      { type: "SET_WHATSAPP", value: "3511234567" },
      { type: "SET_EMAIL", value: "juan@gmail.com" },
      { type: "PICK_SLOT", slotIso: SLOT },
    ])
    expect(ctx.state).toBe("review")
    expect(ctx.draft.yaPago).toBeUndefined()
  })

  it("'Empezar de nuevo' arranca un pedido limpio: ahí sí se paga", () => {
    const fallo = reduce(enviando(), { type: "SUBMIT_ERR", error: "network" })
    expect(reduce(fallo, { type: "RESET" }).draft).toEqual({})
    expect(reduce(fallo, { type: "SELECT_CHIP", payload: "reset", label: "Empezar de nuevo" }).draft).toEqual({})
  })
})

// ─────── "Reservar <pack>" desde la web va directo al nombre ───────
describe("PICK_PACK (botón Reservar <pack> / link /reservar/<pack>)", () => {
  it("salta el '¿Querés reservar tu turno ahora?' y pide el nombre", () => {
    const ctx = run([{ type: "OPEN" }, { type: "PICK_PACK", pack: "diamante" }])
    expect(ctx.state).toBe("askName")
    expect(ctx.draft.pack).toBe("diamante")
    expect(typeof ctx.draft.monto).toBe("number")
    const texts = ctx.messages.map((m) => m.text).join("\n")
    expect(texts).not.toContain("¿Querés reservar tu turno ahora?")
    expect(texts).toContain("Quiero Diamante")
    expect(texts).toContain("nombre y apellido")
  })

  it("Armado mantiene su pregunta (explica que no hay turno)", () => {
    const ctx = run([{ type: "OPEN" }, { type: "PICK_PACK", pack: "armado" }])
    expect(ctx.state).toBe("planPicked")
    expect(ctx.draft.pack).toBe("armado")
  })

  // 19/12/2026: antes, con el formulario del nombre abierto, "Reservar
  // Diamante" no hacía nada y el chat seguía con Platino.
  it("en el formulario del nombre (sin escribir nada), otro pack cambia el pack", () => {
    const mid = run([{ type: "OPEN" }, { type: "PICK_PACK", pack: "platino" }])
    const after = reduce(mid, { type: "PICK_PACK", pack: "diamante" })
    expect(after.state).toBe("askName")
    expect(after.draft.pack).toBe("diamante")
    expect(after.draft.monto).not.toBe(mid.draft.monto) // el precio también es el de Diamante
    const texts = after.messages.map((m) => m.text).join("\n")
    expect(texts).toContain("Quiero Diamante")
  })

  it("en el formulario del nombre, el mismo pack no cambia nada", () => {
    const mid = run([{ type: "OPEN" }, { type: "PICK_PACK", pack: "platino" }])
    expect(reduce(mid, { type: "PICK_PACK", pack: "platino" })).toBe(mid)
  })

  it("en el formulario del nombre, Armado lleva a su pregunta", () => {
    const mid = run([{ type: "OPEN" }, { type: "PICK_PACK", pack: "platino" }])
    const after = reduce(mid, { type: "PICK_PACK", pack: "armado" })
    expect(after.state).toBe("planPicked")
    expect(after.draft.pack).toBe("armado")
  })

  it("en la pregunta de Armado, otro pack va directo al nombre con ese pack", () => {
    const mid = run([{ type: "OPEN" }, { type: "PICK_PACK", pack: "armado" }])
    const after = reduce(mid, { type: "PICK_PACK", pack: "diamante" })
    expect(after.state).toBe("askName")
    expect(after.draft.pack).toBe("diamante")
  })

  it("en '¿Querés reservar?' de un pack, 'Reservar' de ese mismo pack pasa al nombre", () => {
    const mid = run([{ type: "OPEN" }, { type: "SELECT_CHIP", payload: "platino", label: "Platino" }])
    expect(mid.state).toBe("planPicked")
    const after = reduce(mid, { type: "PICK_PACK", pack: "platino" })
    expect(after.state).toBe("askName")
    expect(after.draft.pack).toBe("platino")
  })

  it("en la pregunta de Armado, 'Pedir armado' otra vez no cambia nada", () => {
    const mid = run([{ type: "OPEN" }, { type: "PICK_PACK", pack: "armado" }])
    expect(reduce(mid, { type: "PICK_PACK", pack: "armado" })).toBe(mid)
  })

  it("con datos ya cargados (nombre en adelante) no cambia el pack", () => {
    const mid = run([
      { type: "OPEN" },
      { type: "PICK_PACK", pack: "platino" },
      { type: "SET_NAME", value: "Juan Pérez" },
    ])
    expect(mid.state).toBe("askWhatsapp")
    expect(reduce(mid, { type: "PICK_PACK", pack: "diamante" })).toBe(mid)
  })
})

// 19/12/2026 (punto 17 de la auditoría): después de "Reservar turno" el chat
// preguntaba el pack y después otra vez "¿Querés reservar tu turno ahora?".
describe("'Reservar turno' → elegir pack va directo al nombre", () => {
  const lista = () => run([{ type: "OPEN" }, { type: "SELECT_CHIP", payload: "reservar", label: "Reservar turno" }])

  it("la lista tiene los 5 packs marcados como reserva", () => {
    expect(lastChips(lista())).toEqual([
      "reservar:platino",
      "reservar:diamante",
      "reservar:formateo",
      "reservar:notebooks",
      "reservar:armado",
    ])
  })

  it.each(["platino", "diamante", "formateo", "notebooks"] as const)("%s: directo al nombre, sin volver a preguntar", (pack) => {
    const ctx = reduce(lista(), { type: "SELECT_CHIP", payload: `reservar:${pack}`, label: "x" })
    expect(ctx.state).toBe("askName")
    expect(ctx.draft.pack).toBe(pack)
    expect(ctx.draft.monto).toBeGreaterThan(0)
    const texto = ctx.messages.map((m) => m.text).join("\n")
    expect(texto).toContain("Elegiste el pack")
    expect(texto).not.toContain("¿Querés reservar tu turno ahora?")
  })

  it("Armado mantiene su pregunta (explica que no hay turno)", () => {
    const ctx = reduce(lista(), { type: "SELECT_CHIP", payload: "reservar:armado", label: "x" })
    expect(ctx.state).toBe("planPicked")
    expect(ctx.draft.pack).toBe("armado")
  })

  it("'Ver packs' (solo mirando) sigue preguntando si quiere reservar", () => {
    const ctx = run([{ type: "OPEN" }, { type: "SELECT_CHIP", payload: "platino", label: "Platino" }])
    expect(ctx.state).toBe("planPicked")
    expect(ctx.messages.map((m) => m.text).join("\n")).toContain("¿Querés reservar tu turno ahora?")
  })

  it("desde la pregunta de Armado, un botón de la lista de reserva cambia de pack y va al nombre", () => {
    const armado = reduce(lista(), { type: "SELECT_CHIP", payload: "reservar:armado", label: "x" })
    const ctx = reduce(armado, { type: "SELECT_CHIP", payload: "reservar:diamante", label: "x" })
    expect(ctx.state).toBe("askName")
    expect(ctx.draft.pack).toBe("diamante")
  })

  it("una marca de reserva con un pack que no existe no hace nada", () => {
    const antes = lista()
    expect(reduce(antes, { type: "SELECT_CHIP", payload: "reservar:inventado", label: "x" })).toBe(antes)
  })
})

describe("eventoDelBoton (botón de la web con el chat ya abierto antes)", () => {
  it("si el chat todavía no saludó, espera", () => {
    expect(eventoDelBoton("idle", { pack: "diamante" })).toBe("esperar")
    expect(eventoDelBoton("idle", { startReservation: true })).toBe("esperar")
  })

  it.each(["greeting", "exploring", "planPicked", "askName"] as const)(
    "'Reservar <pack>' en %s elige ese pack",
    (state) => {
      expect(eventoDelBoton(state, { pack: "diamante" })).toEqual({ type: "PICK_PACK", pack: "diamante" })
    },
  )

  it.each(["askWhatsapp", "askEmail", "pickSlot", "armadoTipo", "review", "payment", "uploadProof", "submitting", "confirmed", "error"] as const)(
    "'Reservar <pack>' en %s no hace nada (ya está cargando datos o pagando)",
    (state) => {
      expect(eventoDelBoton(state, { pack: "diamante" })).toBeNull()
    },
  )

  it.each(["greeting", "exploring", "planPicked"] as const)("'Comprar ahora' en %s empieza la reserva", (state) => {
    expect(eventoDelBoton(state, { startReservation: true })).toEqual({
      type: "SELECT_CHIP",
      payload: "reservar",
      label: "Reservar turno",
    })
  })

  it.each(["askName", "askWhatsapp", "pickSlot", "payment"] as const)("'Comprar ahora' en %s no hace nada", (state) => {
    expect(eventoDelBoton(state, { startReservation: true })).toBeNull()
  })

  it("sin pack ni reserva no hace nada", () => {
    expect(eventoDelBoton("greeting", {})).toBeNull()
  })

  it("el caso de la auditoría: Platino → cerrar → 'Reservar Diamante' termina en Diamante", () => {
    const platino = run([{ type: "OPEN" }, { type: "PICK_PACK", pack: "platino" }])
    const ev = eventoDelBoton(platino.state, { pack: "diamante" })
    expect(ev).not.toBeNull()
    const diamante = reduce(platino, ev as FlowEvent)
    expect(diamante.draft.pack).toBe("diamante")
  })

  it("'Comprar ahora' → lista → 'Pedir armado' termina en Armado", () => {
    const lista = run([{ type: "OPEN" }, { type: "SELECT_CHIP", payload: "reservar", label: "Reservar turno" }])
    expect(lista.state).toBe("exploring")
    const ev = eventoDelBoton(lista.state, { pack: "armado" })
    const armado = reduce(lista, ev as FlowEvent)
    expect(armado.draft.pack).toBe("armado")
  })
})

// ─────── 18/12/2026: antes de pagar, y Armado de PC → Diamante ───────
describe("antes de pagar y después del armado (18/12/2026)", () => {
  const armado: OrderDraft = { pack: "armado", monto: 50000, nombre: "Juan", whatsapp: "3511234567" }

  it("'Revisá tu pedido' muestra los 10 días de soporte, sin el 'se vuelve a cobrar'", () => {
    const ctx = run([
      { type: "OPEN" },
      { type: "SELECT_CHIP", payload: "diamante", label: "Quiero Diamante" },
      { type: "SELECT_CHIP", payload: "reservar", label: "Sí, reservar" },
      { type: "SET_NAME", value: "Juan Perez" },
      { type: "SET_WHATSAPP", value: "3511234567" },
      { type: "SET_EMAIL", value: "juan@gmail.com" },
      { type: "PICK_SLOT", slotIso: SLOT },
    ])
    const review = ctx.messages[ctx.messages.length - 1].text
    expect(review).toContain("Revisá tu pedido")
    expect(review).toContain("10 días de soporte")
    expect(review).toContain("una sola vez")
    expect(review).not.toContain("se vuelve a cobrar")
  })

  it("el ¡Listo! del armado ofrece Diamante con un chip (pague con comprobante o con Mercado Pago)", () => {
    const viaMp = reduce(initialContext(), { type: "MP_RETURN", status: "success", draft: armado })
    expect(viaMp.state).toBe("confirmed")
    expect(lastChips(viaMp)).toEqual(["upsell_diamante"])
    expect(viaMp.messages[viaMp.messages.length - 1].text).toContain("*Diamante*")

    const viaComprobante = reduce(
      { ...initialContext(), state: "submitting", draft: armado },
      { type: "SUBMIT_OK", fileUrl: "https://x" },
    )
    expect(viaComprobante.state).toBe("confirmed")
    expect(lastChips(viaComprobante)).toEqual(["upsell_diamante"])
  })

  it("tocar 'Reservar Diamante' arranca una reserva NUEVA, sin reusar el pedido del armado", () => {
    const confirmed = reduce(initialContext(), { type: "MP_RETURN", status: "success", draft: armado })
    const ctx = reduce(confirmed, { type: "SELECT_CHIP", payload: "upsell_diamante", label: "Reservar Diamante" })
    expect(ctx.state).toBe("askName")
    expect(ctx.draft.pack).toBe("diamante")
    expect(ctx.draft.monto).toBe(85000)
    expect(ctx.draft.nombre).toBeUndefined()
    // la confirmación del armado sigue arriba, en el historial
    expect(ctx.messages.some((m) => m.text.includes("Recibí tu pedido de *Armado de PC*"))).toBe(true)
  })

  it("una optimización confirmada no ofrece nada: el ofrecimiento es solo del armado", () => {
    const confirmed = reduce(initialContext(), {
      type: "MP_RETURN",
      status: "success",
      draft: { pack: "platino", monto: 50000, nombre: "Juan", whatsapp: "3511234567", turno: SLOT },
    })
    expect(lastChips(confirmed)).toEqual([])
  })
})
