import { beforeEach, describe, expect, it, vi } from "vitest"
import { fakeGetStore, resetBlobsMock } from "./helpers/blobsMock"
import { installFetchMock, jsonResponse } from "./helpers/fetchMock"

vi.mock("@netlify/blobs", () => ({ getStore: (name: string) => fakeGetStore(name) }))
// El precio real todavía es 0 (sin definir): para probar se fija uno.
vi.mock("../../../src/lib/licencia", async (orig) => {
  const real = (await orig()) as Record<string, unknown>
  return { ...real, LICENCIA_PC: { nombre: "KUNZERA PC", precio: 50000, dias: 30 } }
})

const { default: pago } = await import("../licencia-pago.mts")
const { default: webhook } = await import("../licencia-webhook.mts")
const { default: estado } = await import("../licencia-estado.mts")

const REF = "LIC-1234abcd-5678-90ef"
const CTX = {} as any
const PAGO_OK = {
  id: 999001,
  status: "approved",
  external_reference: REF,
  transaction_amount: 57000,
  currency_id: "ARS",
  metadata: { tipo: "licencia_pc", email: "comprador@mail.com" },
}

function post(url: string, body: unknown) {
  return new Request(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
}

describe("venta de licencia KUNZERA PC", () => {
  let fm: ReturnType<typeof installFetchMock>

  beforeEach(() => {
    resetBlobsMock()
    process.env.MP_ACCESS_TOKEN = "TEST-token"
    process.env.LICENCIAS_EMITIR_TOKEN = "tok"
    process.env.LICENCIAS_URL = "https://lic.example"
    process.env.MP_DISCORD_WEBHOOK_URL = "https://discord.example/hook"
    delete process.env.RESEND_API_KEY
    fm = installFetchMock()
    fm.on("discord.example", () => new Response(null, { status: 204 }))
  })

  it("licencia-pago crea la preferencia con el precio del servidor, sin turno y con su propio webhook", async () => {
    fm.on("api.mercadopago.com/checkout/preferences", () => jsonResponse({ init_point: "https://mp/pagar" }))
    const r = await pago(post("https://kunzera.com/api/licencia-pago", { email: "a@b.com", ref: REF }), CTX)
    expect(await r.json()).toEqual({ ok: true, init_point: "https://mp/pagar" })
    const pref = JSON.parse(String(fm.callsTo("checkout/preferences")[0].init?.body))
    expect(pref.items[0].unit_price).toBe(57000) // 50.000 + comision MP
    expect(pref.external_reference).toBe(REF)
    expect(pref.metadata).toEqual({ tipo: "licencia_pc", email: "a@b.com" })
    expect(pref.metadata.turno).toBeUndefined()
    expect(pref.notification_url).toBe("https://kunzera.com/api/licencia-webhook")
    expect(pref.back_urls.success).toContain("/programa?ref=" + REF)
  })

  it("licencia-pago rechaza email o ref inválidos", async () => {
    expect((await pago(post("https://kunzera.com/api/licencia-pago", { email: "nope", ref: REF }), CTX)).status).toBe(400)
    expect((await pago(post("https://kunzera.com/api/licencia-pago", { email: "a@b.com", ref: "x" }), CTX)).status).toBe(400)
    expect(fm.callsTo("mercadopago").length).toBe(0)
  })

  it("webhook con pago aprobado pide el código, lo guarda y avisa; el estado lo devuelve", async () => {
    fm.on("api.mercadopago.com/v1/payments/999001", () => jsonResponse(PAGO_OK))
    fm.on("lic.example/emitir", () => jsonResponse({ ok: true, licenseKey: "KUN-AAAAA-BBBBB-CCCCC-DDDDD" }))
    await webhook(post("https://kunzera.com/api/licencia-webhook", { type: "payment", data: { id: "999001" } }), CTX)

    const emitir = fm.callsTo("lic.example/emitir")
    expect(emitir.length).toBe(1)
    expect((emitir[0].init?.headers as Record<string, string>).Authorization).toBe("Bearer tok")
    expect(JSON.parse(String(emitir[0].init?.body))).toMatchObject({ ref: REF, producto: "pc", dias: 30 })
    expect(String(fm.callsTo("discord.example")[0].init?.body)).toContain("KUN-AAAAA-BBBBB-CCCCC-DDDDD")

    const e = await estado(new Request(`https://kunzera.com/api/licencia-estado?ref=${REF}`), CTX)
    expect(await e.json()).toEqual({ estado: "lista", codigo: "KUN-AAAAA-BBBBB-CCCCC-DDDDD" })
  })

  it("aviso repetido de MP no pide un segundo código", async () => {
    fm.on("api.mercadopago.com/v1/payments/999001", () => jsonResponse(PAGO_OK))
    fm.on("lic.example/emitir", () => jsonResponse({ ok: true, licenseKey: "KUN-AAAAA-BBBBB-CCCCC-DDDDD" }))
    await webhook(post("https://kunzera.com/api/licencia-webhook", { type: "payment", data: { id: "999001" } }), CTX)
    await webhook(post("https://kunzera.com/api/licencia-webhook", { type: "payment", data: { id: "999001" } }), CTX)
    expect(fm.callsTo("lic.example/emitir").length).toBe(1)
  })

  it("monto menor al precio: no emite y avisa", async () => {
    fm.on("api.mercadopago.com/v1/payments/999001", () => jsonResponse({ ...PAGO_OK, transaction_amount: 100 }))
    await webhook(post("https://kunzera.com/api/licencia-webhook", { type: "payment", data: { id: "999001" } }), CTX)
    expect(fm.callsTo("lic.example").length).toBe(0)
    expect(String(fm.callsTo("discord.example")[0].init?.body)).toContain("monto raro")
  })

  it("pago de una reserva (sin tipo licencia) se ignora", async () => {
    fm.on("api.mercadopago.com/v1/payments/999001", () => jsonResponse({ ...PAGO_OK, metadata: { nombre: "x", turno: "y" } }))
    await webhook(post("https://kunzera.com/api/licencia-webhook", { type: "payment", data: { id: "999001" } }), CTX)
    expect(fm.callsTo("lic.example").length).toBe(0)
  })

  it("pago pendiente: no emite todavía", async () => {
    fm.on("api.mercadopago.com/v1/payments/search", () => jsonResponse({ results: [{ ...PAGO_OK, status: "in_process" }] }))
    const e = await estado(new Request(`https://kunzera.com/api/licencia-estado?ref=${REF}`), CTX)
    expect(await e.json()).toEqual({ estado: "pendiente" })
    expect(fm.callsTo("lic.example").length).toBe(0)
  })

  it("si el webhook no llegó, el estado busca el pago en MP y emite igual", async () => {
    fm.on("api.mercadopago.com/v1/payments/search", () => jsonResponse({ results: [PAGO_OK] }))
    fm.on("lic.example/emitir", () => jsonResponse({ ok: true, licenseKey: "KUN-ZZZZZ-BBBBB-CCCCC-DDDDD" }))
    const e = await estado(new Request(`https://kunzera.com/api/licencia-estado?ref=${REF}`), CTX)
    expect(await e.json()).toEqual({ estado: "lista", codigo: "KUN-ZZZZZ-BBBBB-CCCCC-DDDDD" })
  })

  it("servidor de licencias caído: avisa a Discord y el estado dice demora", async () => {
    fm.on("api.mercadopago.com/v1/payments/search", () => jsonResponse({ results: [PAGO_OK] }))
    fm.on("lic.example/emitir", () => new Response("boom", { status: 500 }))
    const e = await estado(new Request(`https://kunzera.com/api/licencia-estado?ref=${REF}`), CTX)
    expect(await e.json()).toEqual({ estado: "demora" })
    expect(String(fm.callsTo("discord.example")[0].init?.body)).toContain("no se pudo crear el código")
  })

  it("pago rechazado", async () => {
    fm.on("api.mercadopago.com/v1/payments/search", () => jsonResponse({ results: [{ ...PAGO_OK, status: "rejected" }] }))
    const e = await estado(new Request(`https://kunzera.com/api/licencia-estado?ref=${REF}`), CTX)
    expect(await e.json()).toEqual({ estado: "rechazado" })
  })

  it("pagó el precio base sin la comisión: no emite", async () => {
    fm.on("api.mercadopago.com/v1/payments/999001", () => jsonResponse({ ...PAGO_OK, transaction_amount: 50000 }))
    await webhook(post("https://kunzera.com/api/licencia-webhook", { type: "payment", data: { id: "999001" } }), CTX)
    expect(fm.callsTo("lic.example").length).toBe(0)
  })

  it("con Resend configurado manda el mail con el código (una vez) y queda anotado", async () => {
    process.env.RESEND_API_KEY = "re_test"
    fm.on("api.mercadopago.com/v1/payments/999001", () => jsonResponse(PAGO_OK))
    fm.on("lic.example/emitir", () => jsonResponse({ ok: true, licenseKey: "KUN-AAAAA-BBBBB-CCCCC-DDDDD" }))
    fm.on("api.resend.com/emails", () => jsonResponse({ id: "mail1" }))
    await webhook(post("https://kunzera.com/api/licencia-webhook", { type: "payment", data: { id: "999001" } }), CTX)
    await webhook(post("https://kunzera.com/api/licencia-webhook", { type: "payment", data: { id: "999001" } }), CTX)

    const mails = fm.callsTo("api.resend.com/emails")
    expect(mails.length).toBe(1)
    const h = mails[0].init?.headers as Record<string, string>
    expect(h["Idempotency-Key"]).toBe(`licencia/${REF}`)
    const m = JSON.parse(String(mails[0].init?.body))
    expect(m.to).toEqual(["comprador@mail.com"])
    expect(m.html).toContain("KUN-AAAAA-BBBBB-CCCCC-DDDDD")
    expect(m.html).toContain("https://kunzera.com/descargar-pc")
  })

  it("si el mail falla, avisa a Discord para mandarlo a mano y el código igual queda", async () => {
    process.env.RESEND_API_KEY = "re_test"
    fm.on("api.mercadopago.com/v1/payments/999001", () => jsonResponse(PAGO_OK))
    fm.on("lic.example/emitir", () => jsonResponse({ ok: true, licenseKey: "KUN-AAAAA-BBBBB-CCCCC-DDDDD" }))
    fm.on("api.resend.com/emails", () => new Response("domain not verified", { status: 403 }))
    await webhook(post("https://kunzera.com/api/licencia-webhook", { type: "payment", data: { id: "999001" } }), CTX)
    const discord = fm.callsTo("discord.example").map((c) => String(c.init?.body))
    expect(discord.some((b) => b.includes("No se pudo mandar el mail"))).toBe(true)
    const e = await estado(new Request(`https://kunzera.com/api/licencia-estado?ref=${REF}`), CTX)
    expect(await e.json()).toEqual({ estado: "lista", codigo: "KUN-AAAAA-BBBBB-CCCCC-DDDDD" })
  })

  it("ref inválida en estado", async () => {
    expect((await estado(new Request("https://kunzera.com/api/licencia-estado?ref=hola"), CTX)).status).toBe(400)
  })
})
