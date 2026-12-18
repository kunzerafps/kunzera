import TransferBadge from "./TransferBadge"
import { AnimatePresence, motion } from "framer-motion"
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Loader2,
  MessageSquare,
  Phone,
  Receipt,
  RefreshCw,
  Tag,
  Trash2,
  User,
  X,
} from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import type { Order } from "../../types/order"
import { PACKS } from "../../lib/packs"
import { formatARS, formatDateAR, formatSlotLabel } from "../../lib/formatters"
import { deleteOrder } from "../../lib/appsScript"
import { comprobanteUrl } from "../../lib/comprobante"
import { applyTemplate } from "../../lib/waMessages"
import { whatsappLinkNumber } from "../../lib/validators"
import { useSiteConfig } from "../../hooks/useWaMessages"
import { getAdminToken } from "../../lib/storage"
import { FACTURACION_WEB_ACTIVA } from "../../lib/constants"

// Estado del aviso de Compra a Meta para esta reserva, calculado por
// AdminDashboard a partir del log de entregas (capi-delivery-log):
// "enviado" = Meta lo recibió · "fallo" = se intentó y falló ·
// "pendiente" = no hay registro de entrega (nunca se intentó, o el registro
// no se pudo escribir). undefined = todavía no se consultó el log.
export type MetaDeliveryStatus = "enviado" | "fallo" | "pendiente"

type Props = {
  order: Order | null
  onClose: () => void
  onStatusChanged?: () => void
  onDeleted?: () => void
  metaStatus?: MetaDeliveryStatus
}

function isBrokenWhatsapp(value: unknown): boolean {
  const s = String(value ?? "").trim()
  if (!s) return true
  if (s.startsWith("#")) return true // #ERROR!, #REF!, etc.
  return s.replace(/\D/g, "").length < 8
}

function buildWhatsAppLink(order: Order, template: string): string | null {
  if (isBrokenWhatsapp(order.whatsapp)) return null
  // Antes le anteponía 549 a todo, y a un cliente de otro país le armaba un
  // link a un número que no existe.
  const waFull = whatsappLinkNumber(String(order.whatsapp ?? ""))
  const mensaje = applyTemplate(template, {
    nombre: String(order.nombre ?? "").split(" ")[0] || "",
    pack: PACKS[order.plan]?.name ?? "Platino",
    turno: order.turno ? formatSlotLabel(order.turno) : "",
  })
  return `https://wa.me/${waFull}?text=${encodeURIComponent(mensaje)}`
}

