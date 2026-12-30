import { beforeEach, describe, expect, it, vi } from "vitest"
import { fakeGetStore, resetBlobsMock } from "./helpers/blobsMock"
import { installFetchMock, jsonResponse } from "./helpers/fetchMock"
import type { Order, Pack } from "../../../src/types/order"

// Como en Netlify: en una PC argentina, olvidarse la zona horaria no se notaría.
process.env.TZ = "UTC"

// Como Blobs de verdad: guarda texto, y lo devuelve como objeto solo si se lo piden con type "json".
const blobs = (name: string) => {
  const s = fakeGetStore(name)
  return {
    ...s,
    get: async (key: string, opts?: { type?: string }) => {
      const v = await s.get(key)
      return opts?.type === "json" && typeof v === "string" ? JSON.parse(v) : v
    },
    setJSON: (key: string, value: unknown) => s.set(key, JSON.stringify(value)),
  }
}
vi.mock("@netlify/blobs", () => ({ getStore: (name: string) => blobs(name) }))

const sheet = vi.hoisted(() => ({ orders: [] as unknown[] }))
vi.mock("../lib/sheetOrders", () => ({ getSheetOrders: async () => sheet.orders }))

const discord = vi.hoisted(() => ({ sent: [] as string[], keys: new Set<string>() }))
vi.mock("../lib/discordAlert", () => ({
  notifyDiscord: async (key: string, content: string) => {
    if (discord.keys.has(key)) return
    discord.keys.add(key)
    discord.sent.push(content)
  },
}))
vi.mock("../lib/confirmedSale", () => ({ sendConfirmedSale: async () => ({ ok: true }) }))

import handler from "../transfer-check.mts"
import { armarMailTurno, mandarMailsDeTurno, reservasParaMail, type EstadoMails } from "../lib/turnoMail"

const MIN = 60000
const NOW = Date.now()
const fm = installFetchMock()
const ok = () => jsonResponse({ id: "m1" })
const resend = { respuesta: (_destino: string): Response | Promise<Response> => ok() }

function order(key: string, minutesAgo: number, extra: Partial<Order> = {}): Order {
  return {
    timestamp: new Date(NOW - minutesAgo * MIN).toISOString(),
    nombre: "juan pérez",
    whatsapp: "1123456789",
    discord: "-",
    plan: "diamante",
    monto: 70000,
    turno: new Date(NOW + 300 * MIN).toISOString(),
    comprobante: "",
    estado: "pendiente",
    idempotencykey: key,
    ...extra,
  }
}

const conMail = (key: string, email = `${key}@correo.com`) =>
  blobs("attribution-data").setJSON(key, { email, capturedAt: NOW })
const mails = () =>
  fm.callsTo("api.resend.com").map((c) => ({
    ...(JSON.parse(String(c.init?.body)) as { from: string; to: string[]; bcc?: string[]; subject: string; html: string; text: string }),
    clave: (c.init?.headers as Record<string, string>)["Idempotency-Key"],
  }))
const said = (text: string) => discord.sent.filter((m) => m.includes(text))

beforeEach(async () => {
  resetBlobsMock()
  fm.reset()
  discord.sent = []
  discord.keys.clear()
  sheet.orders = []
  resend.respuesta = ok
  fm.on("api.resend.com/emails", () => resend.respuesta(JSON.parse(String(fm.calls[fm.calls.length - 1].init?.body)).to[0]))
  fm.on("api.mercadopago.com", () => jsonResponse({ results: [] }))
  process.env.RESEND_API_KEY = "re_test"
  process.env.MP_ACCESS_TOKEN = "test"
  // Como si el robot ya viniera corriendo hace una hora.
  await blobs("transfer-check").setJSON("state", { verdicts: {}, backfillDone: true, mailsDesde: NOW - 60 * MIN })
})

