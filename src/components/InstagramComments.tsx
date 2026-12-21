import type { ReactNode } from "react"
import { ArrowRight, Heart } from "lucide-react"
import { SiInstagram } from "react-icons/si"

// destacado: el antes y el después de FPS que contó el cliente en su
// comentario (y su PC, si la dijo). Sale de sus palabras, nada inventado: el
// test lo controla.
type Comment = {
  u: string
  t: string
  l: number
  c: string
  destacado?: { antes: string; despues: string; pc?: string }
}

export const COMMENTS: Comment[] = [
  { u: "joseebalegno", t: "2 sem", l: 1, c: "Súper recomendable un crack el Eze, gracias por tanto más personas como el 👏👏 Una locura lo que cambia la pc" },
  { u: "leandromagone", t: "3 sem", l: 2, c: "Súper recomendado, tengo un 240 y el juego no se sentía fluido, después de la opti vuela y se siente super smooth todo" },
  { u: "magone_____", t: "2 sem", l: 1, c: "Más que recomendable, me dejo la tostadora como una pc después de la opti 👏👏🔥" },
  { u: "thomileivaa", t: "2 sem", l: 1, c: "Nananana este chabon sabe lo que hace, súper recomendable 🙏🏻❤️" },
  { u: "agussdangelo__", t: "2 sem", l: 1, c: "La verdad vale la pena, muy recomendable. Una locura lo que vuela la PC y todo en menos de 20 minutos. Me saco el sombrero 👏👏" },
  { u: "lucass_sosa_", t: "2 sem", l: 0, c: "Muy recomendable! Ni un drama en minutos te deja la máquina flama, cualquier juego! Y en cuanto a funcionamiento ni hablar 👏" },
  { u: "facuu.alegre", t: "41 sem", l: 0, c: "Lo super recomiedo mal, tengo un 180hz y me tiraba 150 fps y ahora no me baja de los 200 y hasta 350, una locura 🔥🔥" },
  { u: "fede.breska", t: "41 sem", l: 0, c: "Sos un crak eze, de los 200fps ahora me corre a 350fps y yo creía que ya lo tenía optimizado, super recomendado 👏🏻🔥" },
  { u: "marcolimardoo", t: "41 sem", l: 0, c: "Un crackk, en 20 minutos me dejó la compu flama, más de 150 fps de diferencia" },
  { u: "javierimoldi", t: "41 sem", l: 1, c: "Excelente servicio, 150 fps max en una pc media-alta gama, super recomendado 👌🏻" },
  { u: "castrojonathan93", t: "41 sem", l: 2, c: "Un crack Eze, tanto en la optimización como en la atención... recomendadísimo! 👏👏" },
  { u: "ismaamendoza", t: "3 sem", l: 3, c: "Crack, recién me optimizó y no podía jugar, me cambió de 200 fps todo trabado a 400-500 estables, máquina eze", destacado: { antes: "200", despues: "400-500" } },
  { u: "22781damian", t: "3 sem", l: 2, c: "Hola Kun, soy Damian de Mendoza, te agradezco mucho el laburo, quedó joya y pude jugar al COD sin problema, la compu anda a 1000" },
  { u: "llerissj", t: "14 sem", l: 2, c: "Con la opti pasé de 60-120fps a 200-250, todo en menos de 20min, un capo", destacado: { antes: "60-120", despues: "200-250" } },
  { u: "mati.acsm", t: "5 sem", l: 0, c: "Con un Ryzen 7 7800X3D y una 3080 lo tenía en 250-350 fps, con la optimización del Kun lo dejamos en 600-700 fps, una locura 🔥", destacado: { antes: "250-350", despues: "600-700", pc: "Ryzen 7 7800X3D · 3080" } },
  { u: "thomas_casuccio", t: "14 sem", l: 2, c: "El Eze hace milagros con la pc, súper recomendado! 🔥" },
  { u: "santifrizzo_", t: "30 sem", l: 1, c: "Excelente trabajo, súper rápido y eficaz, de 300/450 fps a 700, un lujo! 🥳💪🏻💪🏻" },
  { u: "juanmandolini", t: "28 sem", l: 3, c: "Tengo un Ryzen 7 5700, GPU 5060 Ti, 32gb de ram, y ningún juego me pasaba los 150 fps estables. Lo contacté, en 30 minutos me optimizó todo, ahora LoL, Valo y CS me van a más de 400 fps, recomendadísimo", destacado: { antes: "150", despues: "+400", pc: "Ryzen 7 5700 · 5060 Ti · 32 GB" } },
  { u: "ivantell", t: "33 sem", l: 0, c: "Crackkk, a mi batatita la dejó hecha un Ferrari!" },
  { u: "ferng95", t: "31 sem", l: 0, c: "Un lujo!! Nunca me anduvo tan bien, 100% recomiendo" },
  // Sumados el 20/12/2026 desde los reels de @ezekunnnn, tal cual.
  { u: "_gastyb", t: "2 sem", l: 0, c: "Un genio el tipo atención 10/10 excelente servicio muy recomendado" },
  { u: "garciamirko_", t: "2 sem", l: 0, c: "El servicio y la atención es excelente, posta. Recomendado 100% 💪🏻 me deja la pc volando, y yo que juego cs noto una banda la mejora" },
  { u: "valenzappitelli", t: "1 sem", l: 0, c: "Excelente atención. Muy rápido y recomendable! Grande kun" },
  { u: "nicotrezza", t: "6 días", l: 0, c: "100% recomendable\nPase de 170 fps a 400 en promedio , la atención de Eze un lujo ,cada detalle y cada duda!\nRápido Y eficaz!!!" },
  { u: "agustiii_n", t: "1 sem", l: 0, c: "Me dejó la pc al 100 , muy recomendable , la atención es excelente , mejoró bastante 👏" },
  { u: "pabloplaceres_", t: "1 día", l: 1, c: "Recomendadisimo!!! Y Tipazo Eze!!" },
  { u: "patoserenelli", t: "2 sem", l: 0, c: "Un genio hermano, muy buena onda y la pc vuela! Super recomendado 🫶🏻" },
  { u: "carlosmiguel_9_12_2018", t: "4 sem", l: 2, c: "El servicio que tuve fue fantástico. Gracias" },
  { u: "emiazcu_", t: "1 sem", l: 0, c: "Súper recomendando 🙌 todo muy rápido excelente servicio" },
  { u: "santiago_esposito", t: "1 día", l: 0, c: "Hice la optimización y la pc vuela, en rob run nomas me aumento mas de 100 fps 🔥" },
  { u: "seppo.13", t: "3 días", l: 1, c: "Muy recomendado, es MUY notoria la mejora 🙌🙌" },
  { u: "fatimadaruich", t: "1 día", l: 1, c: "Recomiendo! Me dejo la pc como nueva" },
]

