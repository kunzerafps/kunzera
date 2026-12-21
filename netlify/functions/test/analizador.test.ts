import { createHash } from "node:crypto"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { fakeGetStore, resetBlobsMock } from "./helpers/blobsMock"
import { installFetchMock, jsonResponse } from "./helpers/fetchMock"

vi.mock("@netlify/blobs", () => ({ getStore: (name: string) => fakeGetStore(name) }))

const { default: handler, ANALIZADOR_EXE_URL } = await import("../analizador.mts")

const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
const ANDROID = "Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1"
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15"

function req(query = "", opts: { ua?: string; method?: string; cookie?: string; path?: string } = {}) {
  const headers: Record<string, string> = { "user-agent": opts.ua ?? WINDOWS }
  if (opts.cookie) headers.cookie = opts.cookie
  return new Request(`https://kunzera.com${opts.path ?? "/analizador"}${query}`, {
    method: opts.method ?? "GET",
    headers,
  })
}

function ctx(extra: Record<string, unknown> = {}) {
  return { ip: "201.201.201.201", ...extra } as any
}

function sha256(s: string) {
  return createHash("sha256").update(s).digest("hex")
}

function eventoMandado(fm: ReturnType<typeof installFetchMock>, i = 0) {
  return JSON.parse(String(fm.callsTo("graph.facebook.com")[i].init?.body)).data[0]
}

function esLaDescarga(res: Response) {
  expect(res.status).toBe(302)
  expect(res.headers.get("location")).toBe(ANALIZADOR_EXE_URL)
  expect(res.headers.get("cache-control")).toBe("no-store")
}

