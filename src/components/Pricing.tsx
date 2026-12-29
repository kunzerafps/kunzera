import { motion } from "framer-motion"
import { Check, Gem, Zap, ArrowRight, Crown, RefreshCw, Laptop } from "lucide-react"
import { useMemo } from "react"
import { PACKS } from "../lib/packs"
import { openChat } from "../lib/chatBus"
import type { Pack } from "../types/order"
import { useSiteConfig } from "../hooks/useWaMessages"
import { trackServerBackedEvent } from "../lib/pixel"
import { firedOnceInSession, markFiredOnceInSession } from "../lib/storage"
import { mpTotal, TRANSFER_DISCOUNT_PCT } from "../lib/pricing"

// Van primero en cada pack: es lo que más preguntan los clientes. (En Diamante
// queda adentro de "Todo lo de Platino +".)
const ACTIVACION = "Activación de Windows incluida"
// Va resaltado en los cuatro packs: los clientes pedían soporte un mes
// después del trabajo, así que el plazo tiene que verse antes de pagar.
// Se dibuja aparte, DEBAJO de la lista y pegado al botón de reservar (pedido
// de Eze, 14/11): es lo último que se lee antes de tocar.
// 20/12/2026: más corto, en 1 renglón (era "...durante 10 días después de la
// optimización"), con el resto de "Más chicas".
const SOPORTE = "Soporte por WhatsApp durante 10 días"
// Diamante + Formateo lleva solo estos 2 renglones, con las palabras de Eze
// (19/12/2026: "es DEMASIADO CHOCLO"). Antes listaba uno por uno los 13
// puntos que ya incluye Diamante.
const FORMATEO = "Instalación de Windows desde 0"
const TODO_DIAMANTE = "Todo lo del plan Diamante"
// Diamante arranca con este renglón y abajo lista SOLO lo que suma: con toda
// la lista de Platino repetida, lo que hace que valga más quedaba perdido al
// final (decisión de Eze, 18/12/2026).
const TODO_PLATINO = "Todo lo de Platino +"

// 20/12/2026, "Más chicas" (Eze: "las tarjetas son enormes, demasiado choclo").
// Cada punto en 1 renglón: los mismos puntos y en el mismo orden, con menos
// palabras. Antes eran frases largas (ej. "Configuro tu procesador, placa de
// video y RAM para que den el máximo rendimiento, sin los límites de fábrica").
// Eze vio el ejemplo al lado de "Hoy" y dijo "me gusta más, sí".
const PACK_FEATURES = {
  platino: {
    headline: "+FPS · -Input Lag",
    features: [
      ACTIVACION,
      "Limpio archivos y basura que la frenan",
      "Apago procesos de fondo que no usás",
      "Bloqueo el rastreo de Microsoft",
      "Procesador, placa de video y RAM al máximo",
      "Mouse y teclado responden más rápido",
      "Ajustes para que el juego no tironee",
      "Estabilizo tu conexión y el ping",
    ],
  },
  diamante: {
    headline: "Máximo rendimiento",
    features: [
      TODO_PLATINO,
      "Secure Boot listo para los anti-cheat",
      "Entro al BIOS, lo más profundo de tu PC",
      "Procesador con menos calor y más FPS",
      "Un plus de rendimiento, sin arriesgar nada",
      "Calibro la ventilación, sin ruido de más",
    ],
  },
  formateo: {
    headline: "PC como nueva + Máximo rendimiento",
    features: [FORMATEO, TODO_DIAMANTE],
  },
  // 19/12/2026: corta, como Platino (Eze: "breve y preciso", eran 14 puntos).
  // Sale de los puntos que ya tenía. No va el de la energía: desde el 16/11
  // KUNZERA NOTEBOOKS no toca nada de energía (regla de Eze).
  notebooks: {
    headline: "Optimización profunda para notebooks",
    features: [
      ACTIVACION,
      "Limpieza profunda de archivos y basura",
      "Apago procesos de fondo que no usás",
      "Bloqueo el rastreo de Microsoft",
      "Elimino apps de fábrica y publicidad",
      "Mouse y teclado responden más rápido",
      "Tus juegos usan la placa de video dedicada",
      "No toco voltajes ni las apps de tu marca",
    ],
  },
} as const

