import * as THREE from 'three'
import type { ElementSciany } from '../model/typy'

const MM = 0.001
const mat = {
  rama: new THREE.MeshStandardMaterial({ color: '#f2f2ef', roughness: 0.5 }),
  szyba: new THREE.MeshPhysicalMaterial({ color: '#bcd3de', roughness: 0.05, transparent: true, opacity: 0.45 }),
  skrzydlo: new THREE.MeshStandardMaterial({ color: '#e6e3dc', roughness: 0.6 }),
  klamka: new THREE.MeshStandardMaterial({ color: '#8d9294', roughness: 0.3, metalness: 0.8 }),
}

/** Okno, drzwi, komin albo grzejnik w układzie ściany (x w prawo, z do pokoju). */
export function siatkaElementu(e: ElementSciany, kolorSciany: THREE.Material, G: number): THREE.Group {
  const g = new THREE.Group()
  const box = (m: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
    const q = new THREE.Mesh(new THREE.BoxGeometry(sx * MM, sy * MM, sz * MM), m)
    q.position.set((e.x + x + sx / 2) * MM, (e.y + y + sy / 2) * MM, (z + sz / 2) * MM)
    q.castShadow = m !== mat.szyba; q.receiveShadow = true
    g.add(q)
  }
  const { w, h } = e
  const rama = (f: number, z: number, gl: number, dol: boolean) => {
    box(mat.rama, 0, 0, z, f, h, gl); box(mat.rama, w - f, 0, z, f, h, gl); box(mat.rama, f, h - f, z, w - 2 * f, f, gl)
    if (dol) box(mat.rama, f, 0, z, w - 2 * f, f, gl)
  }
  if (e.typ === 'okno') {
    rama(55, -85, 70, true)
    const n = w > 900 ? 2 : 1
    if (n === 2) box(mat.rama, w / 2 - 45, 55, -85, 90, h - 110, 70)
    box(mat.szyba, 55, 55, -55, w - 110, h - 110, 8)
    box(mat.klamka, n === 2 ? w / 2 - 8 : w - 36, h / 2 - 60, -15, 16, 120, 14)
    box(mat.rama, -40, -22, -15, w + 80, 22, 60)
  } else if (e.typ === 'drzwi') {
    rama(60, -G, G + 12, false)
    box(mat.skrzydlo, 62, 6, -50, w - 124, h - 68, 42)
    for (const [y, hh] of [[0.07, 0.36], [0.5, 0.43]]) box(mat.rama, 62 + (w - 124) * 0.16, h * y, -8, (w - 124) * 0.68, h * hh, 5)
    box(mat.klamka, w - 130, 1010, -8, 30, 130, 8); box(mat.klamka, w - 215, 1060, 18, 115, 18, 14); box(mat.klamka, w - 122, 1060, 0, 16, 18, 24)
  } else if (e.typ === 'komin') box(kolorSciany, 0, 0, 0, w, h, e.d)
  else if (e.typ === 'grzejnik') {
    box(mat.rama, 0, 0, 25, w, h, Math.max(10, e.d - 35))
    for (let x = 25; x < w - 20; x += 50) box(mat.skrzydlo, x, 25, e.d - 10, 28, h - 50, 10)
  }
  g.userData.element = e.id
  return g
}

/** Wielokąt od przodu [x, y] w mm, wyciągnięty w głąb. */
export function wyciagnij(mat: THREE.Material, pts: [number, number][], z0: number, gl: number) {
  const k = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x * MM, y * MM)))
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(k, { depth: gl * MM, bevelEnabled: false }), mat)
  m.position.z = z0 * MM
  return m
}

/** Ściana z wyciętymi otworami i skosem, złożona z prostych kawałków. */
export function scianaZOtworami(mat: THREE.Material, x0: number, x1: number, sufit: (x: number) => number, zalamania: number[], G: number, otwory: ElementSciany[]): THREE.Group {
  const g = new THREE.Group()
  const xs = [...new Set([x0, x1, ...zalamania, ...otwory.flatMap((o) => [o.x, o.x + o.w])])].filter((x) => x >= x0 && x <= x1).sort((a, b) => a - b)
  const dodaj = (a: number, b: number, y0: number, ya: number, yb = ya) => {
    if (b - a < 1 || Math.max(ya, yb) - y0 < 1) return
    const m = wyciagnij(mat, [[a, y0], [b, y0], [b, Math.max(y0, yb)], [a, Math.max(y0, ya)]], -G - 0.5, G)
    m.receiveShadow = true
    g.add(m)
  }
  for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i], b = xs[i + 1]
    let y = 0
    for (const o of otwory.filter((q) => q.x < b - 0.5 && q.x + q.w > a + 0.5).sort((p, q) => p.y - q.y)) { dodaj(a, b, y, o.y); y = Math.max(y, o.y + o.h) }
    dodaj(a, b, y, sufit(a), sufit(b))
  }
  return g
}
