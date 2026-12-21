import { motion, AnimatePresence } from "framer-motion"
import { ArrowRight, Plus } from "lucide-react"
import { useState } from "react"
import { DE_PLANES, PREGUNTAS, TEMAS, type Pregunta } from "../lib/faqs"

// Dos formas (18/12/2026):
//  - "completa" (página FAQ): las 18 preguntas, agrupadas por tema.
//  - "planes": solo las de DE_PLANES, con un link a la página FAQ. YA NO SE
//    USA: Eze pidió un solo apartado de FAQ, su página (19/12/2026).
export default function FAQ({ variante = "completa" }: { variante?: "completa" | "planes" }) {
  const enPlanes = variante === "planes"
  // Arranca abierta la primera que se ve, como antes.
  const [open, setOpen] = useState<string | null>(enPlanes ? DE_PLANES[0] : PREGUNTAS[0].q)

  const grupos: { tema: string | null; preguntas: Pregunta[] }[] = enPlanes
    ? [
        {
          tema: null,
          preguntas: DE_PLANES.map((q) => PREGUNTAS.find((p) => p.q === q)).filter(
            (p): p is Pregunta => p !== undefined,
          ),
        },
      ]
    : TEMAS.map((tema) => ({ tema, preguntas: PREGUNTAS.filter((p) => p.tema === tema) }))

  return (
    <section
      id={enPlanes ? "faq-planes" : "faq"}
      className={`relative section-padding ${enPlanes ? "pb-8 md:pb-12" : "pt-24 pb-16 md:py-32"}`}
    >
      <div className="max-w-4xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className={`text-center max-w-2xl mx-auto ${enPlanes ? "mb-10" : "mb-16"}`}
        >
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-brand-950/60 border border-brand-900 text-brand-300 text-xs font-mono uppercase tracking-widest mb-5">
            FAQ
          </div>
          {enPlanes ? (
            <h2 className="font-display font-black text-3xl md:text-4xl mb-4 leading-tight">
              Antes de <span className="text-gradient-red">comprar</span>
            </h2>
          ) : (
            <h2 className="font-display font-black text-4xl md:text-5xl lg:text-6xl mb-4 leading-tight">
              Preguntas <span className="text-gradient-red">frecuentes</span>
            </h2>
          )}
        </motion.div>

        <div className="space-y-10">
          {grupos.map((g) => (
            <div key={g.tema ?? "planes"}>
              {g.tema && (
                <h3 className="font-mono text-xs uppercase tracking-widest text-brand-300 mb-4">
                  {g.tema}
                </h3>
              )}
              <div className="space-y-3">
                {g.preguntas.map((item, i) => {
                  const isOpen = open === item.q
                  return (
                    <motion.div
                      key={item.q}
                      initial={{ opacity: 0, y: 20 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.4, delay: i * 0.03 }}
                      className={`glass-card rounded-xl overflow-hidden transition ${
                        isOpen ? "border-brand-600/50" : ""
                      }`}
                    >
                      <button
                        onClick={() => setOpen(isOpen ? null : item.q)}
                        className="w-full flex items-center justify-between gap-4 px-6 py-5 text-left hover:bg-white/5 transition"
                      >
                        <span className="font-semibold text-white text-base md:text-lg">
                          {item.q}
                        </span>
                        <motion.div
                          animate={{ rotate: isOpen ? 45 : 0 }}
                          transition={{ duration: 0.3 }}
                          className="flex-shrink-0 w-8 h-8 rounded-full bg-brand-950 border border-brand-900 flex items-center justify-center"
                        >
                          <Plus className="w-4 h-4 text-brand-400" />
                        </motion.div>
                      </button>
                      <AnimatePresence initial={false}>
                        {isOpen && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.3, ease: "easeInOut" }}
                          >
                            <div className="px-6 pb-5 text-white/70 leading-relaxed">
                              {item.a}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>

        {enPlanes && (
          <div className="text-center mt-8">
            <a
              href="/faq"
              className="inline-flex items-center gap-2 text-brand-300 hover:text-brand-200 font-semibold transition"
            >
              Ver todas las preguntas
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        )}
      </div>
    </section>
  )
}
