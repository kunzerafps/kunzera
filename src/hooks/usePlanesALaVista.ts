import { useEffect, useState } from "react"
import type { Pagina } from "../lib/router"

// ¿La persona está mirando los planes en el Inicio? (20/12/2026) El menú pasa
// el subrayado de "Inicio" a "Planes" mientras tanto. Cuenta cuando los planes
// cruzan una línea un poco arriba de la mitad de la pantalla.
export function usePlanesALaVista(pagina: Pagina): boolean {
  const [aLaVista, setALaVista] = useState(false)
  useEffect(() => {
    setALaVista(false)
    const planes = pagina === "/" ? document.getElementById("pricing") : null
    if (!planes) return
    const obs = new IntersectionObserver(([entry]) => setALaVista(entry.isIntersecting), {
      rootMargin: "-45% 0px -55% 0px",
    })
    obs.observe(planes)
    return () => obs.disconnect()
  }, [pagina])
  return aLaVista
}
