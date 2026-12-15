import * as THREE from 'three'
import { blaty, zbuduj, type Blat, type Detal, type Os, type Plyta, type Ruch } from '../model/czesci'
import type { Modul, Projekt } from '../model/typy'
import { BLAT, WYSPA, punktWyspy } from '../model/uklad'
import { matDekoru, matDetalu } from './materialy'
import { KAFEL_MM, ziarnoZ } from './tekstury'

const MM = 0.001

/** Zbiera proste bryły o wspólnym materiale w jedną siatkę. */
class Zbieracz {
  poz: number[] = []; nor: number[] = []; uv: number[] = []; idx: number[] = []

  box(x: number, y: number, z: number, sx: number, sy: number, sz: number, usl: Os = 'y', ziarno = 0) {
    const ou = (ziarno % 997) / 997, ov = (ziarno % 641) / 641
    const osie: Os[] = ['x', 'y', 'z']
    const p0 = { x, y, z }, s = { x: sx, y: sy, z: sz }
    for (let a = 0; a < 3; a++) {
      const n = osie[a], u = osie[(a + 1) % 3], v = osie[(a + 2) % 3]
      for (const znak of [1, -1]) {
        const start = this.poz.length / 3
        for (const [cu, cv] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
          const q = { x: 0, y: 0, z: 0 }
          q[n] = p0[n] + (znak > 0 ? s[n] : 0); q[u] = p0[u] + cu * s[u]; q[v] = p0[v] + cv * s[v]
          this.poz.push(q.x * MM, q.y * MM, q.z * MM)
          this.nor.push(n === 'x' ? znak : 0, n === 'y' ? znak : 0, n === 'z' ? znak : 0)
          // v tekstury zawsze wzdłuż słojów; na czole wzdłuż dłuższego boku
          const wzdluz = usl === n ? (s[u] > s[v] ? u : v) : usl
          const wpoprz = wzdluz === u ? v : u
          this.uv.push(q[wpoprz] / KAFEL_MM[0] + ou, q[wzdluz] / KAFEL_MM[1] + ov)
        }
        if (znak > 0) this.idx.push(start, start + 1, start + 2, start, start + 2, start + 3)
        else this.idx.push(start, start + 2, start + 1, start, start + 3, start + 2)
      }
    }
  }

  /** Graniastosłup o podstawie w planie [x, z]; wachlarz trójkątów z pierwszego punktu. */
  bryla(plan: [number, number][], y: number, sy: number, usl: Os = 'x', ziarno = 0) {
    const ou = (ziarno % 997) / 997, ov = (ziarno % 641) / 641
    let pole = 0
    for (let i = 0; i < plan.length; i++) { const [a, b] = plan[i], [c, d] = plan[(i + 1) % plan.length]; pole += a * d - c * b }
    // obieg dodatni w (x, z) daje górną ścianę zwróconą w dół, więc porządkujemy kolejność
    const pl = pole > 0 ? [plan[0], ...plan.slice(1).reverse()] : plan
    for (const gora of [true, false]) {
      const s = this.poz.length / 3, yy = gora ? y + sy : y
      for (const [x, z] of pl) {
        this.poz.push(x * MM, yy * MM, z * MM); this.nor.push(0, gora ? 1 : -1, 0)
        this.uv.push((usl === 'z' ? x : z) / KAFEL_MM[0] + ou, (usl === 'z' ? z : x) / KAFEL_MM[1] + ov)
      }
      for (let i = 1; i < pl.length - 1; i++) gora ? this.idx.push(s, s + i, s + i + 1) : this.idx.push(s, s + i + 1, s + i)
    }
    let dl = 0
    for (let i = 0; i < pl.length; i++) {
      const [ax, az] = pl[i], [bx, bz] = pl[(i + 1) % pl.length], L = Math.hypot(bx - ax, bz - az)
      if (L < 0.01) continue
      const nx = -(bz - az) / L, nz = (bx - ax) / L, s = this.poz.length / 3
      for (const [x, z, yy, u] of [[ax, az, y, dl], [bx, bz, y, dl + L], [bx, bz, y + sy, dl + L], [ax, az, y + sy, dl]]) {
        this.poz.push(x * MM, yy * MM, z * MM); this.nor.push(nx, 0, nz)
        this.uv.push(usl === 'y' ? u / KAFEL_MM[0] + ou : yy / KAFEL_MM[0] + ou, usl === 'y' ? yy / KAFEL_MM[1] + ov : u / KAFEL_MM[1] + ov)
      }
      this.idx.push(s, s + 1, s + 2, s, s + 2, s + 3)
      dl += L
    }
  }

