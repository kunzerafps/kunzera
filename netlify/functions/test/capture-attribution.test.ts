import { beforeEach, describe, expect, it, vi } from "vitest"
import { fakeGetStore, resetBlobsMock } from "./helpers/blobsMock"

vi.mock("@netlify/blobs", () => ({ getStore: (name: string) => fakeGetStore(name) }))

const { default: captureHandler } = await import("../capture-attribution.mts")
const { getAttribution } = await import("../lib/attribution")

function req(body: Record<string, unknown>, userAgent = "Mozilla/5.0 ComprdorReal") {
  return new Request("https://kunzera.com/api/capture-attribution", {
    method: "POST",
    headers: { "Content-Type": "application/json", "user-agent": userAgent },
    body: JSON.stringify(body),
  })
}

describe("capture-attribution", () => {
  beforeEach(() => {
    resetBlobsMock()
  })

  it("guarda la IP real del comprador (ctx.ip) y el user-agent del request, no inventados", async () => {
    const ctx = { ip: "201.201.201.201" } as any
    await captureHandler(req({ idempotencyKey: "attr-key-1" }, "Mozilla/5.0 Comprador"), ctx)

    const data = await getAttribution("attr-key-1")
    expect(data?.ip).toBe("201.201.201.201")
    expect(data?.userAgent).toBe("Mozilla/5.0 Comprador")
  })

  it("guarda fbp/fbc tal cual vienen del cliente, sin modificarlos", async () => {
    const ctx = { ip: "201.201.201.201" } as any
    await captureHandler(
      req({ idempotencyKey: "attr-key-2", fbp: "fb.1.111.222", fbc: "fb.1.111.IwAR_real" }),
      ctx,
    )

    const data = await getAttribution("attr-key-2")
    expect(data?.fbp).toBe("fb.1.111.222")
    expect(data?.fbc).toBe("fb.1.111.IwAR_real")
  })

  it("NO inventa fbc cuando el cliente no manda uno (sin fbclid real)", async () => {
    const ctx = { ip: "201.201.201.201" } as any
    await captureHandler(req({ idempotencyKey: "attr-key-3", fbp: "fb.1.111.222" }), ctx)

    const data = await getAttribution("attr-key-3")
    expect(data?.fbc).toBeUndefined()
  })

  it("guarda el visitorId (id del navegador) tal cual, para usarlo como external_id en la Compra", async () => {
    const ctx = { ip: "201.201.201.201" } as any
    await captureHandler(req({ idempotencyKey: "attr-key-vid", visitorId: "vid-abc-123" }), ctx)

    const data = await getAttribution("attr-key-vid")
    expect(data?.visitorId).toBe("vid-abc-123")
  })

  it("no guarda visitorId cuando el cliente no manda uno", async () => {
    const ctx = { ip: "201.201.201.201" } as any
    await captureHandler(req({ idempotencyKey: "attr-key-no-vid" }), ctx)

    const data = await getAttribution("attr-key-no-vid")
    expect(data?.visitorId).toBeUndefined()
  })

  it("una idempotencyKey inválida no se guarda", async () => {
    const ctx = { ip: "201.201.201.201" } as any
    await captureHandler(req({ idempotencyKey: "; drop table--" }), ctx)

    const data = await getAttribution("; drop table--")
    expect(data).toBeNull()
  })

  it("guarda utm_source/utm_medium/utm_campaign tal cual vienen", async () => {
    const ctx = { ip: "201.201.201.201" } as any
    await captureHandler(
      req({
        idempotencyKey: "attr-key-utm",
        utm_source: "facebook",
        utm_medium: "cpc",
        utm_campaign: "verano_promo",
      }),
      ctx,
    )

    const data = await getAttribution("attr-key-utm")
    expect(data?.utmSource).toBe("facebook")
    expect(data?.utmMedium).toBe("cpc")
    expect(data?.utmCampaign).toBe("verano_promo")
  })

  it("guarda utm_content (anuncio) y utm_term (conjunto)", async () => {
    const ctx = { ip: "201.201.201.201" } as any
    await captureHandler(
      req({
        idempotencyKey: "attr-key-utm-ad",
        utm_source: "meta",
        utm_campaign: "VENTAS",
        utm_content: "NOTEBOOKS_reel-1",
        utm_term: "amplio",
      }),
      ctx,
    )

    const data = await getAttribution("attr-key-utm-ad")
    expect(data?.utmContent).toBe("NOTEBOOKS_reel-1")
    expect(data?.utmTerm).toBe("amplio")
  })

  it("no guarda campos utm cuando el cliente no manda ninguno (visita directa)", async () => {
    const ctx = { ip: "201.201.201.201" } as any
    await captureHandler(req({ idempotencyKey: "attr-key-no-utm" }), ctx)

    const data = await getAttribution("attr-key-no-utm")
    expect(data?.utmSource).toBeUndefined()
    expect(data?.utmMedium).toBeUndefined()
    expect(data?.utmCampaign).toBeUndefined()
  })

  it("recorta un utm_campaign extremadamente largo en vez de guardarlo entero", async () => {
    const ctx = { ip: "201.201.201.201" } as any
    const huge = "x".repeat(500)
    await captureHandler(req({ idempotencyKey: "attr-key-long-utm", utm_source: huge }), ctx)

    const data = await getAttribution("attr-key-long-utm")
    expect(data?.utmSource?.length).toBe(100)
  })
})
