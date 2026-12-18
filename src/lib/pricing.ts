// Comisión de Mercado Pago (10.78%), calculada sobre el TOTAL cobrado (no
// sobre el precio base) — así el neto que recibimos después de la comisión
// coincide con el precio base. Medida el 15/10/2026 con dos pagos reales:
// 54.220 → 48.378,96 y 75.900 → 67.723,40 = 10,773% (antes era 7.77%);
// se redondea a 10.78% para que el neto nunca quede abajo del base.
// Si se sumara sobre el precio base
// (base * 1.1078) el neto queda por debajo del precio base, porque MP
// descuenta su % del total, no del base. Vive en un solo lugar porque la
// usan tanto el front (PaymentStep, para mostrar el total) como la función
// de Netlify que crea la preferencia de pago (fuente de verdad de lo que
// realmente se cobra) — si alguna vez cambia el % de MP, no puede quedar
// desincronizado entre las dos.
export const MP_FEE_RATE = 0.1078

// Descuento por transferencia que dicen las tarjetas de precios: "Con
// transferencia (12% de descuento)" en todas (decisión de Eze, 18/12/2026).
// mpTotal arma el precio de MP para que este % sea CIERTO en cada pack.
export const TRANSFER_DISCOUNT_PCT = 12

export function mpTotal(basePriceArs: number): number {
  // Redondeo al mil (no a la decena): número redondo para que lo facture la
  // contadora, igual que transferencia (pedido de Eze, 16/10/2026).
  //
  // Dos pisos, gana el más alto:
  //  - la comisión de MP: el neto que queda nunca baja del precio base;
  //  - el 12% de descuento que dicen las tarjetas (18/12/2026). Con solo la
  //    comisión, Diamante daba 11,4% ($70.000 vs $79.000) y el resto entre
  //    11,5% y 11,8%; Eze eligió subir $1.000 esos precios de MP antes que
  //    mostrar otro número. Hoy manda este piso: 57.000 / 80.000 / 114.000 /
  //    69.000 / 35.000, que además aguantan una comisión de MP de hasta 12%.
  const porComision = Math.ceil(basePriceArs / (1 - MP_FEE_RATE) / 1000) * 1000
  const porDescuento =
    Math.ceil(basePriceArs / (1 - TRANSFER_DISCOUNT_PCT / 100) / 1000) * 1000
  return Math.max(porComision, porDescuento)
}