  /** Płyta o dowolnym wypukłym obrysie od przodu [x, y], grubość od z do z + sz. */
  czolo(pts: [number, number][], z: number, sz: number, usl: Os = 'y', ziarno = 0) {
    const ou = (ziarno % 997) / 997, ov = (ziarno % 641) / 641
    let pole = 0
    for (let i = 0; i < pts.length; i++) { const [a, b] = pts[i], [c, d] = pts[(i + 1) % pts.length]; pole += a * d - c * b }
    const pl = pole < 0 ? [...pts].reverse() : pts
    const uv = (x: number, y: number) => usl === 'x' ? this.uv.push(y / KAFEL_MM[0] + ou, x / KAFEL_MM[1] + ov) : this.uv.push(x / KAFEL_MM[0] + ou, y / KAFEL_MM[1] + ov)
    for (const przod of [true, false]) {
      const s = this.poz.length / 3
      for (const [x, y] of pl) { this.poz.push(x * MM, y * MM, (przod ? z + sz : z) * MM); this.nor.push(0, 0, przod ? 1 : -1); uv(x, y) }
      for (let i = 1; i < pl.length - 1; i++) przod ? this.idx.push(s, s + i, s + i + 1) : this.idx.push(s, s + i + 1, s + i)
    }
    for (let i = 0; i < pl.length; i++) {
      const [ax, ay] = pl[i], [bx, by] = pl[(i + 1) % pl.length], L = Math.hypot(bx - ax, by - ay)
      if (L < 0.01) continue
      const s = this.poz.length / 3
      for (const [x, y, zz] of [[ax, ay, z], [bx, by, z], [bx, by, z + sz], [ax, ay, z + sz]]) {
        this.poz.push(x * MM, y * MM, zz * MM); this.nor.push((by - ay) / L, -(bx - ax) / L, 0)
        // na krawędzi słoje biegną wzdłuż dłuższego boku
        const wz = Math.abs(bx - ax) > Math.abs(by - ay) ? x : y
        this.uv.push(zz / KAFEL_MM[0] + ou, wz / KAFEL_MM[1] + ov)
      }
      this.idx.push(s, s + 1, s + 2, s, s + 2, s + 3)
    }
  }

  walec(x: number, y: number, z: number, sr: number, dl: number, os: Os) {
    const n = sr > 60 ? 36 : sr > 12 ? 14 : 7
    const r = sr / 2
    const u: Os = os === 'x' ? 'y' : os === 'y' ? 'z' : 'x', v: Os = os === 'x' ? 'z' : os === 'y' ? 'x' : 'y'
    const pkt = (kat: number, t: number, nu: number, nv: number, nt: number) => {
      const q = { x, y, z }; q[os] += t; q[u] += Math.cos(kat) * r; q[v] += Math.sin(kat) * r
      const m = { x: 0, y: 0, z: 0 }; m[os] = nt; m[u] = nu; m[v] = nv
      this.poz.push(q.x * MM, q.y * MM, q.z * MM); this.nor.push(m.x, m.y, m.z); this.uv.push(0, 0)
    }
    let s = this.poz.length / 3
    for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2; for (const t of [-dl / 2, dl / 2]) pkt(a, t, Math.cos(a), Math.sin(a), 0) }
    for (let i = 0; i < n; i++) { const a = s + i * 2; this.idx.push(a, a + 2, a + 3, a, a + 3, a + 1) }
    if (sr < 8) return
    for (const z2 of [1, -1]) {
      s = this.poz.length / 3
      for (let i = 0; i < n; i++) pkt((i / n) * Math.PI * 2, (z2 * dl) / 2, 0, 0, z2)
      for (let i = 1; i < n - 1; i++) z2 > 0 ? this.idx.push(s, s + i, s + i + 1) : this.idx.push(s, s + i + 1, s + i)
    }
  }

  geometria() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.poz, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.idx)
    return g
  }
}

export interface Bryla {
  grupa: THREE.Group
  ruchy: { o: THREE.Object3D; r: Ruch }[]
  fronty: { mesh: THREE.Mesh; zwykly: THREE.Material; duch: THREE.Material }[]
}

