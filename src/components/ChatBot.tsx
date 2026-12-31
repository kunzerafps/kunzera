import { AnimatePresence, motion } from "framer-motion"
import { Bot, X } from "lucide-react"
import { useCallback, useEffect, useRef, useState } from "react"
import ChatContainer from "./chatbot/ChatContainer"
import ChatWindow from "./chatbot/ChatWindow"
import { useChatFlow } from "../hooks/useChatFlow"
import { useOrderSubmit } from "../hooks/useOrderSubmit"
import { eventoDelBoton, isExpanded } from "../lib/chatFlow"
import type { FlowEvent } from "../types/order"
import { emitChatProgress, listenOpenChat, type OpenChatDetail } from "../lib/chatBus"
import { PACKS } from "../lib/packs"
import { trackServerBackedEvent } from "../lib/pixel"
import { trackContactOnce } from "../lib/contactEvent"
import { packEventParams } from "../lib/prices"
import { addToCartFiredForPack, markAddToCartFiredForPack, mpStartedFor } from "../lib/storage"
import { useEsCelular, usePortadaALaVista } from "../hooks/usePortada"

export default function ChatBot() {
  const flow = useChatFlow()
  const { submit } = useOrderSubmit(flow.dispatch)
  const [unread, setUnread] = useState(1)
  const pendingIntent = useRef<OpenChatDetail | null>(null)
  // Cada botón de la web suma 1, así el pedido se atiende aunque el chat no
  // cambie de estado (ya estaba en el saludo, o ya en el formulario).
  const [botonesTocados, setBotonesTocados] = useState(0)
  const contactFired = useRef(false)
  // El chat se abrió solo por un deep-link de anuncio (/reservar, ?pack=…),
  // no por un clic de la persona. En ese caso NO se manda el pixel "Contact":
  // contarlo sin interacción real infla el evento en todo el tráfico pago y
  // Meta deja de poder distinguir quién se enganchó de verdad.
  const autoOpened = useRef(false)
  // ¿La persona ya tocó o escribió algo adentro del chat? Todo lo que pasa
  // por ChatWindow (chips, formularios, texto) es una acción suya; lo único
  // que se despacha "solo" es la intención del link (/reservar/<pack>) y el
  // retomar automático del pedido. Ver el AddToCart de abajo.
  const [interacted, setInteracted] = useState(false)
  const userDispatch = useCallback(
    (ev: FlowEvent) => {
      setInteracted(true)
      flow.dispatch(ev)
    },
    [flow.dispatch],
  )

  useEffect(() => {
    if (flow.open) setUnread(0)
  }, [flow.open])

  // En el celular, el botón del chat no aparece mientras se ve la portada del
  // Inicio: tapaba los precios (19/12/2026). Aparece junto con la barra de
  // abajo. Al cargar la página sale con su demora de siempre (1,3 s); después,
  // al bajar, aparece en el momento.
  const portada = usePortadaALaVista()
  const esCelular = useEsCelular()
  const lanzadorOculto = esCelular && portada
  const [demoraLanzador, setDemoraLanzador] = useState(1.3)
  useEffect(() => {
    const t = setTimeout(() => setDemoraLanzador(0), 1500)
    return () => clearTimeout(t)
  }, [])

  // Avisa al botón flotante de WhatsApp que se esconda cuando la persona ya se
  // comprometió con una reserva (eligió un pack o entró al formulario) — no
  // queremos desviar a alguien que está por comprar. En "greeting"/"exploring"
  // sigue visible: ahí todavía puede tener una duda que lo frene.
  useEffect(() => {
    emitChatProgress(flow.open && (flow.ctx.state === "planPicked" || isExpanded(flow.ctx.state)))
  }, [flow.open, flow.ctx.state])

  // AddToCart ("eligió un pack"), disparador ÚNICO para los cuatro caminos.
  //
  // Antes vivía en el handler del chip del chat (ChatWindow), así que solo
  // contaba a quien tocaba el globito adentro del chat. El botón "Reservar
  // Platino/Diamante" de la sección de precios y los deep-links de anuncios
  // (/reservar/<pack>, ?pack=) despachan SELECT_CHIP directo desde acá abajo,
  // salteándolo — justo el tráfico pago con más intención. En los datos de
  // Meta eso se veía como más InitiateCheckout que AddToCart, que en un
  // embudo real es imposible.
  //
  // Mirando `draft.pack` se cubren los cuatro caminos con un solo punto,
  // porque todos terminan pasando por el reducer. El guard vive en
  // sessionStorage y guarda QUÉ pack se mandó: si la persona compara los dos
  // y cambia, sale de nuevo con el pack y el precio correctos (antes quedaba
  // pegado al primero).
  //
  // Si el chat se abrió SOLO (link /reservar/<pack> de un anuncio, o el
  // pedido guardado que se reabre al volver del banco), el pack ya viene
  // elegido sin que la persona haya hecho nada. Ahí se espera a su primera
  // acción real (escribir el nombre, tocar un botón): si no, cada clic del
  // anuncio contaba como "agregó al carrito" y Meta aprendía de gente que
  // solo entró. Mismo criterio que el Contact de abajo.
  //
  // Al volver de Mercado Pago pasaba lo mismo (31/12/2026): el chat se abre
  // solo en el "¡Listo!" y salía otro AddToCart de una compra ya hecha. En
  // "confirmed" no se está eligiendo nada, así que ahí nunca sale.
  useEffect(() => {
    const pack = flow.ctx.draft.pack
    if (!pack || flow.ctx.state === "confirmed") return
    if ((autoOpened.current || flow.volvioDeMp) && !interacted) return
    if (addToCartFiredForPack() === pack) return
    markAddToCartFiredForPack(pack)
    trackServerBackedEvent("AddToCart", undefined, packEventParams(pack))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flow.ctx.draft.pack, interacted])

  // Contact: señal de "abrió el chat de reserva", sin importar si entró por
  // el botón "Reservar" (Navbar/Hero/Pricing/CTA, vía chatBus) o tocando
  // directo el ícono flotante.
  //
  // El tope ahora es COMPARTIDO con los otros tres botones de WhatsApp (ver
  // contactEvent.ts) y vive en sessionStorage, no en este ref: antes cada
  // sitio contaba por su lado y una misma persona podía generar 3 o 4
  // Contact en la misma visita (abrir el chat + tocar el flotante + el del
  // pie). El ref se conserva igual para no reintentar en cada render.
  useEffect(() => {
    if (flow.open && !contactFired.current && !autoOpened.current && !flow.volvioDeMp) {
      contactFired.current = true
      const pack = pendingIntent.current?.pack
      trackContactOnce(pack ? PACKS[pack].name : "chat_bot", {
        whatsapp: flow.ctx.draft.whatsapp,
        nombre: flow.ctx.draft.nombre,
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flow.open])

  // Volvió de transferir desde la app del banco: si el pedido guardado quedó
  // en la pantalla de pago o en "subir comprobante", se abre solo ahí. También
  // si ya pagó y le falta elegir otro turno (31/12/2026). Antes
  // el aviso "Tenés un pedido sin terminar" aparecía únicamente si la persona
  // abría el chat por su cuenta, y muchos no volvían a tocar "Ya pagué".
  // Cuenta como apertura automática: NO manda Contact.
  // No se reabre si ese pedido ya fue a Mercado Pago (podría pagar dos veces)
  // ni cuando se está volviendo del checkout de MP (?mp=, lo maneja useChatFlow).
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("mp")) return
    const r = flow.resumable
    if (!r || (r.state !== "payment" && r.state !== "uploadProof" && !r.draft.yaPago)) return
    if (r.draft.idempotencyKey && mpStartedFor() === r.draft.idempotencyKey) return
    // Una sola vez por visita: si lo cierra, no se le vuelve a abrir en cada recarga.
    try {
      if (sessionStorage.getItem("kz_autoresume_done")) return
      sessionStorage.setItem("kz_autoresume_done", "1")
    } catch {
      // sessionStorage no disponible: igual se abre
    }
    autoOpened.current = true
    flow.resumeDraft()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Escucha eventos externos ("Reservar" desde Navbar/Hero/Pricing/CTA, y los
  // deep-links de anuncios vía deeplink.ts)
  useEffect(() => {
    const off = listenOpenChat((detail) => {
      pendingIntent.current = detail
      setBotonesTocados((n) => n + 1)
      if (detail.auto) autoOpened.current = true
      // Tocar un botón "Reservar" de la web es una acción real de la persona.
      else setInteracted(true)
      flow.setOpen(true)
    })
    return off
  }, [flow.setOpen])

  // Atiende el botón tocado en la web. Antes solo se atendía en el saludo:
  // si el chat ya se había abierto, el botón no hacía nada o seguía con el
  // pack de antes (19/12/2026). Qué hace en cada paso: eventoDelBoton.
  // "Reservar <pack>" va directo al nombre (ver PICK_PACK en chatFlow.ts).
  useEffect(() => {
    const intent = pendingIntent.current
    if (!intent) return
    const ev = eventoDelBoton(flow.ctx.state, intent)
    if (ev === "esperar") return
    pendingIntent.current = null
    if (!ev) return
    const timer = setTimeout(() => flow.dispatch(ev), 300)
    return () => clearTimeout(timer)
  }, [flow.ctx.state, flow.dispatch, botonesTocados])

  const mode = flow.forceExpanded
    ? "expanded"
    : isExpanded(flow.ctx.state)
    ? "expanded"
    : "compact"

  const handleToggleExpand = () => {
    if (mode === "expanded") {
      flow.setForceExpanded(false)
    } else {
      flow.setForceExpanded(true)
    }
  }

  const handleClose = () => {
    flow.setOpen(false)
    flow.setForceExpanded(false)
  }

  // "Descartar" un pedido = arrancar limpio: también se olvida cualquier
  // intención de deep-link/anuncio pendiente, para no auto-seleccionar un pack
  // justo después de que la persona pidió empezar de cero.
  const handleDiscard = () => {
    pendingIntent.current = null
    flow.discardDraft()
  }

  // Tecla ESC cierra el chat cuando está abierto
  useEffect(() => {
    if (!flow.open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        flow.setOpen(false)
        flow.setForceExpanded(false)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [flow.open, flow.setOpen, flow.setForceExpanded])

  return (
    <>
      {/* Launcher button */}
      <motion.button
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: lanzadorOculto ? 0 : 1, opacity: lanzadorOculto ? 0 : 1 }}
        transition={{ delay: lanzadorOculto ? 0 : demoraLanzador, type: "spring", stiffness: 200 }}
        onClick={() => flow.setOpen(!flow.open)}
        aria-label={flow.open ? "Cerrar chat" : "Abrir chat"}
        aria-hidden={lanzadorOculto}
        tabIndex={lanzadorOculto ? -1 : 0}
        style={{ pointerEvents: lanzadorOculto ? "none" : "auto" }}
        className={`fixed bottom-20 right-6 z-[60] group md:bottom-6 ${
          flow.open ? "hidden sm:block" : "block"
        }`}
      >
        <div className="launcher-pulse relative">
          <div className="relative w-14 h-14 rounded-full bg-gradient-to-br from-brand-500 to-brand-800 flex items-center justify-center shadow-2xl shadow-brand-900/60 hover:scale-110 transition overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-white/20 to-transparent" />
            <AnimatePresence mode="wait" initial={false}>
              {flow.open ? (
                <motion.div
                  key="x"
                  initial={{ rotate: -90, opacity: 0 }}
                  animate={{ rotate: 0, opacity: 1 }}
                  exit={{ rotate: 90, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <X className="w-6 h-6 text-white" />
                </motion.div>
              ) : (
                <motion.div
                  key="bot"
                  initial={{ rotate: 90, opacity: 0 }}
                  animate={{ rotate: 0, opacity: 1 }}
                  exit={{ rotate: -90, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <Bot className="w-7 h-7 text-white" />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          {/* El globito va afuera del círculo: adentro el overflow-hidden lo
              cortaba y se veía una media luna sin el número (19/12/2026). */}
          {unread > 0 && !flow.open && (
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-white text-brand-700 text-[11px] font-bold flex items-center justify-center border-2 border-[#08090a]"
            >
              {unread}
            </motion.span>
          )}
        </div>
      </motion.button>

      <ChatContainer
        open={flow.open}
        mode={mode}
        onBackdropClick={handleClose}
      >
        <ChatWindow
          ctx={flow.ctx}
          dispatch={userDispatch}
          typing={flow.typing}
          onClose={handleClose}
          onToggleExpand={handleToggleExpand}
          expanded={mode === "expanded"}
          onSubmit={submit}
          resumable={flow.resumable}
          onResume={flow.resumeDraft}
          onDiscard={handleDiscard}
        />
      </ChatContainer>
    </>
  )
}
