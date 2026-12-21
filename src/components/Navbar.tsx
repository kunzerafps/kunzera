import { motion, AnimatePresence } from "framer-motion"
import { Menu, X, Zap } from "lucide-react"
import { useEffect, useState } from "react"
import { usePlanesALaVista } from "../hooks/usePlanesALaVista"
import { openChat } from "../lib/chatBus"
import { PAGINAS, usePagina } from "../lib/router"

// Menú: cada título es una página aparte (ver router.ts). Los <a href> los
// resuelve useLinksInternos (App.tsx), sin recargar la web.
export default function Navbar() {
  const pagina = usePagina()
  // El título marcado: el de la página, salvo en el Inicio mientras se ven los
  // planes, que se marca "Planes" (pedido de Eze, 20/12/2026).
  const marcada = usePlanesALaVista(pagina) ? "/planes" : pagina
  const [mobileOpen, setMobileOpen] = useState(false)

  // Si la página cambia por otro lado (atrás del navegador, un botón de la
  // página), el menú del celular se cierra.
  useEffect(() => {
    setMobileOpen(false)
  }, [pagina])

  return (
    <motion.header
      initial={{ y: -60, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      className="fixed top-0 left-0 right-0 z-50"
    >
      <div className="bg-[#08090a] border-b border-brand-900/40">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 px-4 sm:px-6 md:px-10 lg:px-16 py-4">
          <a href="/" className="flex items-center gap-2 group">
            <div className="relative">
              <div className="absolute inset-0 bg-brand-500 blur-md opacity-60 group-hover:opacity-100 transition" />
              <Zap className="relative w-7 h-7 text-brand-400" fill="currentColor" />
            </div>
            {/* Un talle menos en celulares angostos (menos de 390 px): si no,
                quedaba pegado a "Planes" (19/12/2026). */}
            <span className="font-display font-black text-base min-[390px]:text-lg sm:text-xl tracking-wider">
              KUNZERA
            </span>
          </a>

          {/* Con 7 títulos (menú B) la barra de escritorio no entra antes de
              1024px: abajo de eso va el menú hamburguesa. Entre 1024 y 1280 van
              más juntos para que el logo no quede pegado a "Inicio". */}
          <nav className="hidden lg:flex items-center gap-4 xl:gap-8">
            {PAGINAS.map((p) => {
              const isActive = marcada === p.ruta
              return (
                <a
                  key={p.ruta}
                  href={p.ruta}
                  className={`text-sm transition-colors relative group ${
                    isActive ? "text-brand-400" : "text-white/70 hover:text-brand-400"
                  }`}
                >
                  {p.titulo}
                  <span
                    className={`absolute -bottom-1 left-0 h-px bg-brand-500 transition-all duration-300 ${
                      isActive ? "w-full" : "w-0 group-hover:w-full"
                    }`}
                  />
                </a>
              )
            })}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* "Planes" visible en celular sin abrir el menú hamburguesa — es
                lo que más busca quien llega de un anuncio. En escritorio ya
                está en la nav de arriba. */}
            <a
              href="/planes"
              className={`lg:hidden inline-flex items-center whitespace-nowrap px-2.5 sm:px-3 py-2 text-xs font-semibold rounded-lg border text-brand-300 hover:text-brand-200 hover:border-brand-600 transition underline-offset-4 ${
                marcada === "/planes" ? "border-brand-600 underline decoration-brand-500" : "border-brand-900/60"
              }`}
            >
              Planes
            </a>
            <button
              onClick={() => openChat({ startReservation: true })}
              className="inline-flex items-center gap-2 whitespace-nowrap px-3 sm:px-5 py-2 sm:py-2.5 text-xs sm:text-sm font-semibold rounded-lg bg-gradient-to-r from-brand-600 to-brand-800 hover:from-brand-500 hover:to-brand-700 transition shadow-lg shadow-brand-900/50"
            >
              {/* En celulares de menos de 400px "Comprar ahora" no entra en un
                  renglón al lado del logo; la barra de abajo ya dice "Comprar ahora". */}
              <span className="min-[400px]:hidden">Comprar</span>
              <span className="hidden min-[400px]:inline">Comprar ahora</span>
            </button>
            <button
              onClick={() => setMobileOpen((v) => !v)}
              aria-label={mobileOpen ? "Cerrar menú" : "Abrir menú"}
              className="lg:hidden flex items-center justify-center w-9 h-9 rounded-lg border border-brand-900/60 text-white/80 hover:text-white hover:border-brand-600 transition"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileOpen && (
            <motion.nav
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="lg:hidden overflow-hidden border-t border-brand-900/40 bg-[#08090a]"
            >
              <div className="px-6 py-3 flex flex-col">
                {PAGINAS.map((p) => (
                  <a
                    key={p.ruta}
                    href={p.ruta}
                    onClick={() => setMobileOpen(false)}
                    className={`py-3 text-sm border-b border-white/5 last:border-b-0 ${
                      marcada === p.ruta ? "text-brand-400" : "text-white/70"
                    }`}
                  >
                    {p.titulo}
                  </a>
                ))}
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </div>
    </motion.header>
  )
}
