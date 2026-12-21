import { motion } from "framer-motion"
import { BellRing, CalendarCheck, Monitor, Rocket, ShieldCheck, Video } from "lucide-react"
import { SiAnydesk, SiWhatsapp } from "react-icons/si"

// Los pasos del turno, como se los cuento al cliente por WhatsApp y en el chat
// (constants.ts / chatFlow.ts). Pasaron de 3 a 6 el 18/12/2026: lo que solo
// decía el mensaje (el aviso antes, el respaldo, el BIOS por videollamada y el
// soporte) ahora se ve antes de comprar.
const steps = [
  {
    n: "01",
    icon: CalendarCheck,
    title: "Reservás el turno",
    desc: "Elegís día y hora directo en la web, turnos de lunes a sábado de 14 a 20hs, sin tener que escribirme antes.",
  },
  {
    n: "02",
    icon: BellRing,
    title: "Te aviso antes",
    desc: "El día del turno te escribo por WhatsApp 10 minutos antes de la hora pactada. Mientras tanto, descargás AnyDesk.",
  },
  {
    n: "03",
    icon: Monitor,
    title: "Nos conectamos",
    desc: "Me conecto por AnyDesk y hacemos una llamada por WhatsApp mientras trabajo. Ves todo en pantalla en tiempo real, aplico los +800 ajustes según tu pack.",
  },
  {
    n: "04",
    icon: ShieldCheck,
    title: "Primero, tu respaldo",
    desc: "Antes de tocar nada hago un punto de restauración y un backup del registro. No abro nada personal tuyo.",
  },
  {
    n: "05",
    icon: Video,
    title: "El BIOS, juntos",
    desc: "Si tu pack incluye BIOS, te hago una videollamada por WhatsApp: enfocás el monitor con el celular y lo configuramos juntos.",
  },
  {
    n: "06",
    icon: Rocket,
    title: "PC a máximo rendimiento",
    desc: "Termino los ajustes y te dejo todo funcionando al 100%, a disfrutar de una jugabilidad como nunca. Tenés 10 días de soporte por WhatsApp para cualquier duda.",
  },
]

const tools = [
  { icon: SiAnydesk, label: "Anydesk", sub: "PC" },
  { icon: SiWhatsapp, label: "WhatsApp", sub: "Llamada" },
]

export default function HowItWorks() {
  return (
    <section id="how" className="relative pt-24 pb-16 md:py-32 section-padding">
      <div className="max-w-7xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center max-w-2xl mx-auto mb-10 md:mb-16"
        >
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-brand-950/60 border border-brand-900 text-brand-300 text-xs font-mono uppercase tracking-widest mb-5">
            Cómo hago mi trabajo
          </div>
          <h2 className="font-display font-black text-4xl md:text-5xl lg:text-6xl mb-4 leading-tight">
            ¿Cómo <span className="text-gradient-red">funciona</span>?
          </h2>
          <p className="text-white/60 text-lg">
            100% remoto, 100% transparente. Todo el proceso es online, sin moverte de tu casa.
          </p>
        </motion.div>

        {/* Steps */}
        <div className="grid md:grid-cols-3 gap-3 md:gap-5 mb-10 md:mb-16">
          {steps.map((s, i) => {
            const Icon = s.icon
            return (
              <motion.div
                key={s.n}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: i * 0.1 }}
                whileHover={{ y: -4 }}
                className="relative"
              >
                <div className="glass-card rounded-2xl p-5 md:p-6 h-full relative overflow-hidden">
                  <div className="absolute top-4 right-4 font-display font-black text-4xl md:text-5xl text-brand-900/50">
                    {s.n}
                  </div>
                  {/* Celular: ícono y título en la misma línea (20/12/2026). */}
                  <div className="flex items-center gap-3.5 mb-2 md:block md:mb-0">
                    <div className="w-11 h-11 md:w-12 md:h-12 flex-none rounded-xl bg-gradient-to-br from-brand-600 to-brand-900 flex items-center justify-center md:mb-4 shadow-glow-red">
                      <Icon className="w-5 h-5 md:w-6 md:h-6 text-white" />
                    </div>
                    <h3 className="font-display font-bold text-lg md:text-xl md:mb-2 pr-14 md:pr-0">{s.title}</h3>
                  </div>
                  <p className="text-white/60 text-sm leading-relaxed">{s.desc}</p>
                </div>
              </motion.div>
            )
          })}
        </div>

        {/* Requirements */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="relative glass-card rounded-2xl p-6 md:p-10 overflow-hidden"
        >
          <div className="absolute -top-20 -right-20 w-60 h-60 rounded-full pointer-events-none" style={{ background: "radial-gradient(circle, rgba(162,15,15,0.18) 0%, transparent 65%)" }} />

          <div className="relative grid md:grid-cols-[auto_1fr] gap-5 md:gap-8 items-center">
            <div>
              <div className="text-xs font-mono text-brand-400 uppercase tracking-widest mb-2">
                Requisitos
              </div>
              <h3 className="font-display font-bold text-2xl md:text-3xl">
                Lo que necesitás
              </h3>
            </div>
            <div className="grid grid-cols-2 max-w-xs gap-4">
              {tools.map((t) => {
                const Icon = t.icon
                return (
                  <div
                    key={t.label}
                    className="flex flex-col items-center justify-center p-5 rounded-xl bg-black/40 border border-brand-900/40 hover:border-brand-500/50 transition group"
                  >
                    <Icon className="w-8 h-8 text-brand-400 group-hover:text-brand-300 mb-2 transition" />
                    <div className="font-bold text-sm">{t.label}</div>
                    <div className="text-white/40 text-xs font-mono uppercase">
                      {t.sub}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
