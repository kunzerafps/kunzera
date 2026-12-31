// Página "Armá tu PC" (menú B, 18/12/2026): el Armado de PC tiene su propia
// página y ya no está en Planes (Eze: cada cosa en su página).
// 19/12/2026: Eze volvió a las tarjetas de siempre, así que acá va la tarjeta
// del Armado tal cual era en Planes. Solo cambia el lugar: antes era la quinta
// tarjeta de la fila; acá va sola, con el diseño que tenía en la compu cuando
// ocupaba la fila entera (datos a la izquierda, lista a la derecha).
import { motion } from "framer-motion"
import { ArrowRight, Check, Puzzle } from "lucide-react"
import { useSiteConfig } from "../hooks/useWaMessages"
import { openChat } from "../lib/chatBus"
import { PACKS } from "../lib/packs"
import { trackServerBackedEvent } from "../lib/pixel"
import { packEventParams } from "../lib/prices"
import { firedOnceInSession, markFiredOnceInSession } from "../lib/storage"
import { MediosDePago } from "./Pricing"

// Puntos de la tarjeta "Armado de PC" (servicio sin sesión remota).
const ARMADO_FEATURES = [
  "Te digo qué comprar, pieza por pieza, según tu presupuesto: lo mejor en precio-calidad",
  "Sirve para armar una PC de cero o para mejorar la que ya tenés",
  "Pensado para que puedas seguir mejorándola más adelante sin tirar lo que compraste",
  "Te llega por WhatsApp en 24 a 48\u00a0hs", // \u00a0: que "hs" no quede solo en el renglón
]

export default function ArmaTuPC() {
  const { prices } = useSiteConfig()

  return (
    <section id="arma-tu-pc" className="relative pt-24 pb-16 md:py-32 section-padding">
      {/* 20/12/2026: en la compu, más ancha y un poco más grande (Eze: "que abarque
          un poco más, ya que sobra mucho espacio"). Era max-w-5xl (1024 px); ahora el
          mismo ancho que el Inicio (1280 px). El celular no cambia. */}
      <div className="max-w-5xl lg:max-w-7xl mx-auto">
        <h2 className="font-display font-black text-4xl md:text-5xl lg:text-6xl leading-tight text-center mb-8 md:mb-12">
          Armá tu <span className="text-gradient-red">PC</span>
        </h2>

        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          onViewportEnter={() => {
            // "Vio el Armado" para Meta (ViewContent), con su precio: desde que
            // el Armado tiene su página, nada le avisaba que alguien lo miró.
            // Una vez por visita, mismo criterio que Planes (ver Pricing.tsx).
            if (firedOnceInSession("viewContentArmado")) return
            markFiredOnceInSession("viewContentArmado")
            trackServerBackedEvent("ViewContent", undefined, packEventParams("armado"))
          }}
          transition={{ duration: 0.6 }}
          className="relative glass-card rounded-3xl overflow-hidden"
        >
          {/* Sin la etiqueta "Nuevo" (Eze, 19/12/2026). */}
          {/* 20/12/2026: Eze la pidió "un poco más larga, para abajo, apenas": más alto arriba y abajo en la compu.
              El botón va resaltado en rojo, como el del plan destacado en Planes. */}
          <div className="relative p-6 sm:p-8 md:p-10 lg:px-12 lg:py-16 grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-8 lg:gap-16">
            <div className="flex flex-col">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-12 h-12 lg:w-14 lg:h-14 rounded-xl flex items-center justify-center bg-gradient-to-br from-white/10 to-white/5 flex-shrink-0">
                  <Puzzle className="w-6 h-6 lg:w-7 lg:h-7 text-white" />
                </div>
                <h3 className="font-display font-black text-2xl sm:text-3xl lg:text-4xl">{PACKS.armado.name}</h3>
              </div>
              <p className="text-white/50 text-sm lg:text-base mb-6">
                ¿Todavía no tenés la PC, o querés mejorar la que tenés? Te digo qué comprar.
              </p>

              {/* Celular: en dos renglones (en uno solo el "HS" quedaba suelto abajo). */}
              <div className="self-start px-3 py-1 rounded-md text-xs font-mono uppercase tracking-widest mb-6 bg-white/5 text-white/60 border border-white/10">
                <span className="block sm:inline">Sin sesión remota</span>
                <span className="hidden sm:inline"> · </span>
                <span className="block sm:inline">Entrega en 24-48 hs</span>
              </div>

              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="font-display font-black text-[40px] sm:text-5xl md:text-6xl text-white">
                  ${prices.armado.ars.toLocaleString("es-AR")}
                </span>
                <span className="text-white/60 text-sm">ARS</span>
                <span className="basis-full sm:basis-auto text-white/50 text-sm font-mono">
                  <span className="hidden sm:inline">· </span>USD ${prices.armado.usd.toLocaleString("es-AR")}
                </span>
              </div>
              <MediosDePago priceArs={prices.armado.ars} />
              <div className="text-white/60 text-sm mt-1">Pago único · Sin mensualidades</div>
            </div>

            <div className="flex flex-col">
              <ul className="grid sm:grid-cols-2 gap-x-6 gap-y-3 lg:gap-x-10 lg:gap-y-6 mb-6">
                {ARMADO_FEATURES.map((feat) => (
                  <li key={feat} className="flex items-start gap-3">
                    <div className="mt-0.5 w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 bg-white/10">
                      <Check className="w-3 h-3 text-white" strokeWidth={3} />
                    </div>
                    <span className="text-sm lg:text-base leading-relaxed text-white/80">{feat}</span>
                  </li>
                ))}
              </ul>
              <p className="text-white/50 text-xs lg:text-sm mb-6">La lista se entrega una sola vez, sin ajustes.</p>
              <button
                onClick={() => openChat({ pack: "armado" })}
                className="mt-auto flex items-center justify-center gap-2 w-full py-4 lg:py-6 lg:text-lg rounded-xl font-semibold transition-all group bg-gradient-to-r from-brand-500 to-brand-700 hover:from-brand-400 hover:to-brand-600 shadow-lg shadow-brand-900/50"
              >
                Pedir armado
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition" />
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
