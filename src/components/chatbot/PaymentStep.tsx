import { motion } from "framer-motion"
import { ArrowLeft, Check, Copy, CreditCard, Landmark } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import type { OrderDraft } from "../../types/order"
import { BINANCE_EMAIL, MP_ALIAS, MP_ALIAS_TITULAR } from "../../lib/constants"
import { formatARS } from "../../lib/formatters"
import { useSiteConfig } from "../../hooks/useWaMessages"
import { randomId } from "../../lib/crypto"
import { markMpStarted, saveDraft } from "../../lib/storage"
import { prepararArmado } from "../../lib/armado"
import { mpTotal } from "../../lib/pricing"
import { trackServerBackedEvent } from "../../lib/pixel"
import { packEventParams } from "../../lib/prices"
import { captureAttribution } from "../../lib/attributionCapture"
import { enInstagram } from "../../lib/navegador"

type Props = {
  draft: OrderDraft
  onPaid: () => void
  onBack: () => void
  onKeyReady: (key: string) => void
}

type Method = "transferencia" | "binance" | "mercadopago"

// Binance está DADO DE BAJA como método de pago (decisión de Eze, 2026-08-30:
// "JAMÁS vendo por Binance"). Se saca de esta lista y con eso desaparece de la
// pantalla de pago — es el único lugar que dibuja las solapas.
//
// A propósito NO se borra el resto de la maquinaria (el tipo `Method`,
// ALIAS_METHODS.binance, `getPaymentMethod` devolviendo "binance",
// tag-payment-method, la regla de facturación que no factura Binance): hay
// reservas VIEJAS etiquetadas así, y romper eso les cambiaría la facturación
// o el evento de Compra retroactivamente. Para volver a ofrecerlo alcanza con
// devolver la línea a este array.
//
// Efecto colateral bueno: con esto se cae solo el problema de que las ventas
// por Binance le informaban a Meta pesos habiendo cobrado dólares.
const METHODS: {
  id: Method
  label: string
  icon: typeof CreditCard
}[] = [
  { id: "transferencia", label: "Transferencia", icon: Landmark },
  { id: "mercadopago", label: "Mercado Pago", icon: CreditCard },
]

const ALIAS_METHODS: Record<
  "transferencia" | "binance",
  { fieldLabel: string; value: string; helper: string; titular?: string }
> = {
  transferencia: {
    fieldLabel: "Alias Mercado Pago",
    value: MP_ALIAS,
    titular: MP_ALIAS_TITULAR,
    helper:
      "Transferí desde la app de Mercado Pago o tu banco al alias. Luego subí el comprobante para confirmar la reserva.",
  },
  binance: {
    fieldLabel: "Email Binance Pay (USDT)",
    value: BINANCE_EMAIL,
    helper:
      "Mandá el equivalente en USDT desde Binance Pay al email. Después subí el comprobante para confirmar la reserva.",
  },
}

