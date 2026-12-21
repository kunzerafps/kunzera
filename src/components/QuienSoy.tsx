import { motion } from "framer-motion"
import { ShieldCheck } from "lucide-react"
import { Fragment, useEffect, useRef, useState } from "react"

// "Quién soy" en el Inicio, corto (20/12/2026). Eze preguntó dónde ponerlo:
// va en el Inicio y no en una página aparte (sería el 8º título del menú B, y
// una página aparte la abre solo el que la busca). Textos y fotos de About.tsx,
// el "Quién soy" de la web online. Reemplaza la franja de equipos: los equipos
// quedaron acá adentro, para no repetirlos.

const FOTOS = [
  {
    src: "/kun-competencia.jpg",
    alt: 'Ezequiel "Kun" Palmero jugando en un evento, transmitido por DRAFT5',
    tag: "🎮 En competencia · DRAFT5",
  },
  {
    src: "/campeon.jpg",
    alt: "Equipo 9z, campeones de la Logitech G Challenge",
    tag: "🏆 Campeones · Logitech G Challenge",
  },
  {
    src: "/9zz.jpg",
    alt: 'Ezequiel "Kun" Palmero levantando el trofeo de campeón con 9z',
    tag: "🏆 Campeón con 9z · Counter-Strike",
  },
]

const EQUIPOS = ["9z", "River", "Coscu Army"]

const VERIFICAR = [
  { href: "https://liquipedia.net/counterstrike/KUN", texto: "Liquipedia" },
  { href: "https://www.hltv.org/player/12375/kun", texto: "HLTV" },
  { href: "https://www.instagram.com/ezekunnnn", texto: "Instagram" },
]

function Fotos() {
  const [i, setI] = useState(0)
  // Cada vez que la persona cambia de foto, el tiempo arranca de nuevo.
  const [toques, setToques] = useState(0)
  const inicioToque = useRef<number | null>(null)

  // Rota siempre, también si el navegador pide "menos movimiento": con las
  // animaciones de Windows apagadas (KUNZERA las apaga) lo pide, y la foto
  // quedaba quieta (le pasó a Eze, 20/12/2026). Un fundido no es movimiento.
  useEffect(() => {
    const id = setInterval(() => setI((v) => (v + 1) % FOTOS.length), 4000)
    return () => clearInterval(id)
  }, [toques])

  const ir = (n: number) => {
    setI((n + FOTOS.length) % FOTOS.length)
    setToques((v) => v + 1)
  }

  return (
    <div
      className="relative rounded-2xl overflow-hidden border border-white/10 bg-black aspect-[3/2] shadow-2xl shadow-black/50 select-none"
      onTouchStart={(e) => {
        inicioToque.current = e.touches[0].clientX
      }}
      onTouchEnd={(e) => {
        if (inicioToque.current === null) return
        const dx = e.changedTouches[0].clientX - inicioToque.current
        inicioToque.current = null
        if (Math.abs(dx) > 40) ir(dx < 0 ? i + 1 : i - 1)
      }}
    >
      {FOTOS.map((f, idx) => (
        <div
          key={f.src}
          className="absolute inset-0 transition-opacity duration-700"
          style={{ opacity: idx === i ? 1 : 0 }}
          aria-hidden={idx !== i}
        >
          <img
            src={f.src}
            alt={f.alt}
            loading="lazy"
            decoding="async"
            draggable={false}
            className="w-full h-full object-cover"
          />
          <div className="absolute left-3 bottom-3 bg-black/75 backdrop-blur border border-white/15 rounded-full px-3 py-1.5 text-[11px] md:text-xs font-mono text-white">
            {f.tag}
          </div>
        </div>
      ))}
      {/* Tocar la foto pasa a la siguiente (en el celular también se desliza). */}
      <button
        type="button"
        aria-label="Ver la foto siguiente"
        onClick={() => ir(i + 1)}
        className="absolute inset-0 cursor-pointer"
      />
      <div className="absolute bottom-2.5 right-2 flex">
        {FOTOS.map((f, idx) => (
          <button
            key={f.src}
            type="button"
            aria-label={`Ver la foto ${idx + 1} de ${FOTOS.length}`}
            aria-current={idx === i}
            onClick={() => ir(idx)}
            className="p-1.5"
          >
            <span
              className={`block w-2 h-2 rounded-full transition-colors ${idx === i ? "bg-brand-400" : "bg-white/40"}`}
            />
          </button>
        ))}
      </div>
    </div>
  )
}

export default function QuienSoy() {
  return (
    <section id="quien-soy" className="relative py-16 md:py-24 section-padding">
      {/* Celular: título, fotos y texto, uno abajo del otro. Compu: fotos a la
          izquierda y el texto a la derecha. */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-80px" }}
        transition={{ duration: 0.6 }}
        className="max-w-6xl mx-auto grid gap-6 lg:gap-x-14 lg:gap-y-5 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]"
      >
        <div className="text-center lg:text-left lg:col-start-2 lg:row-start-1 lg:self-end">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-brand-950/60 border border-brand-900 text-brand-300 text-xs font-mono uppercase tracking-widest mb-5">
            Quién soy
          </div>
          <h2 className="font-display font-black text-3xl md:text-5xl leading-tight">
            ¿A quién le vas a <span className="text-gradient-red">comprar</span>?
          </h2>
          {/* 20/12/2026: Eze pidió sacar "Nada de empresa grande ni call center.
              Te atiendo yo, directo." */}
        </div>

        <div className="lg:col-start-1 lg:row-start-1 lg:row-span-2 lg:self-center">
          <Fotos />
        </div>

        <div className="text-center lg:text-left lg:col-start-2 lg:row-start-2 lg:self-start">
          <p className="text-white/80 md:text-lg leading-relaxed">
            Soy <b className="text-white">Ezequiel “Kun” Palmero</b>. Jugué CS2 profesional y sé lo que es perder una
            ronda por un micro-corte: no es teoría, lo viví compitiendo.
          </p>
          <div className="mt-5 flex flex-col sm:flex-row items-center lg:items-center justify-center lg:justify-start gap-2 sm:gap-5">
            <span className="text-xs font-mono uppercase tracking-widest text-white/40">Jugué en</span>
            <div className="flex items-center gap-4 md:gap-5">
              {EQUIPOS.map((e, i) => (
                <Fragment key={e}>
                  {i > 0 && <span className="w-1.5 h-1.5 rounded-full bg-brand-500/70" />}
                  <span className="font-display font-black text-xl md:text-2xl tracking-tight text-white/90">{e}</span>
                </Fragment>
              ))}
            </div>
          </div>
          <p className="mt-5 text-sm text-white/50">
            Verificalo vos mismo:{" "}
            {VERIFICAR.map((l, i) => (
              <Fragment key={l.href}>
                {i > 0 && " · "}
                <a
                  href={l.href}
                  target="_blank"
                  rel="noreferrer"
                  className="text-brand-400 underline underline-offset-2 hover:text-brand-300"
                >
                  {l.texto}
                </a>
              </Fragment>
            ))}
          </p>
          {/* 19/12/2026 (auditoría final, punto 16): lo que más preguntan es
              "¿me van a romper la PC?". */}
          <p className="mt-5 inline-flex items-start gap-2.5 text-left rounded-xl border border-brand-900/70 bg-brand-950/40 px-4 py-3 text-sm md:text-base text-white/80">
            <ShieldCheck className="w-5 h-5 text-brand-400 flex-none mt-0.5" />
            <span>Ves todo lo que hago en tu pantalla y podés cortar la conexión cuando quieras.</span>
          </p>
        </div>
      </motion.div>
    </section>
  )
}
