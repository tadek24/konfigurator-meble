import type { Dekor } from '../model/dekory'

/**
 * Rysunek dekoru liczony z kolorów odczytanych ze zdjęć płyt (średni, ciemny, jasny).
 * Kafel 1000 × 2000 mm jest bezszwowy, usłojenie biegnie pionowo.
 */
const KAFEL: [number, number] = [1000, 2000]
export const KAFEL_MM = KAFEL

function losowe(ziarno: number) {
  let a = ziarno | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export function ziarnoZ(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

/** Bezszwowy szum o siatce fx × fy, wartości −1…1. Opcjonalnie pofalowany w poziomie. */
function szum(W: number, H: number, fx: number, fy: number, los: () => number, fala?: Float32Array, sila = 0) {
  fx = Math.max(1, Math.round(fx)); fy = Math.max(1, Math.round(fy))
  const g = new Float32Array(fx * fy)
  for (let i = 0; i < g.length; i++) g[i] = los() * 2 - 1
  const out = new Float32Array(W * H)
  for (let y = 0; y < H; y++) {
    const gy = (y / H) * fy, y0 = Math.floor(gy), ty = gy - y0, sy = ty * ty * (3 - 2 * ty)
    const a = (y0 % fy) * fx, b = ((y0 + 1) % fy) * fx
    for (let x = 0; x < W; x++) {
      const i = y * W + x
      let gx = (x / W) * fx
      if (fala) gx = (((gx + fala[i] * sila * fx) % fx) + fx) % fx
      const x0 = Math.floor(gx), tx = gx - x0, sx = tx * tx * (3 - 2 * tx)
      const xa = x0 % fx, xb = (x0 + 1) % fx
      const p = g[a + xa] + (g[a + xb] - g[a + xa]) * sx
      const q = g[b + xa] + (g[b + xb] - g[b + xa]) * sx
      out[i] = p + (q - p) * sy
    }
  }
  return out
}

const rgb = (h: string) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255] }

/** `s` to część kafla widoczna na obrazku (1 = cały kafel). */
function wartosci(d: Dekor, W: number, H: number, s: number): Float32Array {
  const los = losowe(ziarnoZ(d.kod + d.nazwa))
  const N = W * H
  const v = new Float32Array(N)
  const dodaj = (a: Float32Array, k: number) => { for (let i = 0; i < N; i++) v[i] += a[i] * k }
  const px = W / (1000 * s) // piksele na milimetr

  if (d.rysunek === 'D' || d.rysunek === 'L') {
    const spokojne = /Buk|Olcha|Brzoza|Klon|Wiśnia|Wenge|Primavera|Nordyckie|Ferrara/.test(d.nazwa)
    const sekate = /Craft|Artisan|Wotan|Canella|Castello|Hudson|Harbor|Evoke|Kamienny|Palas|Hiszpański|Barokowy|Arvadonna|Franklin|Silverjack/.test(d.nazwa)
    const fala = szum(W, H, 4 * s, 5 * s, los)
    const fala2 = szum(W, H, 9 * s, 11 * s, los)
    for (let i = 0; i < N; i++) fala[i] = fala[i] + fala2[i] * 0.4
    dodaj(szum(W, H, 7 * s, 1.4 * s, los, fala, 0.02), 0.75)
    dodaj(szum(W, H, 26 * s, 2.5 * s, los, fala, 0.02), 0.6)
    dodaj(szum(W, H, 90 * s, 4 * s, los, fala, 0.018), 0.6)
    if (px > 0.25) dodaj(szum(W, H, 260 * s, 9 * s, los, fala, 0.016), 0.5)
    if (px > 0.7) dodaj(szum(W, H, 480 * s, 60 * s, los, fala, 0.016), 0.4)
    if (!spokojne) {
      // słoje w kształcie płomienia: poziomice wydłużonego szumu
      const a = szum(W, H, 5 * s, 2.2 * s, los), b = szum(W, H, 16 * s, 5 * s, los)
      const maska = szum(W, H, 5 * s, 1.2 * s, los)
      const gest = sekate ? 13 : 9
      for (let i = 0; i < N; i++) {
        const c = (a[i] + b[i] * 0.12) * gest
        const f = c - Math.floor(c)
        const linia = f < 0.78 ? f / 0.78 : (1 - f) / 0.22
        const m = Math.max(0, maska[i] + 0.35)
        v[i] += (0.5 - linia) * m * (sekate ? 1.15 : 0.8)
      }
    }
    if (d.rysunek === 'L') for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const f = ((x / W) * Math.round(32 * s)) % 1
      const i = y * W + x
      v[i] = v[i] * 0.35 + (f < 0.16 ? -3.2 : f < 0.24 ? -1.2 : f > 0.94 ? 1.3 : 0.45)
    }
  } else if (d.rysunek === 'K') {
    for (const [f, k] of [[3, 0.9], [7, 0.7], [17, 0.5], [40, 0.35], [110, 0.25]] as const) dodaj(szum(W, H, f * s, f * 2 * s, los), k)
    if (/Beton|Pegaso|Grange/.test(d.nazwa) && px > 0.2) {
      const pory = szum(W, H, 160 * s, 320 * s, los)
      for (let i = 0; i < N; i++) if (pory[i] > 0.72) v[i] -= 1.1
    }
  } else if (d.rysunek === 'T') {
    const a = szum(W, H, 220 * s, 12 * s, los), b = szum(W, H, 10 * s, 440 * s, los)
    dodaj(a, 0.8); dodaj(b, 0.8)
    dodaj(szum(W, H, 5 * s, 9 * s, los), 0.2)
  } else if (d.rysunek === 'M') {
    dodaj(szum(W, H, 420 * s, 2 * s, los), 0.7)
    dodaj(szum(W, H, 150 * s, 1 * s, los), 0.5)
  }
  let sr = 0, w = 0
  for (let i = 0; i < N; i++) sr += v[i]
  sr /= N
  for (let i = 0; i < N; i++) w += (v[i] - sr) ** 2
  w = Math.sqrt(w / N) || 1
  for (let i = 0; i < N; i++) v[i] = (v[i] - sr) / w
  return v
}

export function narysujDekor(d: Dekor, W: number, H: number, s = 1): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const g = c.getContext('2d')!
  if (d.rysunek === 'J') { g.fillStyle = d.sredni; g.fillRect(0, 0, W, H); return c }
  const v = wartosci(d, W, H, s)
  const m = rgb(d.sredni), lo = rgb(d.ciemny), hi = rgb(d.jasny)
  const img = g.createImageData(W, H)
  const wzm = d.rysunek === 'D' ? 0.95 : 0.8
  for (let i = 0; i < v.length; i++) {
    const z = Math.max(-3, Math.min(2.4, v[i])) * wzm
    const cel = z < 0 ? lo : hi, k = Math.abs(z) / 1.4
    for (let q = 0; q < 3; q++) img.data[i * 4 + q] = m[q] + (cel[q] - m[q]) * k
    img.data[i * 4 + 3] = 255
  }
  g.putImageData(img, 0, 0)
  return c
}

const probki = new Map<string, string>()
/** Mała próbka do wzornika, fragment około 35 cm. */
export function probka(d: Dekor): string {
  let u = probki.get(d.id)
  if (!u) probki.set(d.id, (u = narysujDekor(d, 132, 132, d.rysunek === 'D' ? 0.4 : 0.3).toDataURL('image/jpeg', 0.88)))
  return u
}
