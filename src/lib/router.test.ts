import { afterEach, describe, expect, it, vi } from "vitest"
import {
  PAGINAS,
  avisarCambioDePagina,
  contarVistaAlVolver,
  irA,
  paginaActual,
  rutaDe,
  tituloDePestana,
} from "./router"

describe("menú", () => {
  it("tiene los 7 títulos del menú B, en orden", () => {
    expect(PAGINAS.map((p) => p.titulo)).toEqual([
      "Inicio",
      "Planes",
      "Armá tu PC",
      "Analizá tu PC",
      "Cómo hago mi trabajo",
      "Reseñas",
      "FAQ",
    ])
  })
})

describe("rutaDe — qué página muestra cada dirección", () => {
  it.each([
    ["/", "/"],
    ["", "/"],
    ["/planes", "/planes"],
    ["/planes/", "/planes"],
    ["/PLANES", "/planes"],
    ["/arma-tu-pc", "/arma-tu-pc"],
    ["/analiza-tu-pc", "/analiza-tu-pc"],
    ["/como-trabajo", "/como-trabajo"],
    ["/resenas", "/resenas"],
    ["/faq", "/faq"],
    ["/FAQ/", "/faq"],
    ["/planes?utm_source=meta", "/planes"],
    ["/como-trabajo#how", "/como-trabajo"],
    // links viejos de los anuncios que llevaban a los precios
    ["/packs", "/planes"],
    ["/PACKS/", "/planes"],
    ["/precios", "/planes"],
    ["/pricing", "/planes"],
    ["/plan", "/planes"],
    ["/packs/oro", "/planes"],
  ])("%s -> %s", (path, pagina) => {
    expect(rutaDe(path)).toBe(pagina)
  })

  it.each(["/reservar", "/analizador", "/programa", "/quien-soy", "/privacidad.html", "/admin", "/foo", "/constructor", "/toString", "/__proto__"])(
    "%s no es una página de la web",
    (path) => {
      expect(rutaDe(path)).toBeNull()
    },
  )
})

describe("irA — cambiar de página", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  function setup(pathname: string) {
    const win: any = new EventTarget()
    const pushed: string[] = []
    const scrolls: unknown[] = []
    let avisos = 0
    win.location = { pathname }
    win.history = {
      pushState: (_s: unknown, _t: string, url: string) => {
        pushed.push(url)
        win.location.pathname = url
      },
    }
    win.scrollTo = (...args: unknown[]) => {
      scrolls.push(args)
    }
    win.addEventListener("kz:pagina", () => {
      avisos++
    })
    vi.stubGlobal("window", win)
    return {
      pushed,
      scrolls,
      avisos: () => avisos,
    }
  }

  it("cambia la dirección, avisa y arranca desde arriba", () => {
    const h = setup("/")
    irA("/planes")
    expect(h.pushed).toEqual(["/planes"])
    expect(h.avisos()).toBe(1)
    expect(paginaActual()).toBe("/planes")
    expect(h.scrolls).toEqual([[0, 0]])
  })

  it("si ya estás en esa página (aunque sea por /packs), solo sube", () => {
    const h = setup("/packs")
    irA("/planes")
    expect(h.pushed).toEqual([])
    expect(h.avisos()).toBe(0)
    expect(h.scrolls).toEqual([[{ top: 0, behavior: "smooth" }]])
  })

  it("una dirección que no es página (/reservar) cuenta como Inicio", () => {
    setup("/reservar")
    expect(paginaActual()).toBe("/")
  })
})

describe("título de la pestaña (propuesta 7)", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("cada página tiene el suyo, distinto y con la marca", () => {
    const titulos = PAGINAS.map((p) => p.pestana)
    expect(new Set(titulos).size).toBe(PAGINAS.length)
    for (const t of titulos) expect(t).toContain("Kunzera")
  })

  it("Inicio queda con el de index.html", () => {
    expect(tituloDePestana("/")).toBe("Kunzera · Optimización de PC gamer remota")
  })

  it("irA lo cambia antes de cambiar la dirección (el PageView ya lo lleva)", () => {
    const doc = { title: tituloDePestana("/") }
    let tituloAlCambiar = ""
    const win: any = new EventTarget()
    win.location = { pathname: "/" }
    win.history = {
      pushState: (_s: unknown, _t: string, url: string) => {
        tituloAlCambiar = doc.title
        win.location.pathname = url
      },
    }
    win.scrollTo = () => {}
    vi.stubGlobal("window", win)
    vi.stubGlobal("document", doc)
    irA("/resenas")
    expect(tituloAlCambiar).toBe("Reseñas · Kunzera")
  })
})

