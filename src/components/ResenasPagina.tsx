import { COMMENTS, Card } from "./InstagramComments"

// Tarjetitas con comentarios reales entre la tarjeta de la página y el cierre,
// en "Armá tu PC" y "Analizá tu PC" (pedido de Eze, 20/12/2026). Salen de los
// de Reseñas, tal cual. Son de clientes que optimizaron su PC, y el renglón de
// abajo del título lo dice: no hablan del armado ni del programa.
export const RESENAS_POR_PAGINA = {
  // Solo los que hablan de la atención y el servicio (Eze, 20/12/2026).
  armado: [
    "_gastyb", "garciamirko_", "valenzappitelli",
    "nicotrezza", "agustiii_n", "pabloplaceres_",
    "patoserenelli", "carlosmiguel_9_12_2018", "emiazcu_",
  ],
  analizador: [
    "fede.breska", "magone_____", "facuu.alegre",
    "leandromagone", "marcolimardoo", "ivantell",
    // Del reel del Analizador:
    "santiago_esposito", "seppo.13", "fatimadaruich",
  ],
} as const

export default function ResenasPagina({ pagina }: { pagina: keyof typeof RESENAS_POR_PAGINA }) {
  const lista = RESENAS_POR_PAGINA[pagina].flatMap((u) => COMMENTS.filter((c) => c.u === u))
  return (
    <section className={`relative pb-4 md:pb-0 section-padding ${pagina === "armado" ? "md:-mt-10" : "md:mt-4"}`}>
      <div className="max-w-7xl mx-auto">
        <h3 className="font-display font-black text-2xl md:text-4xl text-center mb-2 md:mb-3">
          Lo que dicen mis <span className="text-gradient-red">clientes</span>
        </h3>
        <p className="text-white/50 text-sm md:text-base text-center mb-6 md:mb-10">
          Comentarios de Instagram de gente que optimizó su PC conmigo
        </p>
        <div className="columns-1 md:columns-2 lg:columns-3 gap-4">
          {lista.map((item) => (
            <Card key={item.u} item={item} />
          ))}
        </div>
      </div>
    </section>
  )
}
