import { useSiteConfig } from "../hooks/useWaMessages"
import { usePortadaALaVista } from "../hooks/usePortada"
import { openChat } from "../lib/chatBus"
import { usePagina } from "../lib/router"

// Barra fija, SOLO en celular, con el precio más bajo + botón de reservar. Aparece recién cuando el Hero salió de vista, así no pisa los
// botones ni el renglón de precio que ya están en la portada. En escritorio
// no se muestra (el menú tiene "Planes" siempre visible).
export default function StickyPlansBar() {
  const { prices } = useSiteConfig()
  const pagina = usePagina()
  // Solo Inicio tiene la portada; en las demás la barra está desde el principio.
  const show = !usePortadaALaVista()

  const desde = Math.min(prices.platino.ars, prices.diamante.ars)

  // En "Armá tu PC" no va: el "Desde" es de las optimizaciones y esa página
  // ya tiene su precio y su botón "Pedir armado".
  if (pagina === "/arma-tu-pc") return null

  return (
    <div
      className={`md:hidden fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-2 min-[380px]:gap-3 px-3 min-[380px]:px-4 py-2.5 bg-[#0a0a0b]/95 backdrop-blur border-t border-brand-900/70 transition-transform duration-300 ${
        show ? "translate-y-0" : "translate-y-full"
      }`}
    >
      {/* 19/12/2026: el precio es el de transferencia y ahora lo dice (con
          Mercado Pago es más). En 2 renglones, y "pago único" nunca se parte. */}
      <span className="text-sm text-white/80 leading-tight">
        Desde{" "}
        <b className="font-mono text-white">${desde.toLocaleString("es-AR")}</b>
        <span className="block text-xs text-white/60 mt-0.5">
          <span className="whitespace-nowrap">con transferencia</span> ·{" "}
          <span className="whitespace-nowrap">pago único</span>
        </span>
      </span>
      {/* Antes decía "Ver planes" y llevaba a #pricing, pero la barra aparece
          justo cuando la persona ya está en los planes. Ahora reserva: abre el
          chat y pregunta qué pack (igual que "Reservar turno" del Hero). */}
      <button
        onClick={() => openChat({ startReservation: true })}
        className="text-sm font-bold text-white bg-gradient-to-r from-brand-500 to-brand-800 px-3 min-[380px]:px-4 py-2 rounded-lg whitespace-nowrap"
      >
        Comprar ahora
      </button>
    </div>
  )
}
