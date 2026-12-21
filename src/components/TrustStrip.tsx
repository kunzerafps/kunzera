// La franja muestra solo datos con fuente: sin calificación ni porcentaje de
// éxito.
export default function TrustStrip() {
  return (
    <div className="relative border-y border-brand-900/40 bg-black/40">
      <div className="max-w-7xl mx-auto section-padding py-5">
        <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-sm text-white/70">
          <span>
            <b className="font-display text-white">+7.000</b> PCs optimizadas
          </span>
          <span className="hidden sm:block w-px h-4 bg-white/15" />
          <span>
            <b className="font-display text-white">100%</b> remoto, sin moverte
          </span>
          <span className="hidden sm:block w-px h-4 bg-white/15" />
          <span>
            Optimizando PCs desde <b className="font-display text-white">2012</b>
          </span>
        </div>
      </div>
    </div>
  )
}
