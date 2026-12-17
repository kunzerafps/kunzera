import { useEffect, useRef, useState } from "react"
import { Check, Copy, Download, KeyRound, Loader2, ShieldCheck, Sliders, Gamepad2, Sparkles, ArrowLeft } from "lucide-react"
import { DESCARGA_PC, LICENCIA_PC, esEmailValido, esRefValida, totalLicenciaPc } from "../../lib/licencia"
import { MP_ALIAS, MP_ALIAS_TITULAR, waLink } from "../../lib/constants"

// 17/12: página /programa — venta de la licencia mensual de KUNZERA PC con Mercado Pago.
// Dos estados: (1) compra (email + botón) y (2) vuelta de Mercado Pago (?ref=...):
// pregunta a /api/licencia-estado hasta que el código está y lo muestra.

const PUNTOS = [
  { icon: Sparkles, t: "Optimización KUNZERA en un clic", d: "La misma configuración que uso en las optimizaciones a mano: más FPS, menos input lag y menos tirones." },
  { icon: Sliders, t: "O armala a tu medida", d: "Más de 160 ajustes por categoría, con el valor que elijas y una explicación de cada uno." },
  { icon: Gamepad2, t: "Juegos, limpieza y rendimiento", d: "Prioridad para tus juegos, limpieza profunda y tu PC en vivo (temperaturas y uso)." },
  { icon: ShieldCheck, t: "Con vuelta atrás", d: "La primera vez crea un punto de restauración para deshacer los cambios si algo no te convence." },
]

const fmt = (n: number) => "$" + n.toLocaleString("es-AR")

function nuevaRef(): string {
  const id = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36)
  return "LIC-" + id
}