describe("analizador: la descarga del programa avisa a Meta", () => {
  beforeEach(() => {
    resetBlobsMock()
    process.env.META_CAPI_ACCESS_TOKEN = "test-token"
    delete process.env.META_CAPI_TEST_EVENT_CODE
  })

  it("baja desde la web en una compu con Windows: manda al .exe y avisa con su id, IP y navegador", async () => {
    const fm = installFetchMock()
    fm.on("graph.facebook.com", () => jsonResponse({ events_received: 1 }))

    const res = await handler(req("?v=vid-compu-123"), ctx())

    esLaDescarga(res)
    const ev = eventoMandado(fm)
    expect(ev.event_name).toBe("descarga_analizador")
    expect(ev.action_source).toBe("website")
    expect(ev.event_source_url).toBe("https://kunzera.com/analizador")
    expect(ev.custom_data).toEqual({ content_name: "web" })
    expect(ev.user_data.external_id).toBe(sha256("vid-compu-123"))
    expect(ev.user_data.client_ip_address).toBe("201.201.201.201")
    expect(ev.user_data.client_user_agent).toBe(WINDOWS)
    expect(ev.event_id).toMatch(/^dl-[0-9a-f]{32}-\d{4}-\d{2}-\d{2}$/)
  })

  it("con el link que se mandó desde el celular: origen link_celular y el id del celular", async () => {
    const fm = installFetchMock()
    fm.on("graph.facebook.com", () => jsonResponse({}))

    await handler(req("?v=vid-del-celular&o=cel"), ctx())

    const ev = eventoMandado(fm)
    expect(ev.custom_data.content_name).toBe("link_celular")
    expect(ev.user_data.external_id).toBe(sha256("vid-del-celular"))
  })

  it("sin marca (escribieron kunzera.com/analizador a mano): origen directo, sin external_id", async () => {
    const fm = installFetchMock()
    fm.on("graph.facebook.com", () => jsonResponse({}))

    await handler(req(), ctx())

    const ev = eventoMandado(fm)
    expect(ev.custom_data.content_name).toBe("directo")
    expect(ev.user_data.external_id).toBeUndefined()
  })

  it("una marca rara en v se ignora (no se le cree al link)", async () => {
    const fm = installFetchMock()
    fm.on("graph.facebook.com", () => jsonResponse({}))

    await handler(req("?v=" + encodeURIComponent("<script>")), ctx())

    expect(eventoMandado(fm).user_data.external_id).toBeUndefined()
  })

  it("si la compu ya entró a la web, manda las cookies del píxel (_fbp/_fbc)", async () => {
    const fm = installFetchMock()
    fm.on("graph.facebook.com", () => jsonResponse({}))

    await handler(
      req("?v=vid-compu-123", { cookie: "otra=1; _fbp=fb.1.1700000000000.123456789; _fbc=fb.1.1700000000000.AbC.dEf" }),
      ctx(),
    )

    const ud = eventoMandado(fm).user_data
    expect(ud.fbp).toBe("fb.1.1700000000000.123456789")
    expect(ud.fbc).toBe("fb.1.1700000000000.AbC.dEf")
  })

  it("una cookie _fbp que no es del píxel no se manda", async () => {
    const fm = installFetchMock()
    fm.on("graph.facebook.com", () => jsonResponse({}))

    await handler(req("", { cookie: "_fbp=cualquiercosa" }), ctx())

    expect(eventoMandado(fm).user_data.fbp).toBeUndefined()
  })

  it.each([
    ["WhatsApp (vista previa del link)", "WhatsApp/2.24.10.80 A"],
    ["Facebook / Instagram (vista previa)", "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)"],
    ["iMessage (vista previa)", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_11_1) AppleWebKit/601.2.4 (KHTML, like Gecko) Version/9.0.1 Safari/601.2.4 facebookexternalhit/1.1 Facebot Twitterbot/1.0"],
    ["Telegram (vista previa)", "TelegramBot (like TwitterBot)"],
    ["Discord (vista previa)", "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)"],
    ["chequeo previo de Outlook", "Microsoft Office/16.0 (Windows NT 10.0; Microsoft Outlook 16.0.17328; Pro)"],
    ["Google", "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"],
    ["un programa", "curl/8.4.0"],
    ["sin navegador", ""],
  ])("%s: descarga sí, aviso no", async (_quien, ua) => {
    const fm = installFetchMock()
    fm.on("graph.facebook.com", () => jsonResponse({}))

    const res = await handler(req("?v=vid-compu-123", { ua }), ctx())

    esLaDescarga(res)
    expect(fm.callsTo("graph.facebook.com")).toHaveLength(0)
  })

  it.each([
    ["Android", ANDROID],
    ["iPhone", IPHONE],
    ["Mac", MAC],
  ])("en %s (el programa es solo para Windows): descarga sí, aviso no", async (_donde, ua) => {
    const fm = installFetchMock()
    fm.on("graph.facebook.com", () => jsonResponse({}))

    const res = await handler(req("?v=vid-compu-123", { ua }), ctx())

    esLaDescarga(res)
    expect(fm.callsTo("graph.facebook.com")).toHaveLength(0)
  })

  it("el navegador de adentro de Instagram en una compu sí cuenta (es una persona)", async () => {
    const fm = installFetchMock()
    fm.on("graph.facebook.com", () => jsonResponse({}))

    await handler(req("?v=vid-compu-123", { ua: WINDOWS + " Instagram 312.0.0.0" }), ctx())

    expect(fm.callsTo("graph.facebook.com")).toHaveLength(1)
  })

  it("un pedido que no es GET (HEAD): descarga sí, aviso no", async () => {
    const fm = installFetchMock()
    fm.on("graph.facebook.com", () => jsonResponse({}))

    const res = await handler(req("?v=vid-compu-123", { method: "HEAD" }), ctx())

    esLaDescarga(res)
    expect(fm.callsTo("graph.facebook.com")).toHaveLength(0)
  })

  it("del equipo (s=1): descarga sí, aviso no", async () => {
    const fm = installFetchMock()
    fm.on("graph.facebook.com", () => jsonResponse({}))

    const res = await handler(req("?s=1"), ctx())

    esLaDescarga(res)
    expect(fm.callsTo("graph.facebook.com")).toHaveLength(0)
  })

  it("la misma persona dos veces el mismo día: un solo aviso", async () => {
    const fm = installFetchMock()
    fm.on("graph.facebook.com", () => jsonResponse({}))

    await handler(req("?v=vid-compu-123"), ctx())
    const res = await handler(req("?v=vid-compu-123"), ctx())

    esLaDescarga(res)
    expect(fm.callsTo("graph.facebook.com")).toHaveLength(1)
  })

  it("dos personas distintas: dos avisos", async () => {
    const fm = installFetchMock()
    fm.on("graph.facebook.com", () => jsonResponse({}))

    await handler(req("?v=vid-persona-uno"), ctx())
    await handler(req("?v=vid-persona-dos"), ctx())

    expect(fm.callsTo("graph.facebook.com")).toHaveLength(2)
  })

  it("con la dirección en mayúscula (/Analizador, la pone sola el celular) funciona igual", async () => {
    const fm = installFetchMock()
    fm.on("graph.facebook.com", () => jsonResponse({}))

    const res = await handler(req("?v=vid-compu-123", { path: "/Analizador" }), ctx())

    esLaDescarga(res)
    expect(fm.callsTo("graph.facebook.com")).toHaveLength(1)
  })

  it("si Meta falla, la descarga sigue igual", async () => {
    const fm = installFetchMock()
    fm.on("graph.facebook.com", () => jsonResponse({ error: { message: "caído" } }, 500))

    const res = await handler(req("?v=vid-compu-123"), ctx())

    esLaDescarga(res)
  })

  it("si Meta ni contesta, la descarga no espera más de 1,5 s", async () => {
    vi.useFakeTimers()
    try {
      const fm = installFetchMock()
      fm.on("graph.facebook.com", () => new Promise<Response>(() => {}))

      const pendiente = handler(req("?v=vid-compu-123"), ctx())
      // El aviso tiene que llegar a Meta dentro de ESTA prueba: si no, sale
      // más tarde y cae en el fetch de la prueba siguiente (pasaba a veces,
      // con la máquina cargada).
      await vi.waitFor(() => expect(fm.callsTo("graph.facebook.com")).toHaveLength(1), { timeout: 5000 })
      await vi.advanceTimersByTimeAsync(1600)

      esLaDescarga(await pendiente)
    } finally {
      vi.useRealTimers()
    }
  })

  it("si la plataforma deja terminar el aviso después de responder (waitUntil), lo usa", async () => {
    const fm = installFetchMock()
    fm.on("graph.facebook.com", () => jsonResponse({}))
    const waitUntil = vi.fn()

    const res = await handler(req("?v=vid-compu-123"), ctx({ waitUntil }))

    esLaDescarga(res)
    expect(waitUntil).toHaveBeenCalledTimes(1)
    await waitUntil.mock.calls[0][0]
    expect(fm.callsTo("graph.facebook.com")).toHaveLength(1)
  })

  it("respeta el freno por IP para el aviso (la descarga nunca se frena)", async () => {
    const fm = installFetchMock()
    fm.on("graph.facebook.com", () => jsonResponse({}))

    for (let i = 0; i < 20; i++) {
      await handler(req(`?v=vid-freno-${i}`), ctx())
    }
    const res = await handler(req("?v=vid-freno-excedido"), ctx())

    esLaDescarga(res)
    expect(fm.callsTo("graph.facebook.com")).toHaveLength(20)
  })
})
