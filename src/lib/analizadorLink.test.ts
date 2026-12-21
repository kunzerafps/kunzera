import { afterEach, describe, expect, it, vi } from "vitest"
import { ANALIZADOR_URL, linkDelAnalizador } from "./analizadorLink"

// Entorno "node" (sin DOM): se arma a mano lo que leen isStaffSession y
// getVisitorId, igual que pixel.test.ts.
function setup(opts: { vid?: string; staff?: boolean; sinAlmacenamiento?: boolean } = {}) {
  const local = new Map<string, string>()
  if (opts.staff) local.set("kz_staff", String(Date.now()))
  const memoria = (m: Map<string, string>) => ({
    getItem: (k: string) => {
      if (opts.sinAlmacenamiento) throw new Error("modo privado")
      return m.get(k) ?? null
    },
    setItem: (k: string, v: string) => {
      if (opts.sinAlmacenamiento) throw new Error("modo privado")
      m.set(k, v)
    },
    removeItem: (k: string) => void m.delete(k),
  })
  vi.stubGlobal("window", {
    location: { search: "", hash: "", pathname: "/analiza-tu-pc" },
    ...(opts.vid ? { __kunzeraVid: opts.vid } : {}),
  })
  vi.stubGlobal("localStorage", memoria(local))
  vi.stubGlobal("sessionStorage", memoria(new Map()))
}

describe("linkDelAnalizador", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("botón de la compu: lleva el id de este navegador", () => {
    setup({ vid: "vid-compu-123" })
    expect(linkDelAnalizador("/analizador")).toBe("/analizador?v=vid-compu-123")
  })

  it("link que se manda desde el celular: id del celular y o=cel", () => {
    setup({ vid: "vid-del-celular" })
    expect(linkDelAnalizador(ANALIZADOR_URL, true)).toBe(
      "https://kunzera.com/analizador?v=vid-del-celular&o=cel",
    )
  })

  it("sesión del equipo: s=1 y sin id (el servidor no la cuenta)", () => {
    setup({ vid: "vid-de-eze", staff: true })
    expect(linkDelAnalizador("/analizador")).toBe("/analizador?s=1")
    expect(linkDelAnalizador(ANALIZADOR_URL, true)).toBe("https://kunzera.com/analizador?s=1")
  })

  it("sin id (modo privado): el link de siempre, y el del celular con o=cel", () => {
    setup({ sinAlmacenamiento: true })
    expect(linkDelAnalizador("/analizador")).toBe("/analizador")
    expect(linkDelAnalizador(ANALIZADOR_URL, true)).toBe("https://kunzera.com/analizador?o=cel")
  })
})