const IG = "https://www.instagram.com/ezekunnnn/"

// Orden de los destacados: de la PC que menos daba a la que más.
const ORDEN = ["llerissj", "juanmandolini", "ismaamendoza", "mati.acsm"]
export const DESTACADOS = ORDEN.map((u) => COMMENTS.find((c) => c.u === u)).filter(
  (c): c is Comment => Boolean(c?.destacado),
)
const RESTO = COMMENTS.filter((c) => !c.destacado)

// Pone en rojo los FPS que nombra el comentario. No cambia ninguna palabra.
function conFpsResaltados(texto: string): ReactNode[] {
  return texto.split(/(\d+(?:\s?[-/]\s?\d+)*\s?fps)/i).map((parte, i) =>
    i % 2 === 1 ? (
      <b key={i} className="font-semibold text-brand-300">
        {parte}
      </b>
    ) : (
      parte
    ),
  )
}

function Avatar({ u }: { u: string }) {
  return (
    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-brand-500 to-brand-800 flex items-center justify-center font-display font-bold text-xs text-white flex-none">
      {u.charAt(0).toUpperCase()}
    </div>
  )
}

function Autor({ item }: { item: Comment }) {
  return (
    <div className="flex items-center gap-2.5">
      <Avatar u={item.u} />
      <div className="font-semibold text-[13px] truncate">{item.u}</div>
      <div className="ml-auto flex items-center gap-1.5 font-mono text-[11px] text-white/40 flex-none">
        <Heart className="w-3 h-3 fill-brand-400 text-brand-400" />
        {item.l > 0 && <span>{item.l}</span>}
        <span>· {item.t}</span>
      </div>
    </div>
  )
}