export function bryla(p: Projekt, m: Modul): Bryla {
  const b = zbuduj(p, m)
  const grupa = new THREE.Group()
  const wynik: Bryla = { grupa, ruchy: [], fronty: [] }
  const osie = b.ruchy.map((r) => {
    const o = new THREE.Group()
    if (r.typ === 'zawias' || r.typ === 'obrot') o.position.set(r.x * MM, 0, r.z * MM)
    if (r.typ === 'klapa') o.position.set(0, r.y * MM, r.z * MM)
    const os = o.position.clone()
    o.userData.os = os
    const rodzic = r.typ === 'zawias' && r.rodzic !== undefined ? wynik.ruchy[r.rodzic].o : null
    if (rodzic) o.position.sub(rodzic.userData.os)
    o.userData.baza = o.position.clone()
    ;(rodzic ?? grupa).add(o)
    wynik.ruchy.push({ o, r })
    return o
  })
  const zbiory = new Map<string, { z: Zbieracz; e: Plyta | Detal }>()
  const zbior = (e: Plyta | Detal) => {
    const k = `${e.k === 'plyta' ? e.dekor : e.mat}|${e.ruch ?? ''}|${e.front ? 1 : 0}|${e.k === 'plyta'}`
    let q = zbiory.get(k)
    if (!q) zbiory.set(k, (q = { z: new Zbieracz(), e }))
    return q.z
  }
  let nr = 0
  for (const e of b.plyty) {
    // fronty jednej szafki dzielą rysunek, żeby słoje przechodziły przez szuflady
    const ziarno = e.front ? ziarnoZ(m.id) : ziarnoZ(m.id + nr++)
    if (e.czolo) zbior(e).czolo(e.czolo, e.z, e.sz, e.usl, ziarno)
    else if (e.plan) zbior(e).bryla(e.plan, e.y, e.sy, e.usl, ziarno)
    else zbior(e).box(e.x, e.y, e.z, e.sx, e.sy, e.sz, e.usl, ziarno)
  }
  for (const e of b.detale) {
    if (e.k === 'walec') zbior(e).walec(e.x, e.y, e.z, e.sx, e.sy, e.os!)
    else if (e.k === 'czolo') zbior(e).czolo(e.czolo!, e.z - e.sz / 2, e.sz)
    else if (e.k === 'bryla') zbior(e).bryla(e.plan!, e.y, e.sy)
    else if (e.k === 'box') zbior(e).box(e.x - e.sx / 2, e.y - e.sy / 2, e.z - e.sz / 2, e.sx, e.sy, e.sz)
    else {
      const k = new THREE.Mesh(new THREE.SphereGeometry((e.sx / 2) * MM, 14, 10), matDetalu(e.mat, p.okucia))
      k.position.set(e.x * MM, e.y * MM, e.z * MM); grupa.add(k)
    }
  }
  for (const { z, e } of zbiory.values()) {
    const mat = (duch: boolean) => (e.k === 'plyta' ? matDekoru(e.dekor, duch) : matDetalu(e.mat, p.okucia, duch))
    const g = z.geometria()
    const zwykly = mat(false)
    const mesh = new THREE.Mesh(g, zwykly)
    const swieci = e.k !== 'plyta' && (e.mat === 'led' || e.mat === 'szklo')
    mesh.castShadow = !swieci; mesh.receiveShadow = !swieci
    if (e.ruch !== undefined) {
      const o = osie[e.ruch]
      mesh.position.copy(o.userData.os).negate()
      o.add(mesh)
    } else grupa.add(mesh)
    if (e.front) wynik.fronty.push({ mesh, zwykly, duch: mat(true) })
  }
  if (m.led && !m.rog) grupa.add(poswiata(m))
  if (m.rog) otworz(wynik, 0)
  return wynik
}

let texPoswiaty: THREE.Texture | null = null
function poswiata(m: Modul) {
  if (!texPoswiaty) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128
    const g = c.getContext('2d')!
    const l = g.createLinearGradient(0, 0, 0, 128)
    l.addColorStop(0, 'rgba(255,226,170,.85)'); l.addColorStop(0.35, 'rgba(255,226,170,.28)'); l.addColorStop(1, 'rgba(255,226,170,0)')
    g.fillStyle = l; g.fillRect(0, 0, 64, 128)
    const k = g.createLinearGradient(0, 0, 64, 0)
    k.addColorStop(0, 'rgba(0,0,0,1)'); k.addColorStop(0.03, 'rgba(0,0,0,0)'); k.addColorStop(0.97, 'rgba(0,0,0,0)'); k.addColorStop(1, 'rgba(0,0,0,1)')
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = k; g.fillRect(0, 0, 64, 128)
    texPoswiaty = new THREE.CanvasTexture(c)
    texPoswiaty.colorSpace = THREE.SRGBColorSpace
  }
  const wisi = m.y > 900
  const h = wisi ? 620 : Math.min(900, m.h * 0.7)
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(m.w * MM, h * MM),
    new THREE.MeshBasicMaterial({ map: texPoswiaty, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.3 }),
  )
  mesh.position.set((m.w / 2) * MM, (wisi ? -h / 2 : m.h - 18 - h / 2) * MM, (wisi ? 3 : 6) * MM)
  return mesh
}

