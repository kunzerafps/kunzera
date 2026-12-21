import { motion } from "framer-motion"
import { ArrowRight, Zap } from "lucide-react"
import { openChat } from "../lib/chatBus"

// Cierre: va al final de TODAS las páginas (18/12/2026), así ninguna
// termina sin un botón para comprar. En Planes no lleva "Ver planes".
// En Armá tu PC (armado) habla del armado y su botón lo pide (19/12/2026):
// antes decía "en 20 minutos tenés tu PC volando" y abría las optimizaciones.
export default function CTA({ verPlanes = true, armado = false }: { verPlanes?: boolean; armado?: boolean }) {
  return (
    <section className="relative py-16 md:py-32 section-padding">
      <div className="max-w-5xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7 }}
          className="relative rounded-3xl overflow-hidden"
        >
          <div className="absolute inset-0 bg-gradient-to-br from-brand-800 via-brand-950 to-black" />
          <div className="absolute inset-0 bg-grid-red opacity-40" style={{ backgroundSize: "40px 40px" }} />
          <div className="absolute -top-40 -left-40 w-[500px] h-[500px] rounded-full pointer-events-none" style={{ background: "radial-gradient(circle, rgba(255,42,42,0.18) 0%, transparent 65%)" }} />
          <div className="absolute -bottom-40 -right-40 w-[500px] h-[500px] rounded-full pointer-events-none" style={{ background: "radial-gradient(circle, rgba(197,12,12,0.22) 0%, transparent 65%)" }} />

          <div className="relative p-8 md:p-16 text-center">
            <motion.div
              initial={{ scale: 0 }}
              whileInView={{ scale: 1 }}
              viewport={{ once: true }}
              transition={{ delay: 0.2, type: "spring" }}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-brand-950/60 border border-brand-500/40 text-brand-300 text-xs font-mono uppercase tracking-widest mb-6"
            >
              <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
              Disponible hoy
            </motion.div>

            <h2 className="font-display font-black text-4xl md:text-6xl lg:text-7xl mb-6 leading-tight heading-glow">
              Listo para <br />
              <span className="text-gradient-red">romperla</span>?
            </h2>
            <p className="text-white/70 text-lg md:text-xl max-w-xl mx-auto mb-10">
              {armado
                ? "Te digo qué comprar, pieza por pieza, según tu presupuesto. Entrega en 24-48 hs."
                : "Reservá tu turno online y en 20 minutos tenés tu PC volando."}
            </p>

            <div className="flex flex-wrap gap-4 justify-center">
              <button
                onClick={() => openChat(armado ? { pack: "armado" } : { startReservation: true })}
                className="btn-primary group text-base"
              >
                <Zap className="w-5 h-5" fill="currentColor" />
                {armado ? "Pedir armado" : "Comprar ahora"}
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition" />
              </button>
              {verPlanes && (
                <a href="/planes" className="btn-ghost">
                  Ver planes
                </a>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
