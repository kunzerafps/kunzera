import { AnimatePresence, motion } from "framer-motion"
import { ArrowRight, Check, Download, ScanSearch } from "lucide-react"
import { useEffect, useState } from "react"
import { openChat } from "../lib/chatBus"
import { useSiteConfig } from "../hooks/useWaMessages"

const BENEFIT_TAGS = ["Menos tirones", "Menos input lag", "Balas que pegan", "Conocé la PC que compraste"]

export default function Hero() {
  const { prices } = useSiteConfig()
  return (
    <section id="hero" className="relative pt-32 pb-20 md:pt-40 md:pb-28 section-padding overflow-hidden">
      {/* Animated scanline */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute inset-x-0 h-px bg-gradient-to-r from-transparent via-brand-500/40 to-transparent animate-scan" />
      </div>

      <div className="max-w-7xl mx-auto relative">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          {/* Left content */}
          <div>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-brand-950/60 border border-brand-900 text-brand-300 text-xs font-mono uppercase tracking-widest mb-6"
            >
              <span className="w-2 h-2 rounded-full bg-brand-500 animate-pulse" />
              Windows Tweaks · Advanced BIOS
            </motion.div>

            {/* Sin animación de entrada a propósito: es el elemento más grande
                de la primera pantalla (LCP) — cualquier delay acá retrasa
                directamente cuánto tarda en verse contenido real en mobile/
                conexiones lentas, justo cuando llega alguien recién clickeado
                desde un anuncio. */}
            <h1 className="font-display font-black text-5xl md:text-6xl lg:text-7xl leading-[1.05] tracking-tight mb-6">
              Exprimí cada <br />
              <span className="text-gradient-red heading-glow">FPS</span> de tu{" "}
              <span className="relative inline-block">
                PC
                <motion.span
                  initial={{ width: 0 }}
                  animate={{ width: "100%" }}
                  transition={{ delay: 1, duration: 0.8 }}
                  className="absolute -bottom-2 left-0 h-1 bg-gradient-to-r from-brand-500 to-transparent"
                />
              </span>
            </h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="text-white/70 text-lg md:text-xl max-w-xl mb-6 leading-relaxed"
            >
              Optimizo tu PC a fondo, desde WINDOWS hasta BIOS, con más de{" "}
              <b className="text-white">800 ajustes</b>, 100% remoto. Ya lo hice en{" "}
              <b className="text-brand-400">+7.000 PCs</b> y sé exactamente qué mueve la aguja en FPS.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.4 }}
              className="flex flex-wrap gap-2.5 mb-8"
            >
              {BENEFIT_TAGS.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1.5 text-sm text-white/70 bg-white/5 border border-white/10 px-3.5 py-1.5 rounded-full"
                >
                  <Check className="w-3.5 h-3.5 text-brand-400" strokeWidth={3} />
                  {tag}
                </span>
              ))}
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.5 }}
              className="flex flex-col items-start gap-3 mb-2"
            >
              <div className="flex flex-wrap gap-4">
                <a href="#pricing" className="btn-ghost">
                  Ver packs
                </a>
                <button
                  onClick={() => openChat({ startReservation: true })}
                  className="btn-primary group"
                >
                  Reservar turno
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition" />
                </button>
              </div>
              {/* Precio a la vista en la portada — antes recién aparecía al
                  llegar a la sección de planes. Precios en vivo (useSiteConfig),
                  los mismos que muestra la sección. */}
              <p className="text-sm text-white/60 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                <span className="text-brand-300 font-semibold">Platino</span>
                <span className="font-mono font-bold text-white">
                  ${prices.platino.ars.toLocaleString("es-AR")}
                </span>
                <span className="text-white/30">·</span>
                <span className="text-brand-300 font-semibold">Diamante</span>
                <span className="font-mono font-bold text-white">
                  ${prices.diamante.ars.toLocaleString("es-AR")}
                </span>
                <span className="text-white/30">·</span>
                <span className="text-brand-300 font-semibold">Diamante + Formateo</span>
                <span className="font-mono font-bold text-white">
                  ${prices.formateo.ars.toLocaleString("es-AR")}
                </span>
                <span className="text-white/30">·</span>
                <span className="text-brand-300 font-semibold">Notebooks</span>
                <span className="font-mono font-bold text-white">
                  ${prices.notebooks.ars.toLocaleString("es-AR")}
                </span>
                <span className="text-white/40 text-xs">— pago único, sin mensualidades</span>
              </p>
              <span className="text-xs font-mono text-white/40 flex items-center gap-1.5">
                ★ Sin letra chica, te lo explico yo mismo · Punto de restauración incluido
              </span>
            </motion.div>

            {/* Cuadro de resultados: bajó abajo de los precios (pedido de Eze) */}
            {/* En compu va acá; en celular va después del analizador (abajo) */}
            <div className="hidden lg:block mt-8 max-w-xl">
              <ProofCard />
            </div>
          </div>

          {/* Derecha: publicidad grande del Analizador (Eze: "que llame la
              atención y que todos quieran bajarlo"). En celular queda justo
              abajo de los precios. */}
          <AnalizadorCard />

          {/* Celular: cuadro de resultados después del analizador */}
          <div className="lg:hidden">
            <ProofCard />
          </div>
        </div>
      </div>
    </section>
  )
}