// También la usa el Inicio (ResenaInicio.tsx).
export function Destacado({ item }: { item: Comment }) {
  const d = item.destacado!
  return (
    <div className="relative rounded-3xl p-5 sm:p-6 md:p-8 border border-brand-500/40 bg-gradient-to-b from-brand-950/80 to-black/60 flex flex-col">
      <div className="text-[11px] font-mono uppercase tracking-widest text-white/45 mb-2">
        FPS · antes → después
      </div>
      <div className="flex items-center gap-3 md:gap-4">
        <span className="font-display font-black text-[22px] sm:text-[26px] md:text-4xl leading-none whitespace-nowrap text-white/45">{d.antes}</span>
        <ArrowRight className="w-5 h-5 md:w-6 md:h-6 text-brand-500 flex-none" />
        <span className="font-display font-black text-[22px] sm:text-[26px] md:text-4xl leading-none whitespace-nowrap text-gradient-red">{d.despues}</span>
      </div>
      {d.pc && <div className="mt-3 font-mono text-xs text-white/50">{d.pc}</div>}
      <p className="mt-4 mb-5 flex-1 text-[15px] md:text-base text-white/80 leading-relaxed">“{item.c}”</p>
      <Autor item={item} />
    </div>
  )
}

// También la usan Armá tu PC y Analizá tu PC (ResenasPagina.tsx).
export function Card({ item }: { item: Comment }) {
  return (
    <div className="break-inside-avoid mb-4 glass-card rounded-2xl p-5">
      <p className="text-[15px] text-white/80 leading-relaxed mb-4 whitespace-pre-line">{conFpsResaltados(item.c)}</p>
      <Autor item={item} />
    </div>
  )
}

// 20/12/2026: Eze la sentía "muy vacía" (20 cajitas iguales de letra chica,
// angostas en el medio de la pantalla, y "20 comentarios" al lado de
// "+7.000 PCs" hacía parecer que eran pocos). Ahora: arriba 4 resultados
// destacados con los FPS que contaron los mismos clientes, después el resto
// de los comentarios con los FPS en rojo, y al final el Instagram.
export default function InstagramComments() {
  return (
    <section className="relative pb-16 md:pb-32">
      <div className="max-w-7xl mx-auto section-padding mb-10 md:mb-12">
        <div className="text-center max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-brand-950/60 border border-brand-900 text-brand-300 text-xs font-mono uppercase tracking-widest mb-5">
            Directo de Instagram
          </div>
          <h2 className="font-display font-black text-4xl md:text-5xl lg:text-6xl mb-4 leading-tight">
            Lo dicen en mis <span className="text-gradient-red">reels</span>
          </h2>
          <p className="text-white/60 text-lg">
            Comentarios reales que me dejaron en Instagram, tal cual los escribieron. Ya son{" "}
            <b className="text-white">+7.000 PCs optimizadas</b>.
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto section-padding">
        <div className="text-xs font-mono uppercase tracking-widest text-brand-300 mb-4 text-center md:text-left">
          Resultados que me contaron
        </div>
        <div className="grid md:grid-cols-2 gap-4 md:gap-5">
          {DESTACADOS.map((item) => (
            <Destacado key={item.u} item={item} />
          ))}
        </div>
        <p className="mt-4 text-sm text-white/40 text-center md:text-left">
          Son sus palabras, tal cual. Cada PC es distinta: el resultado depende de tu hardware.
        </p>

        <h3 className="font-display font-black text-2xl md:text-3xl text-center mt-16 md:mt-20 mb-6 md:mb-8">
          Más <span className="text-gradient-red">comentarios</span>
        </h3>
        <div className="columns-1 md:columns-2 lg:columns-3 gap-4">
          {RESTO.map((item) => (
            <Card key={item.u} item={item} />
          ))}
        </div>

        <div className="mt-10 glass-card rounded-2xl p-6 md:p-8 flex flex-col md:flex-row items-center justify-between gap-5 text-center md:text-left">
          <div className="flex flex-col md:flex-row items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-brand-500 to-brand-800 flex items-center justify-center flex-none">
              <SiInstagram className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="font-display font-bold text-xl">Mirá más en mis reels</div>
              <div className="text-white/55 text-sm">Estos comentarios salen de las publicaciones de @ezekunnnn.</div>
            </div>
          </div>
          <a href={IG} target="_blank" rel="noreferrer" className="btn-ghost shrink-0">
            <SiInstagram className="w-4 h-4" />
            Ir a mi Instagram
          </a>
        </div>
      </div>
    </section>
  )
}
