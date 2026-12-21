import { ArrowRight } from "lucide-react"
import { DESTACADOS, Destacado } from "./InstagramComments"

// Una reseña real en el Inicio (punto 16 de la auditoría final, pedido de Eze
// 19/12/2026): el que llega de un anuncio con dudas ve una prueba sin tener
// que ir a Reseñas. Es una de las destacadas de Reseñas, con sus palabras tal
// cual (InstagramComments.tsx; el test controla que salga de ahí).
export const RESENA_DEL_INICIO = "llerissj"

export default function ResenaInicio() {
  const item = DESTACADOS.find((c) => c.u === RESENA_DEL_INICIO)
  if (!item) return null
  return (
    <section className="relative pb-16 md:pb-24 section-padding">
      <div className="max-w-xl mx-auto">
        <div className="text-xs font-mono uppercase tracking-widest text-brand-300 mb-4 text-center">
          Resultados que me contaron
        </div>
        <Destacado item={item} />
        <p className="mt-3 text-sm text-white/40 text-center">
          Son sus palabras, tal cual. Cada PC es distinta: el resultado depende de tu hardware.
        </p>
        <div className="mt-5 text-center">
          <a
            href="/resenas"
            className="inline-flex items-center gap-1.5 font-semibold text-brand-400 hover:text-brand-300 transition"
          >
            Ver más reseñas <ArrowRight className="w-4 h-4" />
          </a>
        </div>
      </div>
    </section>
  )
}