describe("armarMailTurno", () => {
  // 17:20 UTC = 14:20 en Argentina.
  const turno = "2027-01-02T17:20:00.000Z"

  it("dice día, hora de Argentina y pack, en el asunto y adentro", () => {
    const m = armarMailTurno(order("a", 1, { turno }))
    expect(m.subject).toBe("Turno reservado: sábado 2 de enero, 14:20 hs")
    for (const parte of [m.html, m.text]) {
      expect(parte).toContain("¡Listo, Juan!")
      expect(parte).toContain("Sábado 2 de enero")
      expect(parte).toContain("14:20 hs")
      expect(parte).toContain("Pack Diamante · hora de Argentina")
      expect(parte).toContain("No hace falta que me escribas para confirmar")
      expect(parte).toContain("24 horas de anticipación")
      expect(parte).toContain("10 días de soporte")
    }
  })

  it("cerca de medianoche no se corre de día", () => {
    expect(armarMailTurno(order("a", 1, { turno: "2027-01-03T02:30:00.000Z" })).subject).toContain("sábado 2 de enero, 23:30")
  })

  it("la videollamada de BIOS va solo en los packs con BIOS", () => {
    const habla = (plan: Pack) => armarMailTurno(order("a", 1, { turno, plan })).text.includes("BIOS")
    expect({ platino: habla("platino"), notebooks: habla("notebooks"), diamante: habla("diamante"), formateo: habla("formateo") }).toEqual({
      platino: false,
      notebooks: false,
      diamante: true,
      formateo: true,
    })
  })

  // La planilla guarda el precio base: con Mercado Pago el cliente pagó otro.
  it("no muestra el precio", () => {
    const m = armarMailTurno(order("a", 1, { turno }))
    expect(m.html + m.text).not.toMatch(/\$|70\.?000/)
  })

  it("Armado de PC no habla de turno ni de hora", () => {
    const m = armarMailTurno(order("a", 1, { turno, plan: "armado" }))
    expect(m.subject).toBe("Pedido recibido: Armado de PC")
    expect(m.text).toContain("24 a 48 hs")
    expect(m.text).not.toMatch(/turno|14:20|AnyDesk/)
  })

  it("lo que el cliente escribe en el nombre no puede meter links ni código", () => {
    const m = armarMailTurno(order("a", 1, { turno, nombre: "www.x.com/<b> pérez" }))
    expect(m.html + m.text).not.toContain("x.com")
    expect(armarMailTurno(order("a", 1, { turno, nombre: "" })).text).toContain("¡Listo!")
  })

  it("los links van a AnyDesk y al WhatsApp del negocio", () => {
    const { html, text } = armarMailTurno(order("a", 1, { turno }))
    expect(html).toContain('href="https://anydesk.com"')
    // El mail se lee en el celular: sin esto bajan la app equivocada.
    expect(text).toContain("AnyDesk en tu PC desde anydesk.com.")
    expect(html).toContain('href="https://wa.me/5493382677871"')
    expect(text).not.toMatch(/\]\(/)
  })
})

