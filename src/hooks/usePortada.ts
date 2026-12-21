import { useEffect, useState } from "react"
import { usePagina } from "../lib/router"

// ¿Se ve la portada del Inicio (#hero)? (19/12/2026) La usan la barra de
// abajo y, en el celular, los botones de WhatsApp y del chat: aparecen recién
// cuando la portada sale de vista, así no tapan los precios ni los botones de
// arriba. En las otras páginas no hay portada: da false.
export function usePortadaALaVista(): boolean {
  const pagina = usePagina()
  const [aLaVista, setALaVista] = useState(() => pagina === "/")
  useEffect(() => {
    const hero = document.getElementById("hero")
    if (!hero) {
      setALaVista(false)
      return
    }
    // Hasta que el observador avise, se toma como visible (la página nueva
    // arranca arriba): así nada aparece un instante encima de la portada.
    setALaVista(true)
    const obs = new IntersectionObserver(([entry]) => setALaVista(entry.isIntersecting))
    obs.observe(hero)
    return () => obs.disconnect()
  }, [pagina])
  return aLaVista
}

// Celular = menos de 768 px (el "md" de Tailwind).
const CELULAR = "(max-width: 767px)"

export function useEsCelular(): boolean {
  const [es, setEs] = useState(() => typeof window !== "undefined" && window.matchMedia(CELULAR).matches)
  useEffect(() => {
    const mq = window.matchMedia(CELULAR)
    const alCambiar = () => setEs(mq.matches)
    alCambiar()
    // Safari viejo (iOS 13) solo tiene addListener.
    if (mq.addEventListener) mq.addEventListener("change", alCambiar)
    else mq.addListener(alCambiar)
    return () => {
      if (mq.removeEventListener) mq.removeEventListener("change", alCambiar)
      else mq.removeListener(alCambiar)
    }
  }, [])
  return es
}