function ProofCard() {
  const [opt, setOpt] = useState(120)

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (reduced) {
      setOpt(224)
      return
    }
    const t = setTimeout(() => {
      const start = performance.now()
      const dur = 1100
      const from = 120
      const to = 224
      function step(ts: number) {
        const p = Math.min((ts - start) / dur, 1)
        const eased = 1 - Math.pow(1 - p, 3)
        setOpt(Math.round(from + (to - from) * eased))
        if (p < 1) requestAnimationFrame(step)
      }
      requestAnimationFrame(step)
    }, 400)
    return () => clearTimeout(t)
  }, [])

  const stdPct = (120 / 224) * 100
  const optPct = (opt / 224) * 100

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.8, delay: 0.3 }}
      className="relative rounded-[22px] p-7 border border-white/10 bg-gradient-to-br from-[#141416] to-black shadow-2xl shadow-black/50"
    >
      <div className="flex items-center justify-between mb-5">
        <span className="text-[11px] font-mono uppercase tracking-widest text-white/40">
          Resultado promedio · clientes reales
        </span>
        <span className="flex items-center gap-1.5 text-[11px] font-mono text-brand-400">
          <span className="w-1.5 h-1.5 rounded-full bg-brand-500 animate-pulse" />
          En vivo
        </span>
      </div>

      <div className="flex items-baseline justify-between mb-4">
        <span className="text-[11px] font-mono uppercase tracking-widest text-white/40">FPS promedio</span>
        <span className="text-[11px] font-mono uppercase tracking-widest text-white/40">antes / después</span>
      </div>

      <div className="mb-3.5">
        <div className="flex items-baseline justify-between text-sm mb-1.5">
          <span className="text-white font-semibold">Optimizado</span>
          <span className="font-mono font-bold text-white tabular-nums">{opt}</span>
        </div>
        <div className="h-2 rounded-full bg-white/[0.07] overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-brand-400 to-brand-700 transition-[width] duration-1000"
            style={{ width: `${optPct}%` }}
          />
        </div>
      </div>
      <div className="mb-4">
        <div className="flex items-baseline justify-between text-sm mb-1.5">
          <span className="text-white/60 font-semibold">Estándar</span>
          <span className="font-mono font-bold text-white/70 tabular-nums">120</span>
        </div>
        <div className="h-2 rounded-full bg-white/[0.07] overflow-hidden">
          <div className="h-full rounded-full bg-white/25" style={{ width: `${stdPct}%` }} />
        </div>
      </div>

      <div className="pt-4 border-t border-white/10 text-sm text-white/60 leading-relaxed">
        Mejora de rendimiento: <b className="text-brand-400">+87%</b> — promedio real de clientes optimizados.
      </div>
    </motion.div>
  )
}