export default function PaymentStep({ draft, onPaid, onBack, onKeyReady }: Props) {
  const { prices } = useSiteConfig()
  const [method, setMethod] = useState<Method>("transferencia")
  const [copied, setCopied] = useState(false)
  const [amountCopied, setAmountCopied] = useState(false)
  // Qué método se etiqueta al facturar no debería depender de en qué tab
  // haya quedado parado el cliente al tocar "Ya pagué" (switchMethod deja
  // cambiar de tab en cualquier momento, incluso después de pagar) — eso
  // etiquetaría mal si copió el alias de Binance y después volvió a mirar
  // la tab de Transferencia antes de confirmar. Se guarda el método en el
  // momento en que efectivamente copia el dato de pago (la señal más
  // confiable de cuál usó de verdad) y esa es la que se manda a
  // tag-payment-method; si nunca copió nada, se sigue usando el tab activo
  // como antes (mismo comportamiento que ya existía).
  const [paidWithMethod, setPaidWithMethod] = useState<"transferencia" | "binance" | null>(null)
  const [mpLoading, setMpLoading] = useState(false)
  const [mpError, setMpError] = useState<string | null>(null)

  // El idempotencyKey se decide UNA sola vez apenas se entra a pagar (no en
  // cada click) y se comparte con el resto de los métodos vía onKeyReady,
  // para que reintentar o cambiar de método de pago apunten al mismo pedido.
  const [idempotencyKey] = useState(() => draft.idempotencyKey || randomId())

  // Además del check de arriba (que cubre volver a entrar a pagar en una
  // orden que ya tiene idempotencyKey), este ref cubre el doble-mount que
  // hace React StrictMode en desarrollo: las dos invocaciones ocurren antes
  // de que onKeyReady() alcance a actualizar draft.idempotencyKey en el
  // padre, así que ese check solo no alcanza para frenar la segunda -
  // duplicaba InitiateCheckout y el POST a capture-attribution (bug real,
  // encontrado en review). El ref sí sobrevive el mount→cleanup→mount de
  // StrictMode porque es la misma instancia de componente.
  const setupDone = useRef(false)

  useEffect(() => {
    if (draft.idempotencyKey || setupDone.current) return // ya se hizo esto la primera vez que se entró a pagar
    setupDone.current = true
    onKeyReady(idempotencyKey)

    // InitiateCheckout: señal de "entró a pagar", distinta de Purchase (que
    // recién se manda cuando el pago está confirmado de verdad, ver
    // useChatFlow.ts). Cliente-side está bien acá — a diferencia de
    // Purchase, no hace falta que sea a prueba de bloqueadores de anuncios.
    const packParams = packEventParams(draft.pack)
    const packBasePrice = typeof packParams.value === "number" ? packParams.value : undefined
    trackServerBackedEvent(
      "InitiateCheckout",
      { whatsapp: draft.whatsapp, nombre: draft.nombre, email: draft.email },
      {
        ...packParams,
        // El monto real que va a pagar manda sobre el precio base del pack.
        value: draft.monto ?? packBasePrice ?? 0,
        currency: "ARS",
      },
    )

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Captura del rastro del anuncio (fbp/fbc/visitorId/utm + IP y user-agent
  // que agrega el servidor) — ACÁ, mientras hay una sesión de navegador real.
  // Si se capturara recién cuando el admin confirma el pago
  // (transferencia/binance, horas o días después), ya no habría forma de
  // saber la IP/cookies reales de quien compró.
  //
  // Va en su PROPIO efecto, separado del setup de arriba, a propósito: aquel
  // corta con `if (draft.idempotencyKey) return` porque no hay que repetir el
  // InitiateCheckout, pero eso hacía que volver a entrar a pagar (cambiar de
  // método, retomar el pedido al día siguiente) NO reintentara la captura.
  // Ésta es un upsert idempotente contra la misma clave, así que repetirla es
  // gratis y suma otra chance de que entre.
  //
  // El ref frena solo el doble-mount de React StrictMode en desarrollo (misma
  // instancia); un re-mount real trae un ref nuevo y sí vuelve a capturar.
  const attributionTried = useRef(false)
  useEffect(() => {
    if (attributionTried.current) return
    attributionTried.current = true
    // El mail (opcional, paso askEmail) viaja por acá y NO por el Apps
    // Script: ahí el campo `email` es un honeypot anti-spam que rechazaría
    // la reserva entera.
    void captureAttribution(idempotencyKey, draft.email)
  }, [idempotencyKey, draft.email])

  // Si el cliente toca "Pagar con Mercado Pago" y después usa el botón
  // ATRÁS del navegador (en vez del link "Volver a la tienda" de MP), Chrome
  // puede restaurar esta página desde una foto congelada (bfcache) tal como
  // quedó justo antes de irse — con el botón trabado en "Conectando…" para
  // siempre, sin ningún error visible. Al detectar ese caso, liberamos el
  // botón para que pueda reintentar sin recargar la página a mano.
  useEffect(() => {
    const handlePageShow = (e: PageTransitionEvent) => {
      if (e.persisted) setMpLoading(false)
    }
    window.addEventListener("pageshow", handlePageShow)
    return () => window.removeEventListener("pageshow", handlePageShow)
  }, [])

  const active = method !== "mercadopago" ? ALIAS_METHODS[method] : null
  const Icon = METHODS.find((m) => m.id === method)!.icon

  const ars = draft.pack ? prices[draft.pack].ars : draft.monto || 0
  const usd = draft.pack ? prices[draft.pack].usd : 0
  // El precio de lista es el que se paga con Mercado Pago. Transferencia y
  // Binance tienen un descuento (nunca mostramos esto como "recargo de MP").
  const mpTotalArs = mpTotal(ars)
  const descuento = mpTotalArs - ars
  const displayAmount =
    method === "binance"
      ? `USD $${usd.toLocaleString("es-AR")}`
      : method === "mercadopago"
      ? formatARS(mpTotalArs)
      : formatARS(ars)

  const copyText = async (text: string, onDone: (v: boolean) => void) => {
    try {
      await navigator.clipboard.writeText(text)
      onDone(true)
      setTimeout(() => onDone(false), 2000)
    } catch {
      const el = document.createElement("textarea")
      el.value = text
      document.body.appendChild(el)
      el.select()
      try {
        document.execCommand("copy")
        onDone(true)
        setTimeout(() => onDone(false), 2000)
      } catch {
        /* noop */
      }
      document.body.removeChild(el)
    }
  }

  const copyValue = async () => {
    if (!active) return
    setPaidWithMethod(method as "transferencia" | "binance")
    await copyText(active.value, setCopied)
  }

  // El monto va solo con números (sin "$" ni puntos): es lo que aceptan las
  // apps de banco al pegarlo en el campo del importe.
  const copyAmount = () => copyText(String(ars), setAmountCopied)

  const switchMethod = (next: Method) => {
    if (next === method) return
    setMethod(next)
    setCopied(false)
    setMpError(null)
  }

  // Reintenta 3 veces (sin bloquear al cliente, que ya siguió con onPaid())
  // porque si esto termina fallando del todo, un pago de Binance sin
  // etiquetar se factura por default como si fuera transferencia — algo que
  // el negocio pidió explícitamente que nunca pase.
  const tagPaymentMethodWithRetry = async (key: string, metodo: "transferencia" | "binance") => {
    for (let attempt = 0; attempt < 3; attempt++) {
      if (attempt > 0) await new Promise((r) => setTimeout(r, 500 * attempt))
      try {
        const res = await fetch("/api/tag-payment-method", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idempotencyKey: key, metodo }),
        })
        if (res.ok) return
      } catch {
        // reintenta
      }
    }
  }

  // Transferencia y Binance comparten el mismo flujo de "subir comprobante"
  // hacia el Apps Script, que no guarda en ningún lado cuál de los dos fue.
  // Se etiqueta acá aparte (del lado nuestro) para que cuando el admin
  // apriete "Generar factura" a mano, el sistema sepa saltear los pagos de
  // Binance. Es "best effort": si las 3 reintentos fallan, queda etiquetada
  // como transferencia por default (ver getPaymentMethod en
  // netlify/functions/lib/facturacion.ts) — factura de más antes que perder
  // silenciosamente una factura real.
  const handlePaidClick = () => {
    const metodoReal = paidWithMethod ?? method
    if (metodoReal === "transferencia" || metodoReal === "binance") {
      tagPaymentMethodWithRetry(idempotencyKey, metodoReal).catch(() => {})
    }
    onPaid()
  }

  const payWithMercadoPago = async () => {
    setMpError(null)
    setMpLoading(true)

    // La reserva NO se crea acá — recién se crea (y recién ahí se avisa a
    // Discord) cuando Mercado Pago confirma el pago, igual que transferencia
    // no reserva nada hasta que se sube el comprobante. Solo guardamos el
    // draft localmente para poder recuperar el estado del chat al volver del
    // checkout de Mercado Pago.
    // Armado de PC: fecha límite de entrega contada desde ahora (ver
    // prepararArmado). Para los demás packs no cambia nada.
    const listo = prepararArmado(draft)
    const draftWithKey = { ...listo, idempotencyKey }
    saveDraft(draftWithKey, "payment")
    markMpStarted(idempotencyKey)

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 15000)
    try {
      const res = await fetch("/api/mp-create-preference", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pack: listo.pack,
          nombre: listo.nombre,
          whatsapp: listo.whatsapp,
          discord: listo.discord,
          turno: listo.turno,
          idempotencyKey,
        }),
        signal: controller.signal,
      })
      const data = await res.json()
      if (!data?.ok || !data.init_point) throw new Error("no_init_point")
      window.location.href = data.init_point
    } catch (err) {
      setMpLoading(false)
      const timedOut = err instanceof Error && err.name === "AbortError"
      setMpError(
        timedOut
          ? "Mercado Pago tardó demasiado en responder. Intentá de nuevo."
          : "No se pudo conectar con Mercado Pago. Intentá de nuevo.",
      )
    } finally {
      clearTimeout(timer)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="mt-2 rounded-2xl border border-brand-900/60 bg-gradient-to-br from-brand-950/60 to-black/40 p-4"
    >
      <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-brand-300 mb-3">
        <Icon className="w-3.5 h-3.5" /> Forma de pago
      </div>

      <div className="flex gap-1 p-1 rounded-xl bg-black/40 border border-brand-900/60 mb-4">
        {METHODS.map((m) => {
          const MIcon = m.icon
          const isActive = m.id === method
          return (
            <button
              key={m.id}
              onClick={() => switchMethod(m.id)}
              className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-3 rounded-lg text-sm font-semibold transition ${
                isActive
                  ? "bg-gradient-to-br from-brand-600 to-brand-800 text-white shadow-glow-red"
                  : "text-white/60 hover:text-white hover:bg-white/5"
              }`}
            >
              <MIcon className="w-4 h-4" />
              {m.label}
            </button>
          )
        })}
      </div>

      <div className="text-center mb-4">
        <div className="text-xs text-white/50">
          {method === "binance"
            ? "Monto a enviar (USDT)"
            : method === "mercadopago"
            ? "Total a pagar"
            : "Monto a transferir"}
        </div>
        <div className="font-display font-black text-3xl text-gradient-red">
          {displayAmount}
        </div>
        {method === "transferencia" && (
          <>
            <div className="text-[11px] text-green-400 mt-1 font-semibold">
              Ahorrás {formatARS(descuento)} pagando por transferencia
            </div>
            <button
              onClick={copyAmount}
              className="mt-2 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-brand-300 font-mono uppercase transition"
            >
              {amountCopied ? (
                <>
                  <Check className="w-3.5 h-3.5" /> Monto copiado
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" /> Copiar monto
                </>
              )}
            </button>
          </>
        )}
        {method === "binance" && (
          <div className="text-[11px] text-green-400 mt-1 font-semibold">
            Precio con descuento por pagar en USDT
          </div>
        )}
      </div>

      {method === "mercadopago" ? (
        <>
          {mpError && (
            <p className="mb-3 text-xs text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
              {mpError}
            </p>
          )}
          <p className="text-xs text-white/50 leading-relaxed">
            Te vamos a redirigir a Mercado Pago para pagar con tarjeta o dinero en cuenta.
            La reserva se confirma automáticamente apenas se acredita el pago.
          </p>
        </>
      ) : (
        <>
          <button
            onClick={copyValue}
            className="w-full group flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-black/40 border border-brand-700/50 hover:border-brand-500 transition"
          >
            <div className="text-left min-w-0">
              <div className="text-[10px] text-white/40 font-mono uppercase">
                {active!.fieldLabel}
              </div>
              <div className="font-mono text-white text-base truncate">
                {active!.value}
              </div>
              {active!.titular && (
                <div className="text-[11px] text-white/50 truncate">
                  Titular: {active!.titular}
                </div>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-xs text-brand-300 group-hover:text-brand-200 font-mono uppercase shrink-0">
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5" /> Copiado
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" /> Copiar
                </>
              )}
            </div>
          </button>

          {method === "transferencia" ? (
            // Pasos numerados: el cliente se va a la app del banco y muchas
            // veces no volvía a tocar "Ya pagué" (nadie le decía que tenía que
            // volver). Medido 15-28/9: 29 de 189 checkouts nunca lo tocaron.
            <ol className="mt-3 space-y-1.5 text-xs text-white/70 leading-relaxed list-none">
              <li><b className="text-white">1.</b> Copiá el alias y el monto.</li>
              <li><b className="text-white">2.</b> Transferí desde la app de Mercado Pago o de tu banco.</li>
              <li><b className="text-white">3.</b> Sacá captura del comprobante.</li>
              <li>
                <b className="text-white">4.</b> Volvé acá y tocá{" "}
                <b className="text-green-400">Ya pagué</b> para subirlo. Si se te cierra la página,{" "}
                {/* Adentro de Instagram no se le promete que el pedido queda
                    guardado: si después abre kunzera.com en Chrome o Safari,
                    ahí no está (31/12/2026). */}
                {enInstagram()
                  ? "entrá a kunzera.com, cargá tus datos de nuevo y subí el mismo comprobante."
                  : "entrá de nuevo a kunzera.com: tu pedido queda guardado."}
              </li>
            </ol>
          ) : (
            <p className="mt-3 text-xs text-white/50 leading-relaxed">{active!.helper}</p>
          )}
        </>
      )}

      <div className="mt-4 flex gap-2">
        <button
          onClick={onBack}
          className="px-3 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 text-sm flex items-center gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Volver
        </button>
        {method === "mercadopago" ? (
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={payWithMercadoPago}
            disabled={mpLoading}
            className="flex-1 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-500 to-blue-700 hover:from-blue-400 hover:to-blue-600 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-lg shadow-blue-900/40"
          >
            {mpLoading ? "Conectando…" : "Pagar con Mercado Pago"}
          </motion.button>
        ) : (
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handlePaidClick}
            className="flex-1 px-4 py-2.5 rounded-xl bg-gradient-to-r from-green-500 to-green-700 hover:from-green-400 hover:to-green-600 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-lg shadow-green-900/40"
          >
            Ya pagué, subir comprobante
          </motion.button>
        )}
      </div>
    </motion.div>
  )
}
