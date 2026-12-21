// Tarjeta del KUNZERA Analizador, en la página "Programa" (menú B, 18/12/2026:
// Eze eligió que "Programa" sea el Analizador gratis). Desde el 19/12/2026 ya
// no está en el Inicio: Eze la sacó porque ya está en "Programa".
// Se movió tal cual desde Hero.tsx.
import { AnimatePresence, motion } from "framer-motion"
import { Check, Download, ScanSearch } from "lucide-react"
import { useState } from "react"
import { ANALIZADOR_URL, linkDelAnalizador } from "../lib/analizadorLink"
import { trackServerBackedEvent } from "../lib/pixel"
import { firedOnceInSession, markFiredOnceInSession } from "../lib/storage"


// KUNZERA Analizador: .exe gratis que revisa la PC y muestra cuántos ajustes están mal.
// En compu: descarga directa. En celular (no puede abrir un .exe): el mismo recuadro, pero el
// botón comparte/copia el link para abrirlo en la compu. Los dos links llevan
// la marca de la visita (ver analizadorLink.ts): cuando alguien baja el
// programa, el servidor se lo avisa a Meta ("descarga_analizador").

// Le avisa a Meta que la persona tocó el botón del Analizador, para que
// Matías pueda armar un público de remarketing ("le interesó, no compró").
// Evento propio (no Lead): las campañas de ventas no aprenden de esto.
// Una vez por visita. `donde`: qué botón tocó.
function avisarAnalizador(donde: "descarga" | "enviar_link") {
  if (firedOnceInSession("analizador")) return
  markFiredOnceInSession("analizador")
  trackServerBackedEvent("analizador", undefined, { content_name: donde })
}

export function AnalizadorCard() {
  const [copied, setCopied] = useState(false)
  // 18/12: solo texto, sin dibujos que imiten las ventanas de Chrome/Windows
  // (imitar avisos de seguridad del sistema es motivo de rechazo en Meta).
  // La cajita de los 2 avisos (Chrome + SmartScreen) se abre recién al tocar
  // descargar: la portada queda limpia y los pasos aparecen cuando hacen falta.
  const [showSteps, setShowSteps] = useState(false)

  async function sendToPc() {
    avisarAnalizador("enviar_link")
    const url = linkDelAnalizador(ANALIZADOR_URL, true)
    try {
      if (navigator.share) {
        await navigator.share({
          title: "KUNZERA Analizador",
          text: "Analizá gratis si tu PC está optimizada (abrilo en la compu):",
          url,
        })
        return
      }
    } catch {
      // cancelado: no hacemos nada
      return
    }
    try {
      await navigator.clipboard.writeText(url)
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
      transition={{ duration: 0.6 }}
      className=""
    >
      <div className="relative overflow-hidden rounded-3xl border-2 border-brand-600/70 bg-gradient-to-br from-brand-950 via-[#1a0003] to-black p-6 md:p-9 shadow-[0_0_80px_-10px_rgba(239,19,19,0.45)]">
        {/* brillo de fondo */}
        <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-brand-600/25 blur-3xl" />
        <div className="relative">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wide text-white">
              <ScanSearch className="h-4 w-4" /> Gratis
            </span>
            <h2 className="mt-4 font-display font-black text-3xl md:text-5xl leading-[1.05] text-white">
              ¿Tu PC está <span className="text-gradient-red">optimizada</span>?
            </h2>
            <p className="mt-2 font-display font-bold text-xl md:text-2xl text-white/90">Descubrilo gratis ahora.</p>
            <p className="mt-4 max-w-lg text-base md:text-lg text-white/70 leading-relaxed">
              {/* Sin número de ajustes (Eze, 19/12/2026): sube o baja con cada cambio
                  que él le hace al Analizador. Antes decía "411 ajustes". */}
              Bajá el <b className="text-white">Analizador KUNZERA</b>: revisa los <b className="text-white">ajustes</b> de tu Windows y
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

            {/* Celular: mandar el link a la compu. Va ANTES del ejemplo, así
                el botón entra en la primera pantalla (19/12/2026). */}
            <div className="md:hidden mt-6">
              <button onClick={sendToPc} className="btn-primary w-full justify-center !py-4 !text-base">
                {copied ? <Check className="h-5 w-5" /> : <Download className="h-5 w-5" />}
                {copied ? "¡Link copiado! Pegalo en tu compu" : "Analizá tu PC gratis"}
              </button>
              <p className="mt-2 text-center text-xs text-white/50">
                Se usa en la compu: te mandás el link <span className="font-mono text-brand-300">kunzera.com/analizador</span>
              </p>
            </div>

            <ResultPreview />

            {/* Compu: descarga directa */}
            <a
              href={linkDelAnalizador("/analizador")}
              onClick={() => {
                avisarAnalizador("descarga")
                setShowSteps(true)
              }}
              className="hidden md:inline-flex btn-primary mt-7 !px-8 !py-4 !text-lg animate-glow"
              download
            >
              <Download className="h-5 w-5" />
              Analizá tu PC gratis
            </a>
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
                  </div>
                </div>
                <div className="flex gap-2.5 text-[13px] text-white/75 leading-snug">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">2</span>
                  <div>
                    <b className="text-white">Windows</b> muestra un cartel azul → tocá <b className="text-white">Más información</b> y después{" "}
                    <b className="text-white">Ejecutar de todas formas</b>.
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
// % mal por parte. Sin "ESTADO CRÍTICO" ni etiquetas "CRÍTICO" (borrado 18/12
// a pedido de Eze): el tono de alarma sobre la PC del usuario es lo que Meta
// marca como engañoso.
const PREVIEW_PARTS = [
  { name: "Prioridad de juegos", pct: 100, bad: 40 },
  { name: "Energía y procesador", pct: 90, bad: 18 },
  { name: "Windows y núcleo", pct: 87, bad: 111 },
  { name: "Discos", pct: 100, bad: 51 },
]

function ResultPreview() {
  return (
    <div className="mt-6 rounded-2xl border border-white/10 bg-black/50 p-5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-mono uppercase tracking-widest text-white/40">Ejemplo de resultado</span>
      </div>
      <div className="mt-3 flex items-baseline gap-3">
        <span className="font-display font-black text-5xl text-brand-500 leading-none">349</span>
        <span className="text-sm font-bold uppercase text-white/70 leading-snug">Ajustes de Windows mal configurados</span>
      </div>
      <div className="mt-4 space-y-2.5">
        {PREVIEW_PARTS.map((p) => (
          <div key={p.name}>
            <div className="flex justify-between text-xs text-white/60 mb-1">
              <span>{p.name}</span>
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