// 19/12/2026: Eze volvió a estas tarjetas (la lista no le gustó). Respetando lo
// que ya había decidido: el Armado de PC tiene su página ("Armá tu PC",
// ArmaTuPC.tsx) y no va acá, y no vuelven los 3 cuadritos que iban arriba de
// las tarjetas: el 18/12 pidió sacar "Nada se cobra aparte · Punto de
// restauración".

// Los dos precios en la tarjeta (decisión de Eze, 18/12/2026): el grande es el
// de transferencia, "(12% de descuento)" en todas, y abajo el de Mercado Pago,
// que antes recién aparecía en el último paso del chat. Salen de lib/pricing,
// lo mismo que usa el cobro: el precio de MP se arma para que el 12% sea
// cierto en cada pack, así que nunca se desfasan.
export function MediosDePago({ priceArs }: { priceArs: number }) {
  return (
    <div className="mt-2 space-y-0.5 text-sm">
      <div className="text-white/80">
        Con transferencia{" "}
        {/* El espacio va afuera: si no entra, baja entero "(12% de descuento)" */}
        <span className="font-semibold text-brand-300 whitespace-nowrap">
          ({TRANSFER_DISCOUNT_PCT}% de descuento)
        </span>
      </div>
      <div className="text-white/60">
        ${mpTotal(priceArs).toLocaleString("es-AR")} con Mercado Pago
      </div>
    </div>
  )
}


