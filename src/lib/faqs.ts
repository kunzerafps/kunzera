// Preguntas frecuentes, agrupadas por tema (18/12/2026). Los textos son los
// mismos que tenía FAQ.tsx; solo se ordenaron. La página FAQ las muestra
// todas, por tema. Planes ya no muestra preguntas (19/12/2026: Eze quiere un
// solo apartado de FAQ), así que DE_PLANES quedó sin uso.

export type Tema = "Seguridad" | "La sesión" | "Antes de comprar" | "Tu PC"

export type Pregunta = { tema: Tema; q: string; a: string }

// Orden en que aparecen los temas en la página FAQ.
export const TEMAS: readonly Tema[] = ["Seguridad", "La sesión", "Antes de comprar", "Tu PC"]

export const PREGUNTAS: readonly Pregunta[] = [
  {
    tema: "Seguridad",
    q: "¿Es seguro? ¿Me van a romper la PC?",
    a: "Es 100% seguro. Antes de empezar con la optimización creo un punto de restauración y backup del registro. Uso los mismos tweaks que ya probé en +7.000 PCs, todos reversibles.",
  },
  {
    tema: "Seguridad",
    q: "¿Puedo volver atrás si no me gusta?",
    a: "Sí, dejo un punto de restauración para que puedas revertir todo si querés. Nunca me pasó que alguien lo haga 😄",
  },
  {
    tema: "Seguridad",
    q: "¿Qué pasa con mis datos durante la sesión remota?",
    a: "Solo toco configuraciones del sistema (registro, servicios, BIOS). Ves la pantalla todo el tiempo, así que sabés exactamente qué estoy haciendo en cada paso.",
  },
  {
    tema: "Seguridad",
    q: "Si más adelante actualizo Windows o los drivers, ¿se pierde la optimización?",
    a: "Una actualización grande puede tocar alguna config puntual, pero no se pierde todo el trabajo. Si pasa dentro de los 10 días de soporte, escribime y lo vemos.",
  },
  {
    tema: "La sesión",
    q: "¿Cuánto dura la sesión?",
    a: "Platino: unos 10 min. Diamante: unos 20 min. Puede variar un poco según cómo esté tu PC y la conexión.",
  },
  {
    tema: "La sesión",
    q: "¿Tengo que formatear?",
    a: "No hace falta. Trabajo sobre tu Windows actual sin borrar nada: tus programas, juegos y archivos quedan intactos. Si igual querés arrancar de cero, está el pack Diamante + Formateo.",
  },
  {
    tema: "La sesión",
    q: "¿Incluye configurar mi procesador, placa de video, RAM, mouse y teclado?",
    a: "Sí, todos los planes incluyen todo: procesador, placa de video, RAM, mouse, teclado y cualquier otro periférico que tengas conectado. No hay nada que se cobre aparte.",
  },
  {
    tema: "La sesión",
    q: "¿Incluye soporte después?",
    a: "Sí: 10 días de soporte por WhatsApp (de 14 a 20hs) desde el día de la optimización, para cualquier duda o detalle. Pasado ese plazo, el trabajo se vuelve a cobrar.",
  },
  {
    tema: "Antes de comprar",
    q: "¿Cómo sé qué pack me conviene?",
    a: "Contame qué PC tenés y qué juegos jugás por WhatsApp antes de reservar, y te digo cuál te conviene. Si tenés dudas, Diamante es el que más eligen: incluye todo lo de Platino y además el BIOS.",
  },
  {
    tema: "Antes de comprar",
    q: "¿Qué métodos de pago aceptás?",
    a: "Te acepto transferencia bancaria o Mercado Pago (dinero en cuenta o tarjeta). El pago se hace antes de arrancar la sesión.",
  },
  {
    tema: "Antes de comprar",
    q: "¿Puedo cambiar el turno después de reservar?",
    a: "Una sola vez, avisando por WhatsApp con al menos 24 horas de anticipación.",
  },
  // 20/12/2026 (propuesta 4): es lo que Eze hace desde el 17/11/2026 cuando
  // alguien no puede usar su turno.
  {
    tema: "Antes de comprar",
    q: "¿Y si no puedo usar mi turno?",
    a: "Tu pago no se pierde: queda guardado, sin vencimiento. Avisame por WhatsApp y lo usás cuando puedas, o se lo pasás a otra persona.",
  },
  {
    tema: "Antes de comprar",
    q: "¿Qué días trabajás?",
    a: "De lunes a sábado, con turnos de 14 a 20hs que elegís vos mismo en la web. Si necesitás algo fuera de ese horario, escribime por WhatsApp y lo vemos.",
  },
  {
    tema: "Antes de comprar",
    q: "¿Por qué pagar esto si hay tutoriales gratis en YouTube?",
    a: "Podés intentarlo vos, pero la mayoría de esos tutoriales son genéricos y no siempre le sirven a tu PC específica. Yo reviso tu equipo en particular, aplico lo que realmente le hace bien y te dejo todo probado y andando, sin que tengas que arriesgarte a tocar algo que no conocés.",
  },
  {
    tema: "Tu PC",
    q: "¿Sirve para todos los juegos?",
    a: "Sí. Optimizo la PC en general, no un juego puntual, así que mejora el rendimiento en cualquier juego y también en programas de edición.",
  },
  {
    tema: "Tu PC",
    q: "¿Me sirve si tengo una PC vieja?",
    a: "Totalmente. En PCs más humildes el antes/después se nota todavía más: ganás fluidez, arranque más rápido y menos freezes.",
  },
  {
    tema: "Tu PC",
    q: "¿Funciona en notebooks/laptops gamer?",
    a: "Sí, funciona, pero no se hace lo mismo que en una PC de escritorio: para notebooks está el plan Notebooks, pensado para ese tipo de equipo.",
  },
  {
    tema: "Tu PC",
    q: "¿Funciona en Mac?",
    a: "No, es específico para Windows. Si tenés Mac no puedo ayudarte con esto.",
  },
  {
    tema: "Tu PC",
    q: "¿Me ayudás a elegir qué PC comprar?",
    a: "Sí, con el servicio Armado de PC. Me contás tu presupuesto, para qué la querés y, si ya tenés una PC, qué componentes tiene. En 24 a 48 hs te mando por WhatsApp qué comprar, ya sea para armarla de cero o para mejorar la tuya. La lista se entrega una sola vez, sin ajustes.",
  },
]

// Las que iban en Planes, debajo de las tarjetas (sin uso desde el 19/12/2026).
export const DE_PLANES: readonly string[] = [
  "¿Cómo sé qué pack me conviene?",
  "¿Qué métodos de pago aceptás?",
  "¿Puedo cambiar el turno después de reservar?",
]
