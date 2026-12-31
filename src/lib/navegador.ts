// Instagram abre los links en un navegador propio, separado de Chrome y Safari:
// lo que la web guarda ahí (el pedido a medias) no aparece en los otros.
export function enInstagram(
  ua: string = typeof navigator === "undefined" ? "" : navigator.userAgent,
): boolean {
  return /\bInstagram\b/i.test(ua)
}