// KUNZERA Analizador: .exe gratis que revisa la PC y muestra cuántos ajustes están mal.
// En compu: descarga directa. En celular (no puede abrir un .exe): el mismo recuadro, pero el
// botón comparte/copia el link para abrirlo en la compu.
const ANALIZADOR_URL = "https://kunzera.com/analizador"

function AnalizadorCard() {
  const [copied, setCopied] = useState(false)
  // La cajita de los 2 avisos (Chrome + SmartScreen) se abre recién al tocar
  // descargar: la portada queda limpia y los pasos aparecen cuando hacen falta.
  const [showSteps, setShowSteps] = useState(false)

  async function sendToPc() {
    try {
      if (navigator.share) {
        await navigator.share({
          title: "KUNZERA Analizador",
          text: "Analizá gratis si tu PC está optimizada (abrilo en la compu):",
          url: ANALIZADOR_URL,
        })
        return
      }
    } catch {
      // cancelado: no hacemos nada
      return
    }
    try {
      await navigator.clipboard.writeText(ANALIZADOR_URL)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      // sin portapapeles: el link igual queda escrito abajo
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.6 }}
      className=""
    >
      <div className="relative overflow-hidden rounded-3xl border-2 border-brand-600/70 bg-gradient-to-br from-brand-950 via-[#1a0003] to-black p-6 md:p-9 shadow-[0_0_80px_-10px_rgba(239,19,19,0.45)]">
        {/* brillo de fondo */}
        <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-brand-600/25 blur-3xl" />
        <div className="relative">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wide text-white">
              <ScanSearch className="h-4 w-4" /> Gratis · Nuevo
            </span>
            <h2 className="mt-4 font-display font-black text-3xl md:text-5xl leading-[1.05] text-white">
              ¿Tu PC está <span className="text-gradient-red">optimizada</span>?
            </h2>
            <p className="mt-2 font-display font-bold text-xl md:text-2xl text-white/90">Descubrilo gratis ahora.</p>
            <p className="mt-4 max-w-lg text-base md:text-lg text-white/70 leading-relaxed">
              Bajá el <b className="text-white">Analizador KUNZERA</b>: revisa <b className="text-white">411 ajustes</b> de tu Windows y
              te dice cuántos están mal configurados.
            </p>
            <ul className="mt-4 flex flex-wrap gap-2">
              {["Solo mira, no cambia nada", "Resultado en segundos", "Windows 10 y 11"].map((t) => (
                <li
                  key={t}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-white/75"
                >
                  <Check className="h-3.5 w-3.5 text-brand-400" strokeWidth={3} />
                  {t}
                </li>
              ))}
            </ul>

            <ResultPreview />

            {/* Compu: descarga directa */}
            <a
              href="/analizador"
              onClick={() => setShowSteps(true)}
              className="hidden md:inline-flex btn-primary mt-7 !px-8 !py-4 !text-lg animate-glow"
              download
            >
              <Download className="h-5 w-5" />
              Analizá tu PC gratis
            </a>

            {/* Celular: mandar el link a la compu */}
            <div className="md:hidden mt-6">
              <button onClick={sendToPc} className="btn-primary w-full justify-center !py-4 !text-base">
                {copied ? <Check className="h-5 w-5" /> : <Download className="h-5 w-5" />}
                {copied ? "¡Link copiado! Pegalo en tu compu" : "Analizá tu PC gratis"}
              </button>
              <p className="mt-2 text-center text-xs text-white/50">
                Se usa en la compu: te mandás el link <span className="font-mono text-brand-300">kunzera.com/analizador</span>
              </p>
            </div>
          </div>
        </div>
      </div>
      <AnimatePresence initial={false}>
        {showSteps && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.35, ease: "easeOut" }}
            className="hidden md:block overflow-hidden"
          >
            <div className="mt-3 rounded-xl border border-brand-800/70 bg-black/40 p-4">
              <p className="text-sm font-semibold text-white mb-3">
                Al abrirlo vas a ver 2 avisos. Es normal: el programa es nuevo.
              </p>
              <div className="grid grid-cols-2 gap-4">
                <div className="flex gap-2.5 text-[13px] text-white/75 leading-snug">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">1</span>
                  <div>
                    <b className="text-white">Chrome</b> te pregunta si lo querés descargar → tocá <b className="text-white">Conservar</b>.
                    <div className="mt-2 rounded-md border border-white/15 bg-[#2b2b2f] px-2.5 py-2 text-[11px] text-white/85">
                      ¿Querés descargar KUNZERA_Analizador.exe de todos modos?
                      <span className="mt-1.5 block w-fit rounded bg-[#8ab4f8] px-2 py-0.5 font-semibold text-black">Conservar</span>
                    </div>
                  </div>
                </div>
                <div className="flex gap-2.5 text-[13px] text-white/75 leading-snug">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">2</span>
                  <div>
                    <b className="text-white">Windows</b> muestra un cartel azul → tocá <b className="text-white">Más información</b> y después{" "}
                    <b className="text-white">Ejecutar de todas formas</b>.
                    <div className="mt-2 rounded-md bg-[#0063b1] px-2.5 py-2 text-[11px] text-white">
                      Windows protegió su PC
                      <u className="mt-1 block w-fit text-[#cfe6ff]">Más información</u>
                      <span className="mt-1.5 block w-fit whitespace-nowrap bg-white px-2 py-0.5 font-semibold text-black">
                        Ejecutar de todas formas
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              <p className="mt-3 text-xs text-white/45">
                Solo mira cómo está configurada tu PC. No instala nada y no cambia nada.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