describe("mail de confirmación en el robot", () => {
  it("le llega a cada reserva nueva, una sola vez", async () => {
    sheet.orders = [order("ana", 1)]
    await conMail("ana")
    await handler()
    await handler()
    expect(mails()).toHaveLength(1)
    expect(mails()[0]).toMatchObject({ from: "KUNZERA <turnos@kunzera.com>", to: ["ana@correo.com"], clave: "turno-ana" })
    expect(fm.callsTo("api.resend.com")[0].init).toMatchObject({ method: "POST", headers: { Authorization: "Bearer re_test" } })
  })

  it("también con Mercado Pago, y uno solo si la fila quedó duplicada", async () => {
    sheet.orders = [order("mp", 1, { estado: "confirmado" }), order("mp", 1)]
    await conMail("mp")
    await blobs("payment-methods").set("mp", "mercadopago")
    await handler()
    expect(mails()).toHaveLength(1)
  })

  it("la primera corrida no les escribe a los que ya habían reservado, y sí a los que reservan después", async () => {
    await blobs("transfer-check").setJSON("state", { verdicts: {}, backfillDone: true })
    sheet.orders = [order("vieja", 10)]
    await conMail("vieja")
    await handler()
    await handler()
    expect(mails()).toHaveLength(0)
    sheet.orders = [...sheet.orders, order("nueva", 0, { timestamp: new Date().toISOString() })]
    await conMail("nueva")
    vi.spyOn(Date, "now").mockReturnValue(Date.now() + 2 * MIN)
    await handler()
    expect(mails().map((m) => m.to[0])).toEqual(["nueva@correo.com"])
  })

  it("no manda si no hay mail, si el turno ya pasó o si la reserva es vieja (hasta 6 horas sí)", async () => {
    await blobs("transfer-check").setJSON("state", { verdicts: {}, backfillDone: true, mailsDesde: 1 })
    sheet.orders = [
      order("sinmail", 1),
      order("paso", 30, { turno: new Date(NOW - 5 * MIN).toISOString() }),
      order("vieja", 7 * 60),
      order("demorada", 5 * 60),
    ]
    await conMail("paso")
    await conMail("vieja")
    await conMail("demorada")
    await handler()
    expect(mails().map((m) => m.to[0])).toEqual(["demorada@correo.com"])
    expect(said("mail")).toHaveLength(0)
  })

  it("una reserva falsa con la clave de otra persona no le manda nada a esa persona", async () => {
    const estado: EstadoMails = { mailsDesde: NOW - 60 * MIN }
    // La clave exacta de una reserva vieja, y variantes que Blobs lee como la misma.
    expect(reservasParaMail([order("ana", 5000), order("ana", 1)], estado, NOW)).toEqual([])
    expect(reservasParaMail([order("ana#1", 1), order("zz/../ana", 1), order("ana\n", 1)], estado, NOW)).toEqual([])
    expect(reservasParaMail([order("ana", 1)], estado, NOW)).toHaveLength(1)
  })

  it("las que no tienen mail no traban a las demás", async () => {
    sheet.orders = [...["s1", "s2", "s3", "s4", "s5"].map((k) => order(k, 2)), order("ana", 3)]
    await conMail("ana")
    await handler()
    expect(mails().map((m) => m.to[0])).toEqual(["ana@correo.com"])
  })

  it("si Resend está caído avisa una vez, reintenta y no frena el control de transferencias", async () => {
    sheet.orders = [order("ana", 12), order("beto", 12)]
    await conMail("ana")
    await conMail("beto")
    resend.respuesta = () => jsonResponse({ message: "caído" }, 500)
    await handler()
    await handler()
    expect(said("No está saliendo el mail")).toHaveLength(1)
    expect(said("Transferencia sospechosa")).toHaveLength(2)

    fm.calls.length = 0
    resend.respuesta = ok
    await handler()
    await handler()
    expect(mails().map((m) => m.to[0]).sort()).toEqual(["ana@correo.com", "beto@correo.com"])
  })

  it("una falla suelta se arregla en la corrida siguiente sin molestar a Eze", async () => {
    sheet.orders = [order("ana", 1)]
    await conMail("ana")
    resend.respuesta = () => jsonResponse({ message: "caído" }, 500)
    await handler()
    resend.respuesta = ok
    await handler()
    await handler()
    expect(mails()).toHaveLength(2) // el que falló y el que salió
    expect(discord.sent).toHaveLength(0)
  })

  it("las que Resend rechaza no traban a las que entran después", async () => {
    const malas = ["m1", "m2", "m3", "m4", "m5"]
    sheet.orders = malas.map((k) => order(k, 20))
    for (const k of [...malas, "ana"]) await conMail(k)
    resend.respuesta = (destino) => (destino.startsWith("m") ? jsonResponse({ message: "Invalid `from` field" }, 422) : ok())
    await handler()
    sheet.orders = [...sheet.orders, order("ana", 1)]
    fm.calls.length = 0
    await handler()
    expect(mails()[0].to).toEqual(["ana@correo.com"])
    // Es un problema nuestro, no del mail del cliente: se avisa como tal y se sigue intentando.
    expect(said("mal escrito")).toHaveLength(0)
    expect(said("No está saliendo el mail")).toHaveLength(1)
    expect(mails().length).toBeGreaterThan(1)
  })

  it("si la planilla tardó mucho no empieza envíos: la función tiene ~30 s en total", async () => {
    await conMail("ana")
    const estado: EstadoMails = { mailsDesde: NOW - 60 * MIN }
    await mandarMailsDeTurno([order("ana", 1)], estado, Date.now() - 19000)
    expect(mails()).toHaveLength(0)
    // 16,4 s es lo que puede llevar leer la planilla: ahí todavía se manda.
    await mandarMailsDeTurno([order("ana", 1)], estado, Date.now() - 16400)
    expect(mails()).toHaveLength(1)
  })

  it.each([400, 422])("una dirección inválida (%i) no se reintenta y se avisa", async (status) => {
    sheet.orders = [order("ana", 1)]
    await conMail("ana")
    resend.respuesta = () => jsonResponse({ name: "validation_error", message: "Invalid `to` field. The email address needs to follow the format." }, status)
    await handler()
    await handler()
    expect(mails()).toHaveLength(1)
    expect(said("mal escrito")).toHaveLength(1)
  })

  it("si se corta la conexión con Resend avisa igual y sigue con las demás", async () => {
    sheet.orders = [order("ana", 12), order("beto", 13)]
    await conMail("ana")
    await conMail("beto")
    resend.respuesta = (destino) => {
      if (destino === "ana@correo.com") throw new TypeError("fetch failed")
      return ok()
    }
    await handler()
    expect(said("No está saliendo el mail")).toHaveLength(1)
    expect(mails().map((m) => m.to[0])).toEqual(["ana@correo.com", "beto@correo.com"])
  })

  it("el pedido a Resend tiene tope de tiempo: si se cuelga, la corrida igual termina", async () => {
    const tope = vi.spyOn(AbortSignal, "timeout")
    sheet.orders = [order("ana", 1)]
    await conMail("ana")
    await handler()
    expect(fm.callsTo("api.resend.com")[0].init?.signal).toBe(tope.mock.results[0].value)
    expect(tope.mock.calls[0][0]).toBeLessThanOrEqual(6000)
  })

  it("si Resend tarda, los controles no lo esperan y lo mandado queda guardado en esa misma corrida", async () => {
    sheet.orders = [order("ana", 12)]
    await conMail("ana")
    let contestar = () => {}
    resend.respuesta = () => new Promise<Response>((listo) => (contestar = () => listo(ok())))
    const corrida = handler()
    await vi.waitFor(() => expect(said("Transferencia sospechosa")).toHaveLength(1))
    contestar()
    await corrida
    expect(await blobs("transfer-check").get("state", { type: "json" })).toMatchObject({ mails: { ana: expect.any(Number) } })
  })

  it("si al otro día sigue caído, vuelve a avisar", async () => {
    resend.respuesta = () => jsonResponse({ message: "caído" }, 500)
    for (const dia of [0, 1]) {
      vi.spyOn(Date, "now").mockReturnValue(NOW + dia * 24 * 60 * MIN)
      sheet.orders = [order(`r${dia}`, 12 - dia * 24 * 60, { turno: new Date(NOW + 72 * 60 * MIN).toISOString() })]
      await conMail(`r${dia}`)
      await handler()
      await handler()
    }
    expect(said("No está saliendo el mail")).toHaveLength(2)
  })

  it("si Resend dice que esa clave ya se usó, cuenta como mandado", async () => {
    sheet.orders = [order("ana", 1)]
    await conMail("ana")
    resend.respuesta = () => jsonResponse({ message: "idempotency" }, 409)
    await handler()
    await handler()
    expect(mails()).toHaveLength(1)
    expect(discord.sent).toHaveLength(0)
  })

  it("si Resend dice que el primer envío sigue en curso, no lo da por mandado", async () => {
    sheet.orders = [order("ana", 1)]
    await conMail("ana")
    resend.respuesta = () =>
      jsonResponse({ statusCode: 409, message: "Same idempotency key used while original request is still in progress.", name: "concurrent_idempotent_requests" }, 409)
    await handler()
    resend.respuesta = ok
    await handler()
    await handler()
    expect(mails()).toHaveLength(2) // el que no salió y el reintento
    expect(discord.sent).toHaveLength(0)
  })

  it("sin la clave de Resend avisa y no rompe nada", async () => {
    delete process.env.RESEND_API_KEY
    sheet.orders = [order("ana", 12)]
    await conMail("ana")
    await handler()
    expect(mails()).toHaveLength(0)
    expect(said("RESEND_API_KEY")).toHaveLength(1)
  })

  it("solo los primeros 3 van con copia a Eze, y salen de a 4 por corrida", async () => {
    const claves = ["r1", "r2", "r3", "r4", "r5"]
    sheet.orders = claves.map((k) => order(k, 1))
    for (const k of claves) await conMail(k)
    await handler()
    expect(mails()).toHaveLength(4)
    await handler()
    expect(mails().map((m) => !!m.bcc)).toEqual([true, true, true, false, false])
  })
})
