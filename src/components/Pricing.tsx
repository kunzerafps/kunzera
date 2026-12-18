import { motion } from "framer-motion"
import { Check, Gem, Zap, ArrowRight, Crown, Layers, ShieldCheck, PiggyBank, RefreshCw, Laptop, Puzzle } from "lucide-react"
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
const SOPORTE = "Soporte por WhatsApp durante 10 días después de la optimización"
const SECURE_BOOT = "Configuro el Secure Boot, que piden varios anti-cheat para dejarte jugar"
const FORMATEO = "Instalación de Windows desde cero: tu PC arranca limpia, como recién comprada"
// Diamante arranca con este renglón y abajo lista SOLO lo que suma: con toda
// la lista de Platino repetida, lo que hace que valga más quedaba perdido al
// final (decisión de Eze, 18/12/2026).
const TODO_PLATINO = "Todo lo de Platino +"

const PLATINO_FEATURES = [
  "Limpio tu PC de archivos y basura que la hacen más lenta",
  "Apago procesos de Windows que corren de fondo sin que los uses",
  "Bloqueo el rastreo de Microsoft que te consume recursos",
  "Configuro tu procesador, placa de video y RAM para que den el máximo rendimiento, sin los límites de fábrica",
  "Hago que tu mouse y teclado respondan más rápido, sin demora",
  "Ajustes internos para que el juego no se trabe ni tironee",
  "Estabilizo tu conexión para que no se corte ni suba el ping en medio de una partida",
]

const DIAMANTE_ONLY_FEATURES = [
  "Entro a la configuración más profunda de tu PC (el BIOS), algo que Windows ni te deja tocar",
  "Bajo el consumo del procesador sin perder potencia: más FPS y menos calor",
  "Le saco un plus de rendimiento extra al hardware, de forma controlada y sin arriesgar nada",
  "Calibro la ventilación para que no se recaliente, sin ruido de más",
]

const PACK_FEATURES = {
  platino: {
    headline: "+FPS · -Input Lag",
    features: [ACTIVACION, ...PLATINO_FEATURES],
  },
  diamante: {
    headline: "Máximo rendimiento",
    features: [TODO_PLATINO, SECURE_BOOT, ...DIAMANTE_ONLY_FEATURES],
  },
  formateo: {
    headline: "PC como nueva + Máximo rendimiento",
    features: [FORMATEO, ACTIVACION, SECURE_BOOT, ...PLATINO_FEATURES, ...DIAMANTE_ONLY_FEATURES],
  },
  notebooks: {
    headline: "Optimización profunda para notebooks",
    features: [
      ACTIVACION,
      "Configuración completa de Windows, a un nivel que no encontrás en ningún menú: queda ágil y enfocado en tus juegos o lo que sea que hagas en tu notebook",
      "Limpieza profunda de archivos y basura que la hacen más lenta",
      "Apago procesos y servicios de Windows que corren de fondo sin que los uses",
      "Bloqueo el rastreo de Microsoft que te consume recursos",
      "Elimino las apps que vienen de fábrica y no usás, y las sugerencias y publicidad de Windows",
      "Apago la telemetría de Windows, que trabaja de fondo sin que la pidas",
      "Saco animaciones y efectos visuales para que Windows responda al instante",
      "Si jugás, tus juegos pasan a tener prioridad máxima por encima de Steam, Epic y otros launchers",
      "Optimizo cómo se reparte la energía: sin forzar el procesador, la placa de video aprovecha mejor los watts para darte su máximo rendimiento",
      "Si jugás, hago que tus juegos usen siempre la placa de video dedicada, no la integrada",
      "Mouse y teclado con respuesta más rápida, sin demora",
      "Ajustes internos avanzados para que tu notebook no se trabe ni tironee",
      "Respeto las apps de tu marca (Armoury Crate, Vantage, Omen) y no toco voltajes: máximo rendimiento sin riesgos",
    ],
  },
} as const

// Puntos de la tarjeta "Armado de PC" (servicio sin sesión remota).
const ARMADO_FEATURES = [
  "Te digo qué comprar, pieza por pieza, según tu presupuesto: lo mejor en precio-calidad",
  "Sirve para armar una PC de cero o para mejorar la que ya tenés",
  "Pensado para que puedas seguir mejorándola más adelante sin tirar lo que compraste",
  "Te llega por WhatsApp en 24 a 48 hs",
]

const TRUST_MINI = [
  {
    icon: Layers,
    title: "Todos los packs incluyen:",
    desc: "procesador, placa de video, RAM, mouse, teclado y cualquier otro periférico. Nada se cobra aparte.",
  },
  {
    icon: ShieldCheck,
    title: "Tu respaldo:",
    desc: "punto de restauración y backup del registro antes de tocar nada. Si algo no te cierra, revierto todo.",
  },
  {
    icon: PiggyBank,
    title: "Antes de gastar en hardware nuevo:",
    desc: "tu PC probablemente rinde muy por debajo de lo que puede dar. Optimizar sale una fracción de una placa nueva.",
  },
]

