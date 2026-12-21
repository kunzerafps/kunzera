import Navbar from './components/Navbar'
import Hero from './components/Hero'
import TrustStrip from './components/TrustStrip'
import GamesStrip from './components/GamesStrip'
import QuienSoy from './components/QuienSoy'
import ResenaInicio from './components/ResenaInicio'
import Regalo from './components/Regalo'
import ArmaTuPC from './components/ArmaTuPC'
import Programa from './components/Programa'
import ResenasPagina from './components/ResenasPagina'
import Results from './components/Results'
import HowItWorks from './components/HowItWorks'
import InstagramComments from './components/InstagramComments'
import Pricing from './components/Pricing'
import FAQ from './components/FAQ'
import CTA from './components/CTA'
import Footer from './components/Footer'
import ChatBot from './components/ChatBot'
import WhatsAppFloat from './components/WhatsAppFloat'
import StickyPlansBar from './components/StickyPlansBar'
import AdminGate from './components/admin/AdminGate'
import { useServerPageView } from './hooks/useServerPageView'
import { useEffect, type ReactNode } from 'react'
import { handleDeepLink } from './lib/deeplink'
import { useContarVistasAlVolver, useLinksInternos, usePagina, type Pagina } from './lib/router'

// Qué muestra cada página. Desde el 18/12/2026 cada título del menú es una
// página aparte (antes era una sola página larga, con los planes 2º para el
// que llega de un anuncio). Inicio: portada, planes, quién soy y cierre.
// Todas terminan con el cierre (CTA): ninguna página queda sin un botón para
// comprar al final.
const CONTENIDO: Record<Pagina, ReactNode> = {
  "/": (
    <>
      <Hero />
      <TrustStrip />
      {/* 20/12/2026: los planes también en el Inicio, entre la portada y "Quién
          soy". La página /planes y su título del menú siguen. */}
      <Pricing />
      <GamesStrip />
      {/* 20/12/2026: "Quién soy" corto, en el Inicio (antes era una franja de
          equipos; ahora los equipos van adentro), y el regalo de las fiestas
          (se apaga solo después de Reyes). */}
      <QuienSoy />
      {/* 19/12/2026: una reseña real, para el que llega con dudas. */}
      <ResenaInicio />
      <Regalo />
      <CTA />
    </>
  ),
  "/planes": (
    <>
      <Pricing />
      {/* Sin preguntas acá: Eze quiere un solo apartado de FAQ, su página (19/12/2026). */}
      <CTA verPlanes={false} />
    </>
  ),
  // Menú B (18/12/2026): el Armado de PC tiene su página y ya no está en Planes.
  "/arma-tu-pc": (
    <>
      <ArmaTuPC />
      <ResenasPagina pagina="armado" />
      <CTA armado />
    </>
  ),
  // "Analizá tu PC" es el Analizador gratis (lo eligió Eze el 18/12/2026;
  // hasta el 20/12/2026 se llamó "Programa").
  "/analiza-tu-pc": (
    <>
      <Programa />
      <ResenasPagina pagina="analizador" />
      <CTA />
    </>
  ),
  "/como-trabajo": (
    <>
      <HowItWorks />
      <Results />
      <CTA />
    </>
  ),
  // Reseñas no trae espacio arriba (en la página larga iba pegada a la
  // sección anterior): sola, el menú fijo le taparía el título.
  "/resenas": (
    <>
      <div className="pt-24 md:pt-32">
        <InstagramComments />
      </div>
      <CTA />
    </>
  ),
  "/faq": (
    <>
      <FAQ />
      <CTA />
    </>
  ),
}

function App() {
  useServerPageView()
  // Atrás/adelante del navegador: el PageView de la página a la que vuelve.
  useContarVistasAlVolver()
  // Los <a href="/planes"> cambian de página sin recargar (ver router.ts).
  useLinksInternos()
  const pagina = usePagina()

  // Deep-links de los anuncios: /reservar abre el chat en el flujo de
  // reserva (/packs ya muestra Planes: index.html le pone /planes). Corre una vez
  // al montar; el listener del chat (ChatBot, hijo de App) ya esta armado
  // para cuando se dispara.
  useEffect(() => {
    handleDeepLink()
  }, [])

  return (
    <div className="relative min-h-screen bg-[#08090a] text-white overflow-hidden">
      {/* Background — fixed para que NO repinte en cada scroll */}
      <div className="fixed inset-0 grid-bg pointer-events-none z-0" />
      <div className="fixed w-[500px] h-[500px] top-[-200px] left-[-200px] rounded-full pointer-events-none z-0" style={{ background: "radial-gradient(circle, rgba(197,12,12,0.3) 0%, transparent 65%)" }} />
      <div className="fixed w-[500px] h-[500px] top-[30%] right-[-200px] rounded-full pointer-events-none z-0" style={{ background: "radial-gradient(circle, rgba(162,15,15,0.25) 0%, transparent 65%)" }} />

      <div className="relative z-10">
        <Navbar />
        {/* key: cada página se arma de cero, así sus animaciones vuelven a correr */}
        <main key={pagina}>{CONTENIDO[pagina]}</main>
        <Footer />
      </div>

      <ChatBot />
      <WhatsAppFloat />
      <StickyPlansBar />
      <AdminGate />
    </div>
  )
}

export default App