export const czas = (o: number, po?: boolean) => {
  const k = po ? Math.max(0, (o - 0.45) / 0.55) : Math.min(1, o / 0.75)
  return k * k * (3 - 2 * k)
}

/** Ustawia otwarcie szafki, 0 = zamknięta, 1 = otwarta. */
export function otworz(b: Bryla, o: number) {
  for (const { o: g, r } of b.ruchy) {
    const baza = g.userData.baza as THREE.Vector3
    if (r.typ === 'zawias') {
      const a = (r.maks ?? (r.rodzic !== undefined ? 1.5 : 1.75)) * czas(o)
      g.rotation.y = (r.kat0 ?? 0) + r.kat * a
      if (r.odsun) g.position.x = baza.x - r.kat * r.odsun * MM * Math.sin(Math.min(a, Math.PI / 2))
    }
    else if (r.typ === 'obrot') g.rotation.y = r.kat * czas(o, true)
    else if (r.typ === 'klapa') { g.rotation.x = r.kier * 1.5 * czas(o); if (r.odsun) g.position.y = baza.y - r.odsun * MM * Math.sin(1.5 * czas(o)) }
    else if (r.typ === 'wysuw') g.position.z = baza.z + r.dz * MM * czas(o, r.po)
    else g.position.x = baza.x + r.dx * MM * czas(o)
  }
}

export function ustawDuchy(b: Bryla, tak: boolean) {
  for (const f of b.fronty) { f.mesh.material = tak ? f.duch : f.zwykly; f.mesh.castShadow = !tak }
}

export function siatkaBlatu(b: Blat): THREE.Mesh {
  const z = new Zbieracz()
  const ziarno = ziarnoZ(b.moduly[0])
  const kaw = (x0: number, x1: number, z0: number, z1: number) => x1 - x0 > 0.5 && z1 - z0 > 0.5 && z.box(x0, b.y, z0, x1 - x0, BLAT, z1 - z0, 'x', ziarno)
  let x = b.x0
  for (const w of [...b.wyciecia].sort((p, q) => p.x0 - q.x0)) {
    if (w.x0 < x - 0.5) continue // dwa wycięcia w tym samym miejscu, ostrzega o tym kontrola projektu
    kaw(x, w.x0, b.z0, b.d); kaw(w.x0, w.x1, b.z0, w.z0); kaw(w.x0, w.x1, w.z1, b.d); x = w.x1
  }
  kaw(x, b.x1, b.z0, b.d)
  for (const k of b.kliny) z.czolo(k, b.z0, b.d - b.z0, 'x', ziarno)
  for (const s of b.skosy ?? []) z.bryla(s, b.y, BLAT, 'x', ziarno)
  const m = new THREE.Mesh(z.geometria(), matDekoru(b.dekor))
  m.castShadow = m.receiveShadow = true
  return m
}

/** Grupa ściany: lokalny x biegnie w prawo, patrząc na ścianę. */
export function ustawSciane(g: THREE.Object3D, p: Projekt, sciana: number) {
  if (sciana === 1) { g.position.set(0, 0, p.sciany[1] * MM); g.rotation.y = Math.PI / 2 }
  else if (sciana === 2) { g.position.set(p.sciany[0] * MM, 0, 0); g.rotation.y = -Math.PI / 2 }
  else if (sciana === WYSPA && p.wyspa) { const [x, z] = punktWyspy(p, 0, 0); g.position.set(x * MM, 0, z * MM); g.rotation.y = (p.wyspa.obrot * Math.PI) / 180 }
  else { g.position.set(0, 0, 0); g.rotation.y = 0 }
}

export function calosc(p: Projekt): THREE.Group {
  const g = new THREE.Group()
  const sc = [0, 1, 2, 3].map((i) => { const s = new THREE.Group(); ustawSciane(s, p, i); g.add(s); return s })
  for (const m of p.moduly) { const b = bryla(p, m); b.grupa.position.set(m.x * MM, m.y * MM, 0); sc[m.sciana].add(b.grupa) }
  for (const b of blaty(p)) sc[b.sciana].add(siatkaBlatu(b))
  return g
}

export function zwolnij(o: THREE.Object3D) { o.traverse((q) => { if (q instanceof THREE.Mesh) q.geometry.dispose() }) }
