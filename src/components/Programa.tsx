// Página "Programa" (menú B, 18/12/2026): Eze eligió que sea el KUNZERA
// Analizador gratis: la tarjeta que antes estaba en el Inicio (con su botón de
// descarga y el aviso a Meta). Desde el 19/12/2026 está solo acá. La descarga
// sigue en kunzera.com/analizador.
import { AnalizadorCard } from "./Analizador"

export default function Programa() {
  return (
    <section id="programa" className="relative pt-24 pb-10 md:pt-32 md:pb-16 section-padding">
      {/* 20/12/2026: en la compu un poco más ancha (Eze: "un poco más ancho").
          Era max-w-xl (576 px); ahora 768 px. El celular no cambia. */}
      <div className="max-w-xl lg:max-w-3xl mx-auto">
        <AnalizadorCard />
      </div>
    </section>
  )
}
