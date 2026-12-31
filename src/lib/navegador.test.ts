import { describe, expect, it } from "vitest"
import { enInstagram } from "./navegador"

describe("enInstagram", () => {
  it.each([
    ["iPhone", "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 300.0.0.0 (iPhone14,5; iOS 17_5_1; es_AR; es; scale=3.00; 1170x2532; 1)"],
    ["Android", "Mozilla/5.0 (Linux; Android 13; SM-A536E Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 Instagram 300.0.0.0 Android (33/13; 450dpi; 1080x2220; samsung; SM-A536E; a53x; s5e8825; es_AR; 1)"],
  ])("reconoce el navegador de Instagram en %s", (_equipo, ua) => {
    expect(enInstagram(ua)).toBe(true)
  })

  it.each([
    ["Safari", "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1"],
    ["Chrome en Android", "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"],
    ["Chrome en la compu", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"],
    ["vacío", ""],
  ])("los demás no: %s", (_cual, ua) => {
    expect(enInstagram(ua)).toBe(false)
  })
})