describe("Meta: PageView al cambiar de página", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  function setupMeta(pathname: string, opts: { staff?: boolean; pixelRoto?: boolean } = {}) {
    const win: any = new EventTarget()
    win.location = { pathname, search: "", hash: "" }
    win.history = {
      pushState: (_s: unknown, _t: string, url: string) => {
        win.location.pathname = url
      },
    }
    win.scrollTo = () => {}
    win.__kunzeraVid = "vid-test"
    const fbq = vi.fn((..._args: unknown[]) => {
      if (opts.pixelRoto) throw new Error("píxel roto")
    })
    win.fbq = fbq
    const memoria = (m: Map<string, string>) => ({
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
      removeItem: (k: string) => void m.delete(k),
    })
    const local = new Map<string, string>()
    if (opts.staff) local.set("kz_staff", String(Date.now()))
    const fetchSpy = vi.fn((..._args: unknown[]) => Promise.resolve(new Response(null)))
    vi.stubGlobal("window", win)
    vi.stubGlobal("localStorage", memoria(local))
    vi.stubGlobal("sessionStorage", memoria(new Map()))
    vi.stubGlobal("document", { title: "", cookie: "_fbp=fb.1.1700000000000.123" })
    vi.stubGlobal("fetch", fetchSpy)
    // La página en la que entró ya la contó index.html.
    avisarCambioDePagina()
    return {
      win,
      fbq,
      pageViews: () => fbq.mock.calls.filter((c) => c[1] === "PageView"),
      copias: () =>
        fetchSpy.mock.calls
          .filter((c) => c[0] === "/api/capi-pageview")
          .map((c) => JSON.parse(String((c[1] as RequestInit).body))),
    }
  }

  it("irA manda el PageView del navegador y su copia del servidor, con el mismo eventID y la página nueva", () => {
    const h = setupMeta("/")
    irA("/planes")
    expect(h.pageViews()).toHaveLength(1)
    const [metodo, , params, opciones] = h.pageViews()[0] as [string, string, unknown, { eventID: string }]
    expect(metodo).toBe("track")
    expect(params).toEqual({})
    expect(opciones.eventID).toBeTruthy()
    expect(h.copias()).toEqual([
      { eventId: opciones.eventID, fbp: "fb.1.1700000000000.123", externalId: "vid-test", path: "/planes" },
    ])
  })

  it("cada cambio de página es un PageView aparte, con su propio eventID", () => {
    const h = setupMeta("/")
    irA("/planes")
    irA("/faq")
    const ids = h.copias().map((c) => c.eventId)
    expect(h.copias().map((c) => c.path)).toEqual(["/planes", "/faq"])
    expect(new Set(ids).size).toBe(2)
  })

  it("atrás/adelante a otra página: un PageView; si sigue en la misma (un #ancla): ninguno", () => {
    const h = setupMeta("/planes")
    h.win.location.pathname = "/faq"
    contarVistaAlVolver()
    expect(h.pageViews()).toHaveLength(1)
    expect(h.copias()[0].path).toBe("/faq")
    contarVistaAlVolver()
    expect(h.pageViews()).toHaveLength(1)
  })

  it("cuando la web solo limpia la dirección (/reservar/platino → /) no es una visita nueva; tocar Planes después sí", () => {
    const h = setupMeta("/reservar/platino")
    h.win.location.pathname = "/" // deeplink.ts limpia la dirección
    avisarCambioDePagina()
    contarVistaAlVolver()
    expect(h.pageViews()).toHaveLength(0)
    irA("/planes")
    expect(h.pageViews()).toHaveLength(1)
  })

  it("/packs/platino → /planes (deeplink.ts) tampoco es una visita nueva; tocar Inicio después sí", () => {
    const h = setupMeta("/packs/platino") // muestra Planes
    h.win.location.pathname = "/planes"
    avisarCambioDePagina()
    contarVistaAlVolver()
    expect(h.pageViews()).toHaveLength(0)
    irA("/")
    expect(h.pageViews()).toHaveLength(1)
  })

  it("tocar la página en la que ya está no manda nada", () => {
    const h = setupMeta("/planes")
    irA("/planes")
    expect(h.fbq).not.toHaveBeenCalled()
    expect(h.copias()).toHaveLength(0)
  })

  it("sesión del equipo: ni PageView ni copia", () => {
    const h = setupMeta("/", { staff: true })
    irA("/planes")
    expect(h.fbq).not.toHaveBeenCalled()
    expect(h.copias()).toHaveLength(0)
  })

  it("si el píxel falla, la página cambia igual y la copia del servidor sale igual", () => {
    const h = setupMeta("/", { pixelRoto: true })
    irA("/faq")
    expect(h.win.location.pathname).toBe("/faq")
    expect(h.copias()).toHaveLength(1)
  })
})