export default function Pricing() {
  const { prices } = useSiteConfig()

  const packs = useMemo(
    () => [
      {
        name: PACKS.platino.name,
        tier: PACKS.platino.id,
        priceArs: prices.platino.ars,
        priceUsd: prices.platino.usd,
        icon: Zap,
        highlight: false,
        headline: PACK_FEATURES.platino.headline,
        features: PACK_FEATURES.platino.features,
      },
      {
        name: PACKS.diamante.name,
        tier: PACKS.diamante.id,
        priceArs: prices.diamante.ars,
        priceUsd: prices.diamante.usd,
        icon: Gem,
        highlight: true,
        headline: PACK_FEATURES.diamante.headline,
        features: PACK_FEATURES.diamante.features,
      },
      {
        name: PACKS.formateo.name,
        tier: PACKS.formateo.id,
        priceArs: prices.formateo.ars,
        priceUsd: prices.formateo.usd,
        icon: RefreshCw,
        highlight: false,
        headline: PACK_FEATURES.formateo.headline,
        features: PACK_FEATURES.formateo.features,
      },
      {
        name: PACKS.notebooks.name,
        tier: PACKS.notebooks.id,
        priceArs: prices.notebooks.ars,
        priceUsd: prices.notebooks.usd,
        icon: Laptop,
        highlight: false,
        headline: PACK_FEATURES.notebooks.headline,
        features: PACK_FEATURES.notebooks.features,
      },
    ],
    [prices],
  )

  return (
    <section id="pricing" className="relative pt-20 pb-12 md:pt-24 md:pb-16 section-padding scroll-mt-24">
      {/* 20/12/2026: en el celular, las tarjetas compactas como en la compu (era la
          opción "1 · Más juntas" del selector de PRUEBA, que se sacó). */}
      <div className="max-w-7xl 3xl:max-w-[1600px] mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          onViewportEnter={() => {
            // Se manda también desde el servidor (resiste bloqueadores/iOS) y
            // con los dos packs como content_ids, para poder armar públicos
            // de "vio los precios".
            //
            // El guard NO puede ser el `viewport={{once:true}}` de acá: eso
            // es por MONTAJE del componente, y <Pricing/> se monta en cada
            // carga de página. Quien recarga o vuelve al sitio sumaba un
            // ViewContent cada vez (la relación ViewContent/PageView en Meta
            // pasó de ~15% a ~60% en una semana). Con el guard en
            // sessionStorage se cuenta una vez por visita de verdad, igual
            // que Lead y AddToCart.
            if (firedOnceInSession("viewContent")) return
            markFiredOnceInSession("viewContent")
            trackServerBackedEvent("ViewContent", undefined, {
              content_name: "pricing_section",
              content_type: "product_group",
              content_ids: ["platino", "diamante", "formateo", "notebooks"],
            })
          }}
          className={`text-center max-w-2xl mx-auto mb-6 md:mb-8`}
        >
          <div className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-brand-950/60 border border-brand-900 text-brand-300 text-xs font-mono uppercase tracking-widest mb-3 md:mb-5`}>
            Packs Disponibles
          </div>
          <h2 className={`font-display font-black text-4xl md:text-5xl lg:text-6xl mb-2 md:mb-4 leading-tight`}>
            Elegí tu <span className="text-gradient-red">plan</span>
          </h2>
          <p className="text-white/60 text-base md:text-lg">
            Platino ajusta tu Windows a fondo. Diamante hace eso y además entra al hardware.
            Sin letra chica, sin sorpresas.
          </p>
        </motion.div>

        {/* Desde 1800px (3xl) van las 4 tarjetas en una fila (eran 5 con el Armado
            de PC, pedido de Eze 14/11; el Armado ahora tiene su página). Antes era
            desde 1536px (2xl), pero ahí "ARS · USD" no entraba al lado del precio
            y Eze lo quiere al lado en todas (19/12/2026): medido, con 4 por fila
            hacen falta 1800px y la fila de 1600. Más angosto van de a 2, y en el
            celular se apilan como siempre. */}
        <div
          className={`grid mx-auto lg:grid-cols-2 3xl:grid-cols-4 gap-4 md:gap-6 3xl:gap-5 max-w-5xl lg:max-w-7xl 3xl:max-w-[1600px]`}
        >
          {packs.map((pack, i) => {
            const Icon = pack.icon
            return (
              <motion.div
                key={pack.name}
                initial={{ opacity: 0, y: 40 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: i * 0.15 }}
                whileHover={{ y: -8 }}
                className={`relative rounded-3xl overflow-hidden flex flex-col h-full ${
                  pack.highlight
                    ? "bg-gradient-to-b from-brand-900/40 to-black border-2 border-brand-600 shadow-glow-red-lg"
                    : "glass-card"
                }`}
              >
                {pack.highlight && (
                  <>
                    <div className="absolute top-0 right-0 px-4 py-1.5 rounded-bl-xl bg-gradient-to-r from-brand-500 to-brand-700 text-white text-xs font-bold uppercase tracking-widest flex items-center gap-1.5">
                      <Crown className="w-3.5 h-3.5" />
                      Más elegido
                    </div>
                    <div className="absolute -top-40 -right-40 w-[400px] h-[400px] rounded-full pointer-events-none" style={{ background: "radial-gradient(circle, rgba(239,19,19,0.18) 0%, transparent 65%)" }} />
                  </>
                )}
                {/* Sin la etiqueta "Nuevo" en Formateo y Notebooks (Eze, 19/12/2026). */}

                <div className={`relative p-5 md:p-7 lg:p-6 3xl:p-5 flex flex-col flex-1`}>
                  {/* Header */}
                  <div className={`flex items-start justify-between mb-4 md:mb-4`}>
                    <div>
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-10 h-10 md:w-12 md:h-12 rounded-xl flex items-center justify-center ${
                            pack.highlight
                              ? "bg-gradient-to-br from-brand-500 to-brand-800 shadow-glow-red"
                              : "bg-gradient-to-br from-white/10 to-white/5"
                          }`}
                        >
                          <Icon className="w-6 h-6 text-white" />
                        </div>
                        <h3 className={`font-display font-black text-2xl md:text-3xl 3xl:text-2xl`}>
                          {pack.name}
                        </h3>
                      </div>
                      {/* Sin la frase gris de abajo del nombre (20/12/2026): repetía la lista.
                          Sigue en PACKS (la usan el chat y el panel). */}
                    </div>
                  </div>

                  <div
                    className={`inline-block px-3 py-1 rounded-md text-xs font-mono uppercase tracking-widest mb-4 md:mb-4 ${
                      pack.highlight
                        ? "bg-brand-500/20 text-brand-300 border border-brand-500/40"
                        : "bg-white/5 text-white/60 border border-white/10"
                    }`}
                  >
                    {pack.headline}
                  </div>

                  {/* Price. "ARS · USD" va al lado del precio en las 4 (Eze, 19/12/2026).
                      Entre 1024 y 1279px (2 por fila, la tarjeta más angosta) el precio va
                      en 42px: en 48px "$100.000 ARS · USD $90" no entraba (medido). En el
                      celular no entra al lado en ninguna y va abajo en las 4, como siempre:
                      ahí va en su propia línea y sin el "·" (quedaba colgando al principio). */}
                  <div className="mb-5">
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <span className={`font-display font-black text-[40px] md:text-6xl lg:text-[42px] xl:text-5xl 3xl:text-4xl text-white`}>
                        ${pack.priceArs.toLocaleString("es-AR")}
                      </span>
                      <span className="text-white/60 text-sm">ARS</span>
                      <span className="basis-full sm:basis-auto text-white/50 text-sm font-mono">
                        <span className="hidden sm:inline">· </span>USD ${pack.priceUsd.toLocaleString("es-AR")}
                      </span>
                    </div>
                    <MediosDePago priceArs={pack.priceArs} />
                    <div className="text-white/60 text-sm mt-1">
                      Pago único · Sin mensualidades
                    </div>
                  </div>

                  {/* Features */}
                  <ul className={`space-y-2 mb-4 md:space-y-2 md:mb-4 flex-1`}>
                    {pack.features.map((feat) => {
                      // En Diamante + Formateo van resaltados los 2 renglones (Eze,
                      // 29/12/2026: "Todo lo del plan Diamante" no resaltaba).
                      const destacado = pack.tier === "formateo"
                      // "Todo lo de Platino +" (Diamante): en negrita, sin recuadro.
                      const resumen = feat === TODO_PLATINO
                      return (
                      <li
                        key={feat}
                        className={`flex items-start gap-3 ${
                          destacado
                            ? "-mx-3 px-3 py-2.5 rounded-xl bg-brand-500/10 border border-brand-500/40"
                            : ""
                        }`}
                      >
                        {/* Tildes todos grises (Eze, 19/12/2026, opción 1 de 3): con
                            algunos en rojo (todo Diamante, el 1.º de Formateo) "hace
                            creer que es más importante que otros". El rojo queda para
                            los recuadros (los 2 de Formateo y el soporte). */}
                        <div className="mt-0.5 w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 bg-white/10">
                          <Check className="w-3 h-3 text-white" strokeWidth={3} />
                        </div>
                        <span
                          className={`text-sm leading-snug md:leading-snug ${
                            destacado || resumen ? "text-white font-semibold" : "text-white/80"
                          }`}
                        >
                          {feat}
                        </span>
                      </li>
                      )
                    })}
                  </ul>

                  {/* Soporte: al final, pegado al botón */}
                  <div className={`-mx-3 mb-4 py-2.5 md:mb-4 md:py-2 px-3 rounded-xl bg-brand-500/10 border border-brand-500/40 flex items-start gap-3`}>
                    <div className="mt-0.5 w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 bg-white/10">
                      <Check className="w-3 h-3 text-white" strokeWidth={3} />
                    </div>
                    <span className="text-sm leading-relaxed text-white font-semibold">{SOPORTE}</span>
                  </div>

                  {/* CTA */}
                  <button
                    onClick={() => openChat({ pack: pack.tier as Pack })}
                    className={`mt-auto flex items-center justify-center gap-2 w-full py-3.5 md:py-3 3xl:px-1 3xl:gap-1 3xl:text-[13px] rounded-xl font-semibold transition-all group ${
                      pack.highlight
                        ? "bg-gradient-to-r from-brand-500 to-brand-700 hover:from-brand-400 hover:to-brand-600 shadow-lg shadow-brand-900/50"
                        : "bg-white/5 hover:bg-white/10 border border-white/10 hover:border-brand-500/60"
                    }`}
                  >
                    Reservar {pack.name}
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition" />
                  </button>
                </div>
              </motion.div>
            )
          })}
        </div>

        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.5 }}
          className={`text-center text-sm mt-6 md:mt-6 space-y-2`}
        >
          {/* 20/12/2026 (propuesta 4): "tu turno no se pierde", lo que Eze hace
              desde el 17/11/2026. También está en la FAQ. */}
          <p className="text-white/70">
            <b className="text-white">¿No podés usar tu turno?</b> Tu pago no se pierde: queda guardado, sin
            vencimiento.
          </p>
          <p className="text-white/40 font-mono">
            * Transferencia bancaria o Mercado Pago. Consultá otros métodos por WhatsApp.
          </p>
        </motion.div>
      </div>
    </section>
  )
}
