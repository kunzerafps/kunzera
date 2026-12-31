import type { Pack, PackInfo } from "../types/order"

// Precios desde enero de 2027. Tienen que ser los mismos que los del panel.
export const PACKS: Record<Pack, PackInfo> = {
  platino: {
    id: "platino",
    name: "Platino",
    price: 65000,
    usdPrice: 52,
    tagline: "Ajuste completo de tu Windows, por software",
    emoji: "⚡",
  },
  diamante: {
    id: "diamante",
    name: "Diamante",
    price: 85000,
    usdPrice: 66,
    tagline: "Todo Platino + entro directo al hardware (BIOS)",
    emoji: "💎",
  },
  formateo: {
    id: "formateo",
    name: "Diamante + Formateo",
    price: 125000,
    usdPrice: 94,
    tagline: "Windows instalado desde cero + todo Diamante",
    emoji: "🔄",
  },
  notebooks: {
    id: "notebooks",
    name: "Notebooks",
    price: 75000,
    usdPrice: 59,
    tagline: "Máximo rendimiento para tu notebook, sin forzar el procesador",
    emoji: "💻",
  },
  // Servicio sin sesión remota ni turno (ver src/lib/armado.ts).
  armado: {
    id: "armado",
    name: "Armado de PC",
    price: 50000,
    usdPrice: 41,
    tagline: "Te digo qué comprar según tu presupuesto",
    emoji: "🧩",
  },
}

export const PACK_LIST: PackInfo[] = [PACKS.platino, PACKS.diamante, PACKS.formateo, PACKS.notebooks, PACKS.armado]

/** true si el texto es el slug de un pack que existe. */
export function isPack(v: unknown): v is Pack {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(PACKS, v)
}