// Mini maqueta de la pantalla de resultado del Analizador (marcada como ejemplo:
// los números no son de nadie, solo muestran qué te devuelve el programa).
// Igual que la pantalla real del Analizador (15/12): % mal por parte, criticas marcadas.
const PREVIEW_PARTS = [
  { name: "Prioridad de juegos", pct: 100, bad: 40, crit: true },
  { name: "Energía y procesador", pct: 90, bad: 18, crit: true },
  { name: "Windows y núcleo", pct: 87, bad: 111, crit: true },
  { name: "Discos", pct: 100, bad: 51, crit: false },
]

function ResultPreview() {
  return (
    <div className="mt-6 rounded-2xl border border-white/10 bg-black/50 p-5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-mono uppercase tracking-widest text-white/40">Ejemplo de resultado</span>
        <span className="rounded-full bg-brand-600/20 border border-brand-600/50 px-2.5 py-0.5 text-[11px] font-bold text-brand-300">
          ⚠ ESTADO CRÍTICO
        </span>
      </div>
      <div className="mt-3 flex items-baseline gap-3">
        <span className="font-display font-black text-5xl text-brand-500 leading-none">349</span>
        <span className="text-sm font-bold uppercase text-white/70 leading-snug">Ajustes de Windows mal configurados</span>
      </div>
      <div className="mt-4 space-y-2.5">
        {PREVIEW_PARTS.map((p) => (
          <div key={p.name}>
            <div className="flex justify-between text-xs text-white/60 mb-1">
              <span className="flex items-center gap-1.5">
                {p.name}
                {p.crit && (
                  <span className="rounded bg-brand-600 px-1 py-px text-[9px] font-bold text-white">CRÍTICO</span>
                )}
              </span>
              <span className="font-bold text-brand-400">{p.bad} mal</span>
            </div>
            <div className="h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
              <div className="h-full rounded-full bg-gradient-to-r from-brand-400 to-brand-700" style={{ width: `${p.pct}%` }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