export default function ProgramaPage() {
  const params = new URLSearchParams(window.location.search)
  const refVuelta = params.get("ref")
  const [email, setEmail] = useState("")
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState("")

  const precioDefinido = LICENCIA_PC.precio > 0
  const [metodo, setMetodo] = useState<"mp" | "transferencia">("mp")
  const [aliasCopiado, setAliasCopiado] = useState(false)

  async function copiarAlias() {
    try { await navigator.clipboard.writeText(MP_ALIAS); setAliasCopiado(true); setTimeout(() => setAliasCopiado(false), 2000) } catch { /* sin portapapeles */ }
  }

  // Transferencia: el código lo crea Eze a mano en el panel al ver el comprobante.
  function avisarTransferencia() {
    setError("")
    if (!esEmailValido(email)) return setError("Poné tu email: ahí te mandamos el código.")
    const msg = `Hola! Transferí ${fmt(LICENCIA_PC.precio)} por la licencia mensual de ${LICENCIA_PC.nombre}. Te mando el comprobante. Mi email: ${email.trim()}`
    window.open(waLink(msg), "_blank", "noopener")
  }

  async function comprar() {
    setError("")
    if (!esEmailValido(email)) return setError("Revisá el email: ahí te queda el comprobante de Mercado Pago.")
    setEnviando(true)
    const ref = nuevaRef()
    try { localStorage.setItem("kunzera_licencia_ref", ref) } catch { /* sin storage */ }
    try {
      const r = await fetch("/api/licencia-pago", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), ref }),
      })
      const data = (await r.json().catch(() => null)) as { ok?: boolean; init_point?: string } | null
      if (data?.ok && data.init_point) {
        window.location.href = data.init_point
        return
      }
      setError("No se pudo iniciar el pago. Probá de nuevo en un momento.")
    } catch {
      setError("No hay conexión. Revisá tu internet y probá de nuevo.")
    }
    setEnviando(false)
  }

  return (
    <div className="relative min-h-screen bg-[#08090a] text-white overflow-hidden">
      <div className="fixed inset-0 grid-bg pointer-events-none z-0" />
      <div className="fixed w-[500px] h-[500px] top-[-200px] left-[-200px] rounded-full pointer-events-none z-0" style={{ background: "radial-gradient(circle, rgba(197,12,12,0.3) 0%, transparent 65%)" }} />
      <div className="fixed w-[500px] h-[500px] top-[40%] right-[-200px] rounded-full pointer-events-none z-0" style={{ background: "radial-gradient(circle, rgba(162,15,15,0.25) 0%, transparent 65%)" }} />

      <div className="relative z-10 max-w-5xl mx-auto px-5 py-10 md:py-16">
        <a href="/" className="inline-flex items-center gap-2 text-white/60 hover:text-white text-sm mb-10">
          <ArrowLeft className="w-4 h-4" /> kunzera.com
        </a>

        {esRefValida(refVuelta) ? (
          <Resultado refCompra={refVuelta} estadoMp={params.get("mp")} />
        ) : (
          <>
            <div className="text-center mb-12">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-brand-950/60 border border-brand-500/40 text-brand-300 text-xs font-mono uppercase tracking-widest mb-6">
                Programa para Windows 10 y 11
              </div>
              <h1 className="font-display font-black text-4xl md:text-6xl mb-5 leading-tight heading-glow">
                <span className="text-gradient-red">KUNZERA</span> PC
              </h1>
              <p className="text-white/70 text-lg md:text-xl max-w-2xl mx-auto">
                Optimizá tu PC vos mismo, cuando quieras, con el mismo método que uso en cada optimización.
              </p>
            </div>

            <div className="grid md:grid-cols-2 gap-4 mb-12">
              {PUNTOS.map(({ icon: Icon, t, d }) => (
                <div key={t} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 flex gap-4">
                  <Icon className="w-6 h-6 text-brand-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold mb-1">{t}</div>
                    <div className="text-white/60 text-sm">{d}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Tarjeta de precio con el mismo formato que los planes (Pricing.tsx). El precio de
                lista es el de Mercado Pago; transferencia tiene descuento (nunca se muestra como
                "recargo de MP", mismo criterio que PaymentStep). */}
            <div className="max-w-md mx-auto rounded-3xl border border-brand-500/40 bg-gradient-to-b from-brand-950/60 to-black/60 p-8">
              <h3 className="font-display font-black text-2xl mb-3">{LICENCIA_PC.nombre}</h3>
              <div className="inline-block px-3 py-1 rounded-full text-xs font-bold mb-6 bg-brand-500/15 text-brand-300 border border-brand-500/40">
                Licencia mensual
              </div>

              <div className="mb-6">
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="font-display font-black text-5xl text-white">
                    {precioDefinido ? fmt(totalLicenciaPc()) : "Próximamente"}
                  </span>
                  {precioDefinido && <span className="text-white/40 text-sm">ARS</span>}
                </div>
                <div className="text-white/40 text-sm mt-1">Pago mensual · {LICENCIA_PC.dias} días · 1 PC</div>
                <div className="text-white/40 text-xs font-mono mt-2">💳 Mercado Pago · Transferencia</div>
                {precioDefinido && (
                  <div className="text-green-400 text-sm font-semibold mt-3">
                    Por transferencia: {fmt(LICENCIA_PC.precio)} (con descuento)
                  </div>
                )}
              </div>

              <ul className="text-sm text-white/70 space-y-2 mb-6">
                {["Con Mercado Pago, el código te llega al instante: en pantalla y por email", "Windows 10 y 11", "Las versiones nuevas incluidas mientras tu licencia esté vigente"].map((x) => (
                  <li key={x} className="flex gap-2"><Check className="w-4 h-4 text-green-400 shrink-0 mt-0.5" />{x}</li>
                ))}
              </ul>

              {precioDefinido && (
                <>
                  <div className="grid grid-cols-2 gap-2 mb-4">
                    {(["mp", "transferencia"] as const).map((m) => (
                      <button
                        key={m}
                        onClick={() => setMetodo(m)}
                        className={`rounded-xl py-2.5 text-sm font-semibold border ${metodo === m ? "border-brand-400 bg-brand-500/15 text-white" : "border-white/10 text-white/60 hover:text-white"}`}
                      >
                        {m === "mp" ? "Mercado Pago" : "Transferencia"}
                      </button>
                    ))}
                  </div>

                  <input
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    placeholder="Tu email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl bg-black/50 border border-white/15 px-4 py-3 mb-3 outline-none focus:border-brand-400"
                  />

                  {metodo === "mp" ? (
                    <button onClick={comprar} disabled={enviando} className="btn-primary w-full justify-center text-base disabled:opacity-60">
                      {enviando ? <Loader2 className="w-5 h-5 animate-spin" /> : <KeyRound className="w-5 h-5" />}
                      Pagar {fmt(totalLicenciaPc())} con Mercado Pago
                    </button>
                  ) : (
                    <div className="text-left">
                      <div className="rounded-xl bg-black/50 border border-white/15 p-4 mb-3">
                        <div className="text-white/50 text-xs mb-1">Transferí {fmt(LICENCIA_PC.precio)} al alias</div>
                        <button onClick={copiarAlias} className="w-full flex items-center justify-between font-mono text-lg">
                          {MP_ALIAS} {aliasCopiado ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4 text-white/50" />}
                        </button>
                        <div className="text-white/40 text-xs mt-1">Titular: {MP_ALIAS_TITULAR}</div>
                      </div>
                      <button onClick={avisarTransferencia} className="btn-primary w-full justify-center text-base">
                        Ya transferí: mandar comprobante
                      </button>
                      <div className="text-white/40 text-xs mt-2 text-center">
                        Te abre WhatsApp con el mensaje listo. Adjuntá el comprobante y te mandamos el código.
                      </div>
                    </div>
                  )}
                  {error && <div className="text-red-400 text-sm mt-3 text-center">{error}</div>}
                </>
              )}
            </div>

            {DESCARGA_PC && (
              <div className="text-center mt-8">
                <a href={DESCARGA_PC} className="inline-flex items-center gap-2 text-white/70 hover:text-white text-sm underline underline-offset-4">
                  <Download className="w-4 h-4" /> Ya tengo mi código: descargar KUNZERA PC
                </a>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function Resultado({ refCompra, estadoMp }: { refCompra: string; estadoMp: string | null }) {
  const [estado, setEstado] = useState<"pendiente" | "lista" | "rechazado" | "demora">(estadoMp === "failure" ? "rechazado" : "pendiente")
  const [codigo, setCodigo] = useState("")
  const [copiado, setCopiado] = useState(false)
  const intentos = useRef(0)

  useEffect(() => {
    if (estado !== "pendiente" && estado !== "demora") return
    let vivo = true
    const consultar = async () => {
      intentos.current++
      try {
        const r = await fetch(`/api/licencia-estado?ref=${encodeURIComponent(refCompra)}`, { cache: "no-store" })
        const d = (await r.json().catch(() => null)) as { estado?: string; codigo?: string } | null
        if (!vivo) return
        if (d?.estado === "lista" && d.codigo) { setCodigo(d.codigo); setEstado("lista"); return }
        if (d?.estado === "rechazado") { setEstado("rechazado"); return }
        if (d?.estado === "demora" || intentos.current > 30) setEstado("demora")
      } catch { /* se reintenta */ }
      if (vivo) timer = window.setTimeout(consultar, 4000)
    }
    let timer = window.setTimeout(consultar, 500)
    return () => { vivo = false; window.clearTimeout(timer) }
  }, [refCompra, estado])

  const copiar = async () => {
    try { await navigator.clipboard.writeText(codigo); setCopiado(true); setTimeout(() => setCopiado(false), 2000) } catch { /* sin portapapeles */ }
  }

  return (
    <div className="max-w-xl mx-auto rounded-3xl border border-brand-500/40 bg-gradient-to-b from-brand-950/60 to-black/60 p-8 text-center">
      {estado === "lista" ? (
        <>
          <div className="w-14 h-14 rounded-full bg-green-500/15 border border-green-400/40 flex items-center justify-center mx-auto mb-5">
            <Check className="w-7 h-7 text-green-400" />
          </div>
          <h1 className="font-display font-black text-3xl mb-2">¡Listo! Este es tu código</h1>
          <p className="text-white/60 text-sm mb-6">Guardalo: lo vas a necesitar para abrir KUNZERA PC.</p>
          <button onClick={copiar} className="w-full rounded-xl bg-black/60 border border-white/15 px-4 py-4 font-mono text-xl tracking-wider flex items-center justify-center gap-3 hover:border-brand-400">
            {codigo} {copiado ? <Check className="w-5 h-5 text-green-400" /> : <Copy className="w-5 h-5 text-white/50" />}
          </button>
          <ol className="text-left text-sm text-white/70 space-y-2 mt-6 list-decimal list-inside">
            <li>Descargá KUNZERA PC y descomprimilo en C:\KUNZERA.</li>
            <li>Abrí KUNZERA_Protegido.exe y pegá el código.</li>
            <li>Dura {LICENCIA_PC.dias} días desde que lo activás, en 1 sola PC.</li>
          </ol>
          {DESCARGA_PC && (
            <a href={DESCARGA_PC} className="btn-primary w-full justify-center text-base mt-6">
              <Download className="w-5 h-5" /> Descargar KUNZERA PC
            </a>
          )}
        </>
      ) : estado === "rechazado" ? (
        <>
          <h1 className="font-display font-black text-3xl mb-3">El pago no se completó</h1>
          <p className="text-white/60 mb-6">No se cobró nada. Podés intentarlo de nuevo.</p>
          <a href="/programa" className="btn-primary justify-center">Volver a intentar</a>
        </>
      ) : (
        <>
          <Loader2 className="w-10 h-10 animate-spin text-brand-400 mx-auto mb-5" />
          <h1 className="font-display font-black text-3xl mb-3">Confirmando tu pago…</h1>
          <p className="text-white/60">
            {estado === "demora"
              ? "Está tardando más de lo normal. No cierres esta página: apenas Mercado Pago lo acredite, tu código aparece acá."
              : "Apenas Mercado Pago lo acredite, tu código aparece acá. Suele tardar unos segundos."}
          </p>
        </>
      )}
    </div>
  )
}
