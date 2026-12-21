import { motion } from "framer-motion"
import { ArrowRight, Gift } from "lucide-react"
import { openChat } from "../lib/chatBus"

// Regalo para las fiestas (20/12/2026, propuesta 5 del análisis). Usa lo que
// Eze ya hace desde el 17/11/2026: si el turno no le sirve al que lo recibe,
// el pago queda guardado, sin vencimiento. Primero el botón abría WhatsApp;
// Eze: "¿para qué, si los turnos se sacan por la web?". Ahora abre la reserva
// de la web, igual que "Comprar ahora". Se apaga solo después de Reyes.
const HASTA = new Date(2027, 0, 7) // 7/1/2027 a las 00:00, hora del que mira

export default function Regalo() {
  if (Date.now() >= HASTA.getTime()) return null
  return (
    <section className="relative section-padding py-12 md:py-16">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.5 }}
        className="max-w-5xl mx-auto glass-card rounded-3xl border border-brand-500/30 p-6 md:p-10 flex flex-col md:flex-row items-center gap-5 md:gap-10 text-center md:text-left"
      >
        <div className="w-14 h-14 md:w-16 md:h-16 shrink-0 rounded-2xl bg-gradient-to-br from-brand-500 to-brand-800 flex items-center justify-center">
          <Gift className="w-7 h-7 md:w-8 md:h-8 text-white" />
        </div>
        <div className="flex-1">
          <div className="text-xs font-mono uppercase tracking-widest text-brand-300 mb-2">
            Navidad y Reyes
          </div>
          <h2 className="font-display font-black text-2xl md:text-4xl leading-tight mb-2">
            Regalá una optimización
          </h2>
          <p className="text-white/65 md:text-lg">
            Reservás y pagás vos, y la usa quien vos quieras. Si el día del turno no le sirve, el pago queda
            guardado y no vence.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openChat({ startReservation: true })}
          className="btn-ghost group shrink-0"
        >
          Reservar de regalo
          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition" />
        </button>
      </motion.div>
    </section>
  )
}