// Los dos precios en la tarjeta (decisión de Eze, 18/12/2026): el grande es el
// de transferencia, "(12% de descuento)" en todas, y abajo el de Mercado Pago,
// que antes recién aparecía en el último paso del chat. Salen de lib/pricing,
// lo mismo que usa el cobro: el precio de MP se arma para que el 12% sea
// cierto en cada pack, así que nunca se desfasan.
function MediosDePago({ priceArs }: { priceArs: number }) {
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
        tagline: PACKS.platino.tagline,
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
        tagline: PACKS.diamante.tagline,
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
        tagline: PACKS.formateo.tagline,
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
        tagline: PACKS.notebooks.tagline,
        headline: PACK_FEATURES.notebooks.headline,
        features: PACK_FEATURES.notebooks.features,
      },
    ],
    [prices],
  )

  return (
    <section id="pricing" className="relative py-24 md:py-32 section-padding scroll-mt-24">
      <div className="max-w-7xl 2xl:max-w-[1500px] mx-auto">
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
          className="text-center max-w-2xl mx-auto mb-16"
        >
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-brand-950/60 border border-brand-900 text-brand-300 text-xs font-mono uppercase tracking-widest mb-5">
            Packs Disponibles
          </div>
          <h2 className="font-display font-black text-4xl md:text-5xl lg:text-6xl mb-4 leading-tight">
            Elegí tu <span className="text-gradient-red">plan</span>
          </h2>
          <p className="text-white/60 text-lg">
            Platino ajusta tu Windows a fondo. Diamante hace eso y además entra al hardware.
            Sin letra chica, sin sorpresas.
          </p>
        </motion.div>

        <div className="grid md:grid-cols-3 gap-3.5 max-w-5xl mx-auto mb-8">
          {TRUST_MINI.map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="rounded-2xl bg-brand-950/60 border border-brand-900 p-4 flex items-start gap-3"
            >
              <Icon className="w-[19px] h-[19px] text-brand-400 flex-none mt-0.5" />
              <p className="text-[13px] text-white/70 leading-relaxed">
                <b className="text-white">{title}</b> {desc}
              </p>
            </div>
          ))}
        </div>

        {/* En pantallas anchas (2xl) van las 5 tarjetas en una fila, Armado de PC
            incluida (pedido de Eze, 14/11). Más angosto, cada una cambia de lado a
            lado y en el celular se apilan como siempre. */}
        <div className="grid lg:grid-cols-2 2xl:grid-cols-5 gap-6 2xl:gap-5 max-w-5xl lg:max-w-7xl 2xl:max-w-[1500px] mx-auto">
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
                {(pack.tier === "formateo" || pack.tier === "notebooks") && (
                  <div className="absolute top-0 right-0 px-4 py-1.5 rounded-bl-xl bg-white/10 border-l border-b border-brand-300/30 text-brand-300 text-xs font-bold uppercase tracking-widest">
                    Nuevo
                  </div>
                )}

                <div className="relative p-8 md:p-10 lg:p-8 2xl:p-6 flex flex-col flex-1">
                  {/* Header */}
                  <div className="flex items-start justify-between mb-6">
                    <div>
                      <div className="flex items-center gap-3 mb-2">
                        <div
                          className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                            pack.highlight
                              ? "bg-gradient-to-br from-brand-500 to-brand-800 shadow-glow-red"
                              : "bg-gradient-to-br from-white/10 to-white/5"
                          }`}
                        >
                          <Icon className="w-6 h-6 text-white" />
                        </div>
                        <h3 className="font-display font-black text-3xl 2xl:text-2xl">
                          {pack.name}
                        </h3>
                      </div>
                      <p className="text-white/50 text-sm">{pack.tagline}</p>
                    </div>
                  </div>

                  <div
                    className={`inline-block px-3 py-1 rounded-md text-xs font-mono uppercase tracking-widest mb-6 ${
                      pack.highlight
                        ? "bg-brand-500/20 text-brand-300 border border-brand-500/40"
                        : "bg-white/5 text-white/60 border border-white/10"
                    }`}
                  >
                    {pack.headline}
                  </div>

                  {/* Price */}
                  <div className="mb-8">
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <span className="font-display font-black text-5xl md:text-6xl lg:text-5xl 2xl:text-4xl text-white">
                        ${pack.priceArs.toLocaleString("es-AR")}
                      </span>
                      <span className="text-white/60 text-sm">ARS</span>
                      <span className="text-white/50 text-sm font-mono">
                        · USD ${pack.priceUsd.toLocaleString("es-AR")}
                      </span>
                    </div>
                    <MediosDePago priceArs={pack.priceArs} />
                    <div className="text-white/60 text-sm mt-1">
                      Pago único · Sin mensualidades
                    </div>
                  </div>

                  {/* Features */}
                  <ul className="space-y-3 mb-5 flex-1">
                    {pack.features.map((feat, idx) => {
                      // En Diamante + Formateo se resalta el primer ítem: es lo
                      // único que lo diferencia del Diamante.
                      const destacado = pack.tier === "formateo" && idx === 0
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
                        <div
                          className={`mt-0.5 w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 ${
                            pack.highlight || destacado
                              ? "bg-brand-500"
                              : "bg-white/10"
                          }`}
                        >
                          <Check className="w-3 h-3 text-white" strokeWidth={3} />
                        </div>
                        <span
                          className={`text-sm leading-relaxed ${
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
                  <div className="-mx-3 mb-5 px-3 py-2.5 rounded-xl bg-brand-500/10 border border-brand-500/40 flex items-start gap-3">
                    <div className="mt-0.5 w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 bg-brand-500">
                      <Check className="w-3 h-3 text-white" strokeWidth={3} />
                    </div>
                    <span className="text-sm leading-relaxed text-white font-semibold">{SOPORTE}</span>
                  </div>

                  {/* CTA */}
                  <button
                    onClick={() => openChat({ pack: pack.tier as Pack })}
                    className={`mt-auto flex items-center justify-center gap-2 w-full py-4 2xl:px-1 2xl:gap-1 2xl:text-[13px] rounded-xl font-semibold transition-all group ${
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

        {/* Armado de PC: quinta tarjeta. Es otro tipo de servicio (sin sesión
            remota ni turno), así que no lleva los puntos de las optimizaciones.
            En 2 columnas (lg) ocupa la fila entera; en 5 columnas (2xl) es una
            tarjeta más de la fila. */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="relative glass-card rounded-3xl overflow-hidden flex flex-col h-full lg:col-span-2 2xl:col-span-1"
        >
          <div className="absolute top-0 right-0 px-4 py-1.5 rounded-bl-xl bg-white/10 border-l border-b border-brand-300/30 text-brand-300 text-xs font-bold uppercase tracking-widest">
            Nuevo
          </div>

          <div className="relative p-8 md:p-10 lg:p-8 2xl:p-6 grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-8 lg:gap-12 2xl:flex 2xl:flex-col 2xl:flex-1 2xl:gap-8">
            <div className="flex flex-col">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-gradient-to-br from-white/10 to-white/5 flex-shrink-0">
                  <Puzzle className="w-6 h-6 text-white" />
                </div>
                <h3 className="font-display font-black text-3xl 2xl:text-2xl">{PACKS.armado.name}</h3>
              </div>
              <p className="text-white/50 text-sm mb-6">
                ¿Todavía no tenés la PC, o querés mejorar la que tenés? Te digo qué comprar.
              </p>

              <div className="self-start px-3 py-1 rounded-md text-xs font-mono uppercase tracking-widest mb-6 bg-white/5 text-white/60 border border-white/10">
                Sin sesión remota · Entrega en 24-48 hs
              </div>

              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="font-display font-black text-5xl md:text-6xl lg:text-5xl 2xl:text-4xl text-white">
                  ${prices.armado.ars.toLocaleString("es-AR")}
                </span>
                <span className="text-white/60 text-sm">ARS</span>
              </div>
              <MediosDePago priceArs={prices.armado.ars} />
              <div className="text-white/60 text-sm mt-1">Pago único · Sin mensualidades</div>
            </div>

            <div className="flex flex-col 2xl:flex-1">
              <ul className="grid sm:grid-cols-2 2xl:grid-cols-1 gap-x-6 gap-y-3 mb-6">
                {ARMADO_FEATURES.map((feat) => (
                  <li key={feat} className="flex items-start gap-3">
                    <div className="mt-0.5 w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 bg-white/10">
                      <Check className="w-3 h-3 text-white" strokeWidth={3} />
                    </div>
                    <span className="text-sm leading-relaxed text-white/80">{feat}</span>
                  </li>
                ))}
              </ul>
              <p className="text-white/50 text-xs mb-6">
                La lista se entrega una sola vez, sin ajustes.
              </p>
              <button
                onClick={() => openChat({ pack: "armado" })}
                className="mt-auto flex items-center justify-center gap-2 w-full py-4 2xl:px-1 2xl:gap-1 2xl:text-[13px] rounded-xl font-semibold transition-all group bg-white/5 hover:bg-white/10 border border-white/10 hover:border-brand-500/60"
              >
                Pedir armado
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition" />
              </button>
            </div>
          </div>
        </motion.div>
        </div>

        <motion.p
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.5 }}
          className="text-center text-white/40 text-sm mt-10 font-mono"
        >
          * Transferencia bancaria o Mercado Pago. Consultá otros métodos por WhatsApp.
        </motion.p>
      </div>
    </section>
  )
}