export default function OrderDetailModal({ order, onClose, onStatusChanged, onDeleted, metaStatus }: Props) {
  const { clientTemplate } = useSiteConfig()
  if (typeof document === "undefined") return null
  return createPortal(
    <AnimatePresence>
      {order && (
        <>
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[75] bg-black/85"
            onClick={onClose}
          />
          <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 pointer-events-none">
            <motion.div
              key="modal"
              initial={{ opacity: 0, scale: 0.94, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 20 }}
              transition={{ type: "spring", damping: 26, stiffness: 260 }}
              className="pointer-events-auto w-full max-w-lg rounded-2xl overflow-hidden border border-brand-900/60 bg-[#0c0204]/95 shadow-2xl shadow-brand-950/70"
              onClick={(e) => e.stopPropagation()}
            >
              <Header order={order} onClose={onClose} />
              <div className="p-5 md:p-6 space-y-4">
                <Section icon={<User className="w-4 h-4" />} label="Cliente">
                  <div className="font-display text-white text-lg">{order.nombre || "—"}</div>
                  <TransferBadge orderKey={order.idempotencykey} />
                </Section>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Section icon={<Phone className="w-4 h-4" />} label="WhatsApp" compact>
                    {(() => {
                      const waLink = buildWhatsAppLink(order, clientTemplate)
                      if (!waLink) {
                        return (
                          <span
                            className="font-mono text-red-400/80 text-sm"
                            title="Número inválido o no guardado correctamente"
                          >
                            Número no disponible
                          </span>
                        )
                      }
                      return (
                        <a
                          href={waLink}
                          target="_blank"
                          rel="noreferrer"
                          className="font-mono text-green-300 hover:text-green-200 text-sm inline-flex items-center gap-1"
                          title="Abrir chat con mensaje pre-cargado"
                        >
                          {order.whatsapp}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )
                    })()}
                  </Section>
                  <Section icon={<MessageSquare className="w-4 h-4" />} label="Discord" compact>
                    <span className="font-mono text-white/90 text-sm">{order.discord || "—"}</span>
                  </Section>
                </div>

                <Section icon={<Calendar className="w-4 h-4" />} label="Turno reservado">
                  <div className="flex items-baseline gap-2">
                    <div className="font-display font-bold text-brand-300 text-xl">
                      {order.turno ? formatSlotLabel(order.turno) : "—"}
                    </div>
                    <span className="text-xs text-white/40 font-mono">
                      {order.turno ? formatDateAR(order.turno) : ""}
                    </span>
                  </div>
                </Section>

                <Section icon={<CreditCard className="w-4 h-4" />} label="Pago">
                  <div className="flex items-center gap-2">
                    <span className="font-display font-black text-2xl text-gradient-red">
                      {formatARS(Number(order.monto) || 0)}
                    </span>
                  </div>
                  <div className="mt-2">
                    <ComprobanteRow key={order.idempotencykey || order.timestamp} order={order} />
                  </div>
                </Section>

                <OrigenSection key={order.idempotencykey || order.timestamp} order={order} />

                <StatusActions
                  key={order.idempotencykey || order.timestamp}
                  order={order}
                  metaStatus={metaStatus}
                  onStatusChanged={onStatusChanged}
                  onDeleted={onDeleted}
                  onClose={onClose}
                />

                <div className="pt-3 border-t border-white/5 flex justify-between text-[11px] font-mono text-white/40">
                  <span>Registrado: {formatDateAR(order.timestamp)}</span>
                  {order.idempotencykey && (
                    <span className="truncate max-w-[150px]" title={String(order.idempotencykey)}>
                      ID: {String(order.idempotencykey).slice(0, 8)}…
                    </span>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>,
    document.body,
  )
}

function Header({ order, onClose }: { order: Order; onClose: () => void }) {
  const plan = order.plan as keyof typeof PACKS
  const packInfo = PACKS[plan]
  return (
    <div className="relative p-5 md:p-6 pb-4 bg-gradient-to-br from-brand-700 via-brand-800 to-brand-950 overflow-hidden">
      <div
        className="absolute inset-0 opacity-30"
        style={{
          backgroundImage:
            "linear-gradient(rgba(239,19,19,0.15) 1px, transparent 1px), linear-gradient(90deg, rgba(239,19,19,0.15) 1px, transparent 1px)",
          backgroundSize: "20px 20px",
        }}
      />
      <div className="absolute -top-10 -right-10 w-40 h-40 rounded-full pointer-events-none" style={{ background: "radial-gradient(circle, rgba(255,42,42,0.25) 0%, transparent 65%)" }} />
      <div className="relative flex items-start gap-3">
        <div className="text-4xl leading-none">{packInfo?.emoji || "🎟️"}</div>
        <div className="flex-1">
          <div className="text-[10px] font-mono uppercase tracking-widest text-white/60">
            Reserva · {packInfo?.name || order.plan}
          </div>
          <div className="font-display font-black text-white text-lg leading-tight mt-0.5">
            {packInfo?.tagline || ""}
          </div>
        </div>
        <button
          onClick={onClose}
          className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
          aria-label="Cerrar"
        >
          <X className="w-4 h-4 text-white" />
        </button>
      </div>
    </div>
  )
}

function Section({
  icon,
  label,
  children,
  compact,
}: {
  icon: React.ReactNode
  label: string
  children: React.ReactNode
  compact?: boolean
}) {
  return (
    <div className={compact ? "" : ""}>
      <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest text-white/40 mb-1.5">
        {icon} {label}
      </div>
      <div>{children}</div>
    </div>
  )
}

function StatusPill({ estado }: { estado?: string }) {
  const s = String(estado || "").toLowerCase()
  if (s === "pendiente") {
    return (
      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono uppercase bg-amber-500/20 text-amber-300 border border-amber-500/30">
        pendiente
      </span>
    )
  }
  if (s === "confirmado" || s === "completado") {
    return (
      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono uppercase bg-green-500/20 text-green-300 border border-green-500/30">
        {s}
      </span>
    )
  }
  return null
}

function ComprobanteRow({ order }: { order: Order }) {
  const [broken, setBroken] = useState(false)
  const [zoom, setZoom] = useState(false)
  const key = order.idempotencykey

  if (key && !broken) {
    const src = comprobanteUrl(String(key))
    return (
      <>
        <button
          type="button"
          onClick={() => setZoom(true)}
          className="block w-full rounded-xl overflow-hidden border border-white/10 hover:border-brand-500/50 transition bg-black/30"
        >
          <img
            src={src}
            alt="comprobante"
            onError={() => setBroken(true)}
            className="max-h-56 w-full object-contain"
          />
        </button>
        <p className="mt-1.5 text-[10px] text-white/40 leading-relaxed">
          Tocá la imagen para ampliar. Corroborá fecha, hora y monto en tu Mercado Pago antes de
          confirmar el turno.
        </p>
        {zoom &&
          createPortal(
            <div
              className="fixed inset-0 z-[95] bg-black/95 flex items-center justify-center p-4"
              onClick={() => setZoom(false)}
            >
              <img
                src={src}
                alt="comprobante ampliado"
                className="max-w-full max-h-full object-contain"
              />
              <button
                onClick={() => setZoom(false)}
                className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5 text-white" />
              </button>
            </div>,
            document.body,
          )}
      </>
    )
  }

  const comprobante = order.comprobante
  if (!comprobante) {
    return <span className="text-xs text-white/40">Sin comprobante</span>
  }
  if (comprobante.startsWith("http")) {
    return (
      <a
        href={comprobante}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1.5 text-xs text-brand-300 hover:text-brand-200"
      >
        Ver comprobante <ExternalLink className="w-3 h-3" />
      </a>
    )
  }
  return <span className="text-xs text-white/70">{comprobante}</span>
}

type UtmInfo = {
  utmSource?: string
  utmMedium?: string
  utmCampaign?: string
  utmContent?: string
  utmTerm?: string
}

// Muestra de qué campaña vino esta reserva, si el link que usó traía
// utm_source (ver src/lib/utm.ts + capture-attribution.mts). No todo pedido
// va a tener esto: solo aplica a quien entró desde un link con esos
// parámetros — un pedido de alguien que entró directo o de organic queda
// simplemente sin campaña, no es un error.
function OrigenSection({ order }: { order: Order }) {
  const [utm, setUtm] = useState<UtmInfo | null>(null)
  const [loading, setLoading] = useState(false)
  const key = order.idempotencykey
  // Mismo motivo que setupDone en PaymentStep.tsx: sin este ref, el doble
  // mount de React StrictMode en desarrollo dispara este fetch dos veces por
  // apertura del modal. Acá no corrompe nada (es de solo lectura), pero
  // gasta el doble del rate limit sin necesidad — el ref sobrevive el
  // mount→cleanup→mount porque es la misma instancia de componente.
  const fetchedRef = useRef(false)

  useEffect(() => {
    if (!key || fetchedRef.current) return
    fetchedRef.current = true
    setLoading(true)
    fetch("/api/get-attribution", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: getAdminToken(), idempotencyKey: key }),
    })
      .then((res) => res.json())
      .then((data) => setUtm(data?.ok ? data : {}))
      .catch(() => setUtm({}))
      .finally(() => setLoading(false))
  }, [key])

  if (!key) return null

  const parts = utm ? [utm.utmSource, utm.utmMedium, utm.utmCampaign].filter(Boolean) : []

  return (
    <Section icon={<Tag className="w-4 h-4" />} label="Origen">
      {loading ? (
        <span className="text-xs text-white/40">Consultando…</span>
      ) : parts.length > 0 ? (
        <div className="flex flex-col gap-0.5">
          <span className="text-sm text-white/90">{parts.join(" · ")}</span>
          {utm?.utmTerm && (
            <span className="text-xs text-white/60">Conjunto: {utm.utmTerm}</span>
          )}
          {utm?.utmContent && (
            <span className="text-xs text-white/60">Anuncio: {utm.utmContent}</span>
          )}
        </div>
      ) : (
        <span className="text-xs text-white/40">Directo / sin campaña</span>
      )}
    </Section>
  )
}

function StatusActions({
  order,
  metaStatus,
  onStatusChanged,
  onDeleted,
  onClose,
}: {
  order: Order
  metaStatus?: MetaDeliveryStatus
  onStatusChanged?: () => void
  onDeleted?: () => void
  onClose: () => void
}) {
  const [loading, setLoading] = useState<
    "confirmar" | "atender" | "eliminar" | "factura" | "reintentarMeta" | null
  >(null)
  // Estado del aviso a Meta, con override local optimista tras "Reintentar"
  // (el prop viene del dashboard y no se refresca hasta que se recargue).
  const [metaLocal, setMetaLocal] = useState<MetaDeliveryStatus | undefined>(undefined)
  const metaState = metaLocal ?? metaStatus
  // Traba sincrónica aparte de `loading`: setState es asíncrono/batcheado,
  // así que un doble click rápido (o dos clicks separados antes del primer
  // re-render) puede disparar generarFactura() dos veces con `loading`
  // todavía en null las dos veces — el backend es idempotente (ver
  // comentario en generarFactura), pero cada intento igual dispara su
  // propia llamada real a AFIP antes de que el idempotency-check del
  // backend pueda frenar la segunda. Un ref se lee/escribe al toque, sin
  // esperar un re-render, y cierra esa ventana en el mismo tab/click doble
  // (no cubre dos tabs/dispositivos distintos — eso depende del backend).
  const facturandoRef = useRef(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [factura, setFactura] = useState<{ cae: string; numero: number; monto: number } | null>(null)
  const current = String(order.estado || "").toLowerCase()
  const isAtendido = current === "atendido"
  const hasKey = !!order.idempotencykey

  // Payload común para capi-confirmar-pago (aviso de Compra a Meta).
  const metaPayload = () => ({
    token: getAdminToken(),
    idempotencyKey: order.idempotencykey,
    nombre: order.nombre,
    whatsapp: order.whatsapp,
    plan: order.plan,
    monto: order.monto,
    reservaTimestamp: order.timestamp,
  })

  // Un solo botón para "confirmar pago" + "atender": para este negocio son
  // el mismo evento real — Eze solo marca atendido cuando ya cobró.
  //
  // AHORA es UNA sola llamada al servidor (markAtendido: true): el propio
  // endpoint marca "atendido" en la planilla Y avisa a Meta. Antes eran dos
  // llamadas separadas desde el navegador (updateOrderStatus + fetch), y si
  // se cortaba entre medio (pestaña cerrada, sesión de admin vencida) la
  // reserva quedaba atendida sin aviso a Meta y sin forma de reintentar
  // (el botón desaparecía). Ahora, si el aviso a Meta falla, la reserva
  // igual queda atendida y aparece el botón "Reintentar aviso a Meta"
  // (más abajo), además del reintento automático del barrido del panel.
  const marcarAtendido = async () => {
    if (!hasKey) {
      setError("Esta reserva no tiene ID interno — actualizá el estado manualmente en el Sheet")
      return
    }
    setLoading("atender")
    setError(null)
    const res = await fetch("/api/capi-confirmar-pago", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...metaPayload(), markAtendido: true }),
    }).catch((err) => {
      console.error("[marcarAtendido] no se pudo llamar al servidor:", err)
      return null
    })
    const data = res ? await res.json().catch(() => null) : null
    setLoading(null)

    // statusOk === false → lo importante (marcar atendido) falló: error duro.
    if (!res || data?.statusOk === false) {
      setError(
        res?.status === 401
          ? "Tu sesión de admin venció. Recargá la página, volvé a entrar y probá de nuevo."
          : "No se pudo marcar como atendido: " + (data?.statusError || "error de red") +
            ". Probá de nuevo.",
      )
      return
    }

    // La reserva quedó atendida. Avisar al dashboard para que recargue.
    onStatusChanged?.()

    // El aviso a Meta falló, pero la reserva SÍ quedó atendida: no es un
    // error duro. Se muestra suave y NO se cierra el modal, para que se vea
    // el botón "Reintentar aviso a Meta".
    if (data?.metaOk === false || !res.ok) {
      setMetaLocal("fallo")
      setError(
        "Quedó marcada como atendida. El aviso de esta venta a Meta no salió — se reintenta solo, o podés reintentarlo con el botón de acá abajo.",
      )
      return
    }

    setMetaLocal("enviado")
    onClose()
  }

  // Reintenta SOLO el aviso de Compra a Meta (no toca el estado de la
  // reserva). Aparece siempre que el aviso no figure "enviado", aunque la
  // reserva ya esté atendida — antes no había forma de reintentar en ese
  // caso. capi-confirmar-pago es idempotente: si Meta ya lo tenía, no
  // duplica.
  const reintentarMeta = async () => {
    if (!hasKey) return
    setLoading("reintentarMeta")
    setError(null)
    const res = await fetch("/api/capi-confirmar-pago", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...metaPayload(), markAtendido: false }),
    }).catch(() => null)
    const data = res ? await res.json().catch(() => null) : null
    setLoading(null)
    if (res && res.ok && data?.metaOk !== false) {
      setMetaLocal("enviado")
      setError(null)
    } else {
      setMetaLocal("fallo")
      setError(
        res?.status === 401
          ? "Tu sesión de admin venció. Recargá la página, volvé a entrar y reintentá."
          : "El reintento tampoco salió — probá de nuevo en un rato. Igual se reintenta solo.",
      )
    }
  }

  const doDelete = async () => {
    if (!hasKey) {
      setError("Esta reserva no tiene ID interno — eliminala manualmente en el Sheet")
      return
    }
    setLoading("eliminar")
    setError(null)
    const result = await deleteOrder(String(order.idempotencykey))
    setLoading(null)
    if (!result.ok) {
      setError(
        result.error === "unauthorized"
          ? "Token admin inválido"
          : result.error === "unknown_action"
          ? "El Apps Script no tiene el endpoint deleteOrder todavía"
          : "No se pudo eliminar: " + result.error,
      )
      return
    }
    onDeleted?.()
    setConfirmDelete(false)
    onClose()
  }

  // Único disparador de facturación en todo el sitio: nada se factura solo,
  // ni Mercado Pago ni transferencia — el admin decide reserva por reserva,
  // cuando la atiende. El backend (generar-factura.mts → invoiceOrderNow)
  // es idempotente: si esta reserva ya se facturó (por ejemplo, doble click,
  // o volver a abrir el detalle), devuelve el mismo CAE en vez de generar
  // una segunda factura.
  const generarFactura = async () => {
    if (!hasKey) {
      setError("Esta reserva no tiene ID interno — no se puede facturar")
      return
    }
    if (facturandoRef.current) return
    facturandoRef.current = true
    setLoading("factura")
    setError(null)
    let result:
      | { ok: true; cae: string; numero: number; already: boolean; monto: number }
      | { ok: false; error: string; ambiguous?: boolean; monto?: number }
    try {
      const res = await fetch("/api/generar-factura", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: getAdminToken(),
          idempotencyKey: String(order.idempotencykey),
          nombre: order.nombre,
          plan: order.plan,
          monto: order.monto,
          turno: order.turno,
        }),
      })
      result = await res.json()
    } catch {
      result = { ok: false, error: "network" }
    }
    facturandoRef.current = false
    setLoading(null)
    if (!result.ok) {
      // "ambiguous" = no sabemos con certeza si AFIP llegó a generar la
      // factura antes de que se cortara la conexión — puede que sí haya
      // pasado. Nunca se debe reintentar a ciegas en este caso: mejor
      // mostrar un aviso explícito que un mensaje técnico cualquiera.
      if (result.ambiguous) {
        // result.monto (si vino) es el monto que realmente se intentó
        // facturar — para Mercado Pago no es order.monto (precio base) sino
        // el total con la comisión de MP sumada, ver invoiceOrderNow.
        setError(
          "No se pudo confirmar si la factura se generó en AFIP (se cortó la conexión en el peor momento). " +
            "NO reintentes todavía: entrá a tu cuenta de AFIP y fijate si ya existe una factura de hoy por " +
            `$${result.monto ?? order.monto} para esta reserva. El botón se va a volver a habilitar solo en 2 minutos.`,
        )
        return
      }
      const messages: Record<string, string> = {
        unauthorized: "Token admin inválido",
        facturacion_desactivada: "La facturación desde la web está desactivada",
        missing_field: "Faltan datos de la reserva para facturar",
        binance_no_facturable: "Este pago fue por Binance — no se factura",
        not_configured: "La facturación electrónica todavía no está configurada",
        ya_se_esta_facturando: "Ya se está generando esta factura, esperá un momento y volvé a intentar",
        no_se_pudo_reservar: "No se pudo reservar la facturación (falla temporal) — probá de nuevo en un momento",
        no_se_pudo_verificar: "No se pudo verificar si esta reserva ya estaba facturada — probá de nuevo antes de reintentar",
        error_inesperado: "Error inesperado del servidor al facturar — revisá en tu cuenta de AFIP antes de reintentar",
        monto_invalido: `El monto de esta reserva no es válido ($${order.monto}) — revisalo antes de facturar`,
        ya_facturada_no_reintentar: "Esta reserva ya estaba facturada — no se generó una nueva. Si necesitás el CAE, revisalo en tu cuenta de AFIP.",
        auth_fallida: "No se pudo autenticar con AFIP — revisar el certificado/CUIT configurado",
        no_numero: "No se pudo consultar la numeración con AFIP — probá de nuevo en un momento",
        network: "No se pudo conectar con el servidor",
      }
      setError(messages[result.error] || "No se pudo facturar: " + result.error)
      return
    }
    setFactura({ cae: result.cae, numero: result.numero, monto: result.monto })
  }

  return (
    <div className="flex flex-col gap-2">
      {/* Generar factura: único disparador de facturación de todo el sitio,
          100% manual — no depende del estado de la reserva, el admin decide
          cuándo. Si ya se facturó antes, el backend devuelve el mismo CAE
          en vez de duplicar. */}
      {FACTURACION_WEB_ACTIVA &&
        hasKey &&
        (factura ? (
          <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-violet-500/10 border border-violet-500/30 text-violet-300 text-sm">
            <Receipt className="w-4 h-4 shrink-0" />
            <span>
              Facturada por {formatARS(factura.monto)} — CAE {factura.cae} (Nº {factura.numero})
            </span>
          </div>
        ) : (
          <motion.button
            whileHover={{ scale: !loading ? 1.01 : 1 }}
            whileTap={{ scale: !loading ? 0.99 : 1 }}
            onClick={generarFactura}
            disabled={!!loading}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-violet-500 to-violet-700 hover:from-violet-400 hover:to-violet-600 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold transition shadow-lg shadow-violet-900/40"
          >
            {loading === "factura" ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Facturando…
              </>
            ) : (
              <>
                <Receipt className="w-4 h-4" /> Generar factura
              </>
            )}
          </motion.button>
        ))}

      {/* Botón único: confirma el pago (avisa a Meta) y marca atendido en el
          mismo click — para este negocio son el mismo evento real. */}
      {!isAtendido && !confirmDelete && (
        <motion.button
          whileHover={{ scale: hasKey && !loading ? 1.01 : 1 }}
          whileTap={{ scale: hasKey && !loading ? 0.99 : 1 }}
          onClick={marcarAtendido}
          disabled={!!loading || !hasKey}
          className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-green-500 to-green-700 hover:from-green-400 hover:to-green-600 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold transition shadow-lg shadow-green-900/40"
        >
          {loading === "atender" ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" /> Actualizando…
            </>
          ) : (
            <>
              <Check className="w-4 h-4" /> Marcar como atendido
            </>
          )}
        </motion.button>
      )}

      {isAtendido && !confirmDelete && (
        <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-green-500/10 border border-green-500/30 text-green-300 text-sm">
          <CheckCircle2 className="w-4 h-4" />
          <span>Turno atendido</span>
        </div>
      )}

      {/* Estado del aviso de Compra a Meta + reintento. El botón de reintento
          aparece SIEMPRE que el aviso no figure "enviado", aunque la reserva
          ya esté atendida — antes en ese caso no había forma de reintentar. */}
      {!confirmDelete && metaState === "enviado" && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white/50 text-xs">
          <Check className="w-3.5 h-3.5 text-green-400" />
          <span>Aviso de venta a Meta: enviado</span>
        </div>
      )}
      {!confirmDelete && hasKey && (metaState === "fallo" || metaState === "pendiente") && (
        <div className="flex flex-col gap-2 px-3 py-3 rounded-xl bg-amber-500/10 border border-amber-500/30">
          <div className="flex items-center gap-2 text-amber-300 text-sm">
            <AlertTriangle className="w-4 h-4" />
            <span>
              {metaState === "fallo"
                ? "El aviso de esta venta a Meta falló"
                : "El aviso de esta venta a Meta no figura enviado"}
            </span>
          </div>
          <p className="text-[11px] text-amber-200/70 leading-relaxed">
            Se reintenta solo cuando abrís el panel. También podés reintentarlo ahora — no
            duplica: si Meta ya la tenía, no pasa nada.
          </p>
          <button
            onClick={reintentarMeta}
            disabled={!!loading}
            className="flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-100 text-xs font-semibold transition disabled:opacity-40"
          >
            {loading === "reintentarMeta" ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Reintentando…
              </>
            ) : (
              <>
                <RefreshCw className="w-3.5 h-3.5" /> Reintentar aviso a Meta
              </>
            )}
          </button>
        </div>
      )}

      {/* Confirmación de delete */}
      {confirmDelete ? (
        <div className="flex flex-col gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/30">
          <p className="text-xs text-red-200 leading-relaxed">
            ¿Eliminar este turno del Sheet? Esta acción no se puede deshacer.
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => setConfirmDelete(false)}
              disabled={!!loading}
              className="flex-1 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 text-xs disabled:opacity-40"
            >
              Cancelar
            </button>
            <button
              onClick={doDelete}
              disabled={!!loading}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold disabled:opacity-40"
            >
              {loading === "eliminar" ? (
                <>
                  <Loader2 className="w-3 h-3 animate-spin" /> Eliminando…
                </>
              ) : (
                <>
                  <Trash2 className="w-3 h-3" /> Sí, eliminar
                </>
              )}
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setConfirmDelete(true)}
          disabled={!!loading || !hasKey}
          className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-white/5 hover:bg-red-500/15 border border-white/10 hover:border-red-500/40 text-red-300 text-xs font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Trash2 className="w-3.5 h-3.5" /> Eliminar turno
        </button>
      )}

      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  )
}
