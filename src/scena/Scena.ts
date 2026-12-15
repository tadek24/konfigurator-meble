import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { blaty } from '../model/czesci'
import type { ElementSciany, Modul, Projekt } from '../model/typy'
import {
  celeX, celeY, dodajNarozna, dosunRogi, granice, grubKorpusu, koliduje, kolidujeModul, elementPasuje, najblizszeWolne, narysowane, opisDopasowania, pelnaGlebokosc, przesunSkos, skosZDopasowaniem, wyspaPasuje, obszar, polozenia, rogiProjektu, stronaRogu, zmienSciane, przeszkody, przelicz, przyciagnij, WYSOKOSC, WYSPA, profil, rzutWyspy, scianyPokoju, sufit, wysokoscSciany, zalamania, wneki, szafkaNarozna, wariantyRogu, tnijPion, tnijPoziom,
  type Prost, type WariantRogu,
} from '../model/uklad'
import { pobierz, powiedz, punktHistorii, subskrybuj, ustaw, zmien, type Stan } from '../store'
import { usunSkos } from '../skosy'
import { bryla, otworz, siatkaBlatu, ustawDuchy, ustawSciane, zwolnij, type Bryla } from './budowa'
import { poZdjeciu } from './materialy'
import { scianaZOtworami, siatkaElementu, wyciagnij } from './element'
import { KRZYZYK, koncowkiSkosu, rysujNakladke, skosyDoEdycji, type Nakladka, type UchwytSkosu } from './nakladka'

const MM = 0.001
interface Kamera { x: number; y: number; z: number; az: number; el: number; fov: number; /** widoczna wysokość w metrach */ zakres: number }

type Uchwyt = 'l' | 'p' | 'g' | 'd'
type Akcja =
  | { typ: 'orbita' | 'przesun'; x: number; y: number; ruszone: boolean; klik: boolean }
  | { typ: 'rysuj'; x0: number; y0: number; r: Prost | null }
  /** pz = odległość chwyconego punktu od ściany, potrzebna w 3D */
  | { typ: 'przenies'; id: string; dx: number; dy: number; przed: Projekt; ruszone: boolean; x: number; y: number; pz: number }
  | { typ: 'wyspa'; dx: number; dz: number; wys: number; przed: Projekt; ruszone: boolean }
  | { typ: 'skos'; nr: number; co: UchwytSkosu; x0: number; przed: Projekt; ruszone: boolean; odmowa: boolean; opis: string }
  | { typ: 'rozmiar'; id: string; u: Uchwyt; przed: Projekt; ruszone: boolean }
  | { typ: 'sciana'; i: number; przed: Projekt; ruszone: boolean; odmowa: boolean }
  | { typ: 'szczypta'; d: number; x: number; y: number }

const powiedzSkos = (a: { odmowa: boolean; opis: string }) => {
  if (a.odmowa) powiedz('Dalej się nie da, bo coś nie zmieści się pod skosem. Odsuń szafkę narożną, okno albo drzwi.')
  else if (a.opis) powiedz(a.opis)
}

export class Scena {
  private renderer: THREE.WebGLRenderer
  private scena = new THREE.Scene()
  private kam = new THREE.PerspectiveCamera(30, 1, 0.1, 100)
  private k: Kamera = { x: 1.8, y: 1.2, z: 0, az: 0, el: 0, fov: 2, zakres: 3 }
  private cel: Kamera = { ...this.k }
  private swiatlo = new THREE.DirectionalLight('#fff8f0', 1.6)
  /** dwa światła boczne, żeby przy układzie w U boczne ściany nie były ciemne */
  private boczne = [-1, 1].map((x) => { const l = new THREE.DirectionalLight('#fff8f0', 1.45); l.position.set(x, 0.5, 0.15); return l })
  /** doświetla rysunek ścian, na które główne światło nie pada na wprost */
  private czolowe = new THREE.DirectionalLight('#fff8f0', 1)
  private sciany: THREE.Group[] = []
  private pokoj = new THREE.Group()
  private bryly = new Map<string, { klucz: string; b: Bryla; o: number }>()
  private blaty: { mesh: THREE.Mesh; moduly: string[] }[] = []
  private zegarChwytu = 0
  /** szafka albo element podniesiony w 3D, do podświetlenia */
  private podniesione = false
  private podglad: { r: Prost; strona: 'lewy' | 'prawy'; wariant: WariantRogu } | null = null
  private kluczPokoju = ''
  private matSkosu = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.4, depthWrite: false })
  private brudne = true
  private raf = 0
  private ost = 0
  private odpisz: () => void
  private obs: ResizeObserver
  private wskazniki = new Map<number, PointerEvent>()
  private akcja: Akcja | null = null
  private ctx: CanvasRenderingContext2D
  private w = 1
  private h = 1
  private poprz: Stan | null = null
  private kursor: { x: number; y: number } | null = null
  private ciecie: Nakladka['ciecie'] = null
  private spokoj = matchMedia('(prefers-reduced-motion: reduce)').matches

  constructor(private el: HTMLElement, plotno: HTMLCanvasElement, private nakladka: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas: plotno, antialias: true, alpha: true })
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.toneMapping = THREE.NeutralToneMapping
    this.renderer.setClearColor(0, 0)
    const pm = new THREE.PMREMGenerator(this.renderer)
    this.scena.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture
    this.scena.environmentIntensity = 0.46
    this.ctx = nakladka.getContext('2d')!
    this.swiatlo.castShadow = true
    this.swiatlo.shadow.mapSize.set(2048, 2048)
    this.swiatlo.shadow.bias = -0.0004
    this.swiatlo.shadow.normalBias = 0.012
    this.swiatlo.shadow.radius = 5
    this.scena.add(this.czolowe, ...this.boczne, this.swiatlo, this.swiatlo.target, this.pokoj)
    for (let i = 0; i < 4; i++) { const g = new THREE.Group(); this.sciany.push(g); this.scena.add(g) }
    this.obs = new ResizeObserver(() => this.rozmiar())
    this.obs.observe(el)
    this.zdarzenia()
    this.odpisz = subskrybuj(() => this.synchronizuj())
    poZdjeciu(() => this.odswiez())
    document.fonts?.ready.then(() => this.odswiez())
    this.rozmiar()
    this.synchronizuj()
    this.dopasuj(false)
  }

  zniszcz() {
    cancelAnimationFrame(this.raf)
    clearTimeout(this.zegarChwytu)
    this.odpisz(); this.obs.disconnect()
    window.removeEventListener('keydown', this.klawisz)
    this.bryly.forEach((q) => zwolnij(q.b.grupa))
    this.renderer.dispose()
  }

  odswiez() {
    this.brudne = true
    if (!this.raf) { this.ost = performance.now(); this.raf = requestAnimationFrame(this.klatka) }
  }

  private rozmiar() {
    const r = this.el.getBoundingClientRect()
    if (!r.width || !r.height) return
    const zmiana = this.w / this.h - r.width / r.height
    this.w = r.width; this.h = r.height
    const dpr = Math.min(devicePixelRatio, 2)
    this.renderer.setPixelRatio(dpr)
    this.renderer.setSize(this.w, this.h, false)
    this.nakladka.width = this.w * dpr; this.nakladka.height = this.h * dpr
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    if (Math.abs(zmiana) > 0.02 && this.poprz) this.dopasuj(false)
    this.odswiez()
  }

  /* ---------- stan → scena ---------- */

  private synchronizuj() {
    const s = pobierz(), p = s.projekt
    if (!p || s.ekran === 'start') return
    const b = this.poprz
    this.budujPokoj(p)
    const zywe = new Set<string>()
    for (const m of p.moduly) {
      zywe.add(m.id)
      const { x, sciana, ...reszta } = m
      const klucz = JSON.stringify([reszta, profil(p, m), wneki(p, m), p.plyty, p.uslojenie, p.uchwyt, p.okucia, p.kategoria])
      let q = this.bryly.get(m.id)
      if (!q || q.klucz !== klucz) {
        const o = q?.o ?? 0
        if (q) { q.b.grupa.removeFromParent(); zwolnij(q.b.grupa) }
        q = { klucz, b: bryla(p, m), o }
        otworz(q.b, o)
        this.bryly.set(m.id, q)
        q.b.grupa.userData.modul = m.id
      }
      q.b.grupa.position.set(x * MM, m.y * MM, 0)
      if (q.b.grupa.parent !== this.sciany[sciana]) this.sciany[sciana].add(q.b.grupa)
      ustawDuchy(q.b, s.widok === 'rysunek' && this.maBycOtwarta(m.id, s))
    }
    for (const [id, q] of this.bryly) if (!zywe.has(id)) { q.b.grupa.removeFromParent(); zwolnij(q.b.grupa); this.bryly.delete(id) }
    if (!b || b.projekt !== p) {
      this.blaty.forEach(({ mesh }) => { mesh.removeFromParent(); mesh.geometry.dispose() })
      this.blaty = blaty(p).map((q) => { const m = siatkaBlatu(q); this.sciany[q.sciana].add(m); return { mesh: m, moduly: q.moduly } })
    }
    this.pokazSciane(s.widok === '3d' ? null : s.sciana)
    const obrot = this.sciany[s.sciana].rotation.y
    this.czolowe.visible = s.widok === 'rysunek' && s.sciana !== 0
    this.czolowe.intensity = s.sciana === WYSPA ? 2.2 : 0.8
    this.czolowe.position.set(Math.sin(obrot - 0.3), 0.6, Math.cos(obrot - 0.3))
    this.poprz = s
    const ciagnie = this.akcja?.typ === 'sciana'
    if (b && !ciagnie && (b.widok !== s.widok || b.sciana !== s.sciana || b.projekt?.uklad !== p.uklad || b.projekt?.sciany.join() !== p.sciany.join() || b.projekt?.wysokosc !== p.wysokosc || b.projekt?.wyspa?.obrot !== p.wyspa?.obrot || (s.widok === 'rysunek' && s.sciana === WYSPA && b.projekt?.wyspa !== p.wyspa))) this.dopasuj(true)
    if (b?.narzedzie !== s.narzedzie) { this.ciecie = null; this.podglad = null }
    this.el.style.cursor = s.widok === '3d' ? 'grab' : 'crosshair'
    this.odswiez()
  }

  /** W rysunku widać tylko szafki z danej ściany, razem z narożnymi, które na nią zachodzą. */
  private pokazSciane(i: number | null) {
    const p = pobierz().projekt!
    const widac = new Set(p.moduly.filter((m) => i === null || obszar(p, m, i)).map((m) => m.id))
    for (const [id, q] of this.bryly) q.b.grupa.visible = widac.has(id)
    for (const b of this.blaty) b.mesh.visible = b.moduly.some((id) => widac.has(id))
  }

  private maBycOtwarta(id: string, s: Stan) {
    return s.otwarte || (s.widok === 'rysunek' && (s.narzedzie === 'pion' || s.narzedzie === 'poziom')) || (s.modul === id && (s.zakladka === 'wnetrze' || s.zakladka === 'dodatki'))
  }

  private budujPokoj(p: Projekt) {
    const klucz = JSON.stringify([p.uklad, p.sciany, p.wysokosc, p.kolorSciany, p.kategoria, p.elementy, p.skosy, p.wyspa])
    if (klucz === this.kluczPokoju) return
    this.kluczPokoju = klucz
    zwolnij(this.pokoj); this.pokoj.clear()
    this.sciany.forEach((g, i) => ustawSciane(g, p, i))
    const H = p.wysokosc * MM, W = p.sciany[0] * MM, G = 0.12
    const mat = new THREE.MeshStandardMaterial({ color: p.kolorSciany, roughness: 0.95 })
    const w0 = rzutWyspy(p)
    const dlug = Math.max(p.uklad === 'prosta' ? 1.9 : 2.3, p.uklad === 'prosta' ? 0 : p.sciany[1] * MM, p.uklad === 'U' ? p.sciany[2] * MM : 0, w0 ? (w0.z + w0.d) * MM + 0.7 : 0) + (p.uklad === 'prosta' ? 0 : 0.2)
    for (const i of scianyPokoju(p)) {
      const L = p.sciany[i] * MM
      const g = new THREE.Group()
      ustawSciane(g, p, i)
      const lewo = i === 0 && p.uklad !== 'prosta' ? G : 0, prawo = i === 0 && p.uklad === 'U' ? G : 0
      const el = p.elementy.filter((e) => e.sciana === i)
      g.add(scianaZOtworami(mat, -lewo / MM, (L + prawo) / MM, (x) => sufit(p, i, Math.min(p.sciany[i], Math.max(0, x))), zalamania(p, i), G / MM, el.filter((e) => e.typ === 'okno' || e.typ === 'drzwi' || e.typ === 'przejscie')))
      for (const e of el) g.add(siatkaElementu(e.typ === 'komin' ? { ...e, h: Math.min(e.h, sufit(p, i, e.x), sufit(p, i, e.x + e.w)) } : e, mat, G / MM))
      // połać dachu jako półprzezroczysta płyta nad zabudową
      for (const s of p.skosy) if (s.sciana === i) {
const x = (d: number) => (s.strona === 'lewy' ? d : p.sciany[i] - d)
        const a = x(s.od), b = x(s.od + s.w), H = p.wysokosc
        g.add(wyciagnij(this.matSkosu, [[a, s.h], [b, H], [b, H + 40], [a, s.h + 40]], 0, 900))
        if (s.od > 0) g.add(wyciagnij(this.matSkosu, [[x(0), s.h], [a, s.h], [a, s.h + 40], [x(0), s.h + 40]], 0, 900))
      }
      g.userData.sciana = i
      this.pokoj.add(g)
    }
    const x0 = p.uklad === 'prosta' ? 0 : -G, x1 = W + (p.uklad === 'U' ? G : 0)
    const podl = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.05, dlug + G), new THREE.MeshStandardMaterial({ color: '#b9b6b0', roughness: 0.8 }))
    podl.position.set((x0 + x1) / 2, -0.0255, dlug / 2 - G / 2)
    podl.receiveShadow = true
    this.pokoj.add(podl)
    const c = new THREE.Vector3(W / 2, H * 0.4, 0.8)
    const R = Math.max(W, dlug, H) * 0.85 + 0.6
    this.swiatlo.target.position.copy(c)
    this.swiatlo.position.copy(c).add(new THREE.Vector3(p.uklad === 'L' ? 1.05 : p.uklad === 'U' ? 0.1 : -0.42, 0.95, p.uklad === 'L' ? 1.05 : 1.25).multiplyScalar(R * 1.6))
    this.swiatlo.intensity = p.uklad === 'L' ? 2.1 : 1.6
    this.boczne.forEach((l) => (l.visible = p.uklad === 'U'))
    const sc = this.swiatlo.shadow.camera
    sc.left = sc.bottom = -R; sc.right = sc.top = R; sc.near = 0.1; sc.far = R * 5
    sc.updateProjectionMatrix()
  }

  /* ---------- kamera ---------- */

  private kadr(widok: Stan['widok'], w: number, h: number): Kamera {
    const s = pobierz(), p = s.projekt!
    const asp = w / h
    const H = (widok === 'rysunek' ? wysokoscSciany(p, s.sciana) : p.wysokosc) * MM, W = p.sciany[widok === 'rysunek' ? s.sciana : 0] * MM
    if (widok === 'rysunek') {
      const mx = w < 600 ? 60 : 96, mg = 72, md = 136
      const zakres = Math.max(H / Math.max(0.3, 1 - (mg + md) / h), W / asp / Math.max(0.3, 1 - (2 * mx) / w))
      const g = this.sciany[s.sciana]
      const c = new THREE.Vector3(W / 2, H / 2 - ((md - mg) / 2 / h) * zakres, 0).applyEuler(g.rotation).add(g.position)
      return { x: c.x, y: c.y, z: c.z, az: g.rotation.y, el: 0, fov: 2, zakres }
    }
    const wys = rzutWyspy(p)
    const bok = wys ? Math.max((wys.z + wys.d) * MM, p.uklad === 'prosta' ? 0 : p.sciany[1] * MM) : p.uklad === 'prosta' ? 0.6 : Math.max(p.sciany[1], p.uklad === 'U' ? p.sciany[2] : 0) * MM
    const az = p.uklad === 'L' ? 0.62 : p.uklad === 'U' ? 0.02 : -0.42
    const szer = W * Math.cos(az) + bok * Math.abs(Math.sin(az))
    const zakres = Math.max((H + bok * 0.4) * 1.24, (szer * 1.32) / asp)
    return { x: W / 2, y: H * (p.uklad === 'prosta' ? 0.38 : 0.34), z: bok * 0.32, az, el: p.uklad === 'U' ? 0.48 : wys ? 0.42 : 0.2, fov: 30, zakres }
  }

  dopasuj(animuj = true) {
    const s = pobierz()
    if (!s.projekt) return
    this.cel = this.kadr(s.widok, this.w, this.h)
    // najkrótsza droga obrotu
    while (this.cel.az - this.k.az > Math.PI) this.k.az += 2 * Math.PI
    while (this.k.az - this.cel.az > Math.PI) this.k.az -= 2 * Math.PI
    if (!animuj || this.spokoj) this.k = { ...this.cel }
    this.odswiez()
  }

  zbliz(f: number) { this.cel.zakres = Math.min(14, Math.max(0.35, this.cel.zakres * f)); this.odswiez() }

  private ustawKamere(wszystkie = pobierz().widok === '3d') {
    const k = this.k
    const dl = k.zakres / 2 / Math.tan((k.fov * Math.PI) / 360)
    const kier = new THREE.Vector3(Math.sin(k.az) * Math.cos(k.el), Math.sin(k.el), Math.cos(k.az) * Math.cos(k.el))
    this.kam.position.set(k.x, k.y, k.z).addScaledVector(kier, dl)
    this.kam.fov = k.fov; this.kam.aspect = this.w / this.h
    this.kam.near = Math.max(0.05, dl - 9); this.kam.far = dl + 12
    this.kam.lookAt(k.x, k.y, k.z)
    this.kam.updateProjectionMatrix(); this.kam.updateMatrixWorld()
    for (const g of this.pokoj.children) if (g.userData.sciana !== undefined) {
      const n = new THREE.Vector3(0, 0, 1).applyEuler(g.rotation)
      g.visible = n.dot(this.kam.position.clone().sub(g.position)) > 0 && (wszystkie || g.userData.sciana === pobierz().sciana)
    }
  }

  private klatka = (t: number) => {
    this.raf = 0
    const dt = Math.min(0.05, (t - this.ost) / 1000)
    this.ost = t
    const s = pobierz()
    let dalej = false
    const f = 1 - Math.exp(-dt * 9)
    for (const q of Object.keys(this.k) as (keyof Kamera)[]) {
      const d = this.cel[q] - this.k[q]
      if (Math.abs(d) > 0.0008 * Math.max(1, Math.abs(this.cel[q]))) { this.k[q] += d * f; dalej = true } else this.k[q] = this.cel[q]
    }
    for (const [id, q] of this.bryly) {
      const cel = s.widok === '3d' && this.maBycOtwarta(id, s) ? 1 : 0
      if (q.o !== cel) {
        const krok = this.spokoj ? 1 : dt / 0.9
        q.o = cel > q.o ? Math.min(cel, q.o + krok) : Math.max(cel, q.o - krok)
        otworz(q.b, q.o); dalej = true
      }
    }
    if (this.brudne || dalej) {
      this.brudne = false
      this.ustawKamere()
      this.renderer.render(this.scena, this.kam)
      this.rysujNakladke(s)
    }
    if (dalej) this.raf = requestAnimationFrame(this.klatka)
  }

  /** Obraz projektu do podsumowania: zamknięty albo otwarty, niezależnie od bieżącego widoku. */
  zrzut(W: number, H: number, otwarte: boolean): string {
    const k = this.k, w = this.w, h = this.h
    this.w = W; this.h = H
    this.k = this.kadr('3d', W, H)
    this.pokazSciane(null)
    for (const q of this.bryly.values()) { ustawDuchy(q.b, false); otworz(q.b, otwarte ? 1 : 0) }
    this.renderer.setPixelRatio(1); this.renderer.setSize(W, H, false)
    this.ustawKamere(true)
    this.renderer.render(this.scena, this.kam)
    const c = document.createElement('canvas'); c.width = W; c.height = H
    const g = c.getContext('2d')!
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H)
    g.drawImage(this.renderer.domElement, 0, 0)
    this.k = k; this.w = w; this.h = h
    for (const q of this.bryly.values()) otworz(q.b, q.o)
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); this.renderer.setSize(w, h, false)
    this.synchronizuj()
    return c.toDataURL('image/jpeg', 0.88)
  }

  /* ---------- nakładka ---------- */

  private rzut = (sciana: number, x: number, y: number, z = 0): [number, number] => {
    const v = new THREE.Vector3(x * MM, y * MM, z * MM)
    const g = this.sciany[sciana]
    v.applyEuler(g.rotation).add(g.position).project(this.kam)
    return [((v.x + 1) / 2) * this.w, ((1 - v.y) / 2) * this.h]
  }

  private rysujNakladke(s: Stan) {
    const spokojnie = Math.abs(this.k.fov - this.cel.fov) < 0.6 && Math.abs(this.k.az - this.cel.az) < 0.02
    rysujNakladke(this.ctx, {
      w: this.w, h: this.h, stan: s, rzut: this.rzut, widoczna: s.widok === '3d' || spokojnie,
      rysowany: this.akcja?.typ === 'rysuj' ? this.akcja.r : this.podglad?.r ?? null, podniesione: this.podniesione, ciagnieSkos: this.akcja?.typ === 'skos' ? this.akcja : null, ciagnieSciane: this.akcja?.typ === 'sciana' ? this.akcja.i : null,
      kursor: s.widok === 'rysunek' ? this.kursor : null, ciecie: this.ciecie, otwarcie: s.modul ? this.bryly.get(s.modul)?.o ?? 0 : 0,
    })
  }

  /* ---------- wskaźnik ---------- */

  private promien(e: { clientX: number; clientY: number }) {
    const r = this.el.getBoundingClientRect()
    const rc = new THREE.Raycaster()
    rc.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.kam)
    return rc
  }
  /** Punkt na płaszczyźnie ściany, w mm. */
  private naScianie(e: { clientX: number; clientY: number }, sciana = pobierz().sciana, odSciany = 0) {
    const g = this.sciany[sciana]
    const n = new THREE.Vector3(0, 0, 1).applyEuler(g.rotation)
    const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(n, g.position.clone().addScaledVector(n, odSciany * MM))
    const v = this.promien(e).ray.intersectPlane(pl, new THREE.Vector3())
    if (!v) return null
    g.worldToLocal(v)
    return { x: v.x / MM, y: v.y / MM }
  }
  /** Ile milimetrów przypada na piksel w widoku rysunku. */
  private mmPx() { return (this.k.zakres * 1000) / this.h }

  private trafiony(e: PointerEvent): { m: Modul; x: number; y: number } | null {
    const s = pobierz(), p = s.projekt!
    if (s.widok === 'rysunek') {
      const q = this.naScianie(e)
      if (!q) return null
      for (const m of p.moduly) {
        const o = obszar(p, m, s.sciana)
        if (o && q.x >= o.x && q.x <= o.x + o.w && q.y >= m.y && q.y <= m.y + m.h) return { m, x: m.rog ? m.w / 2 : q.x - m.x, y: q.y - m.y }
      }
      return null
    }
    const rc = this.promien(e)
    const t = rc.intersectObjects([...this.bryly.values()].map((q) => q.b.grupa), true)[0]
    if (!t) return null
    let o: THREE.Object3D | null = t.object
    while (o && !o.userData.modul) o = o.parent
    const m = p.moduly.find((a) => a.id === o?.userData.modul)
    if (!m) return null
    // punkt liczony na płaszczyźnie frontu, żeby otwarte drzwi nie myliły komór
    const pkt = o!.worldToLocal(t.point.clone())
    return { m, x: m.rog ? m.w / 2 : pkt.x / MM, y: pkt.y / MM }
  }
  private trafionyElement(e: PointerEvent): ElementSciany | null {
    const s = pobierz(), p = s.projekt!
    if (s.widok === 'rysunek') {
      const q = this.naScianie(e)
      return (q && p.elementy.find((a) => a.sciana === s.sciana && q.x >= a.x && q.x <= a.x + a.w && q.y >= a.y && q.y <= a.y + a.h)) || null
    }
    let o: THREE.Object3D | null = this.promien(e).intersectObjects(this.pokoj.children.filter((g) => g.visible), true)[0]?.object ?? null
    while (o && !o.userData.element) o = o.parent
    return p.elementy.find((a) => a.id === o?.userData.element) ?? null
  }
  /** Zaznaczona szafka albo element ściany jako prostokąt na bieżącej ścianie. */
  private zaznaczony() {
    const s = pobierz(), p = s.projekt!
    const m = p.moduly.find((q) => q.id === s.modul), e = p.elementy.find((q) => q.id === s.element)
    if (m) { const o = obszar(p, m, s.sciana); return o ? { id: m.id, x: o.x, y: m.y, w: o.w, h: m.h, m } : null }
    return e && e.sciana === s.sciana ? { id: e.id, x: e.x, y: e.y, w: e.w, h: e.h, e } : null
  }
  /** Uchwyt do zmiany szerokości ściany, długości wyspy albo wysokości pomieszczenia. */
  private uchwytSciany(e: PointerEvent): number | null {
    const s = pobierz(), p = s.projekt!
    if (s.widok !== 'rysunek' || s.narzedzie !== 'szafka') return null
    const q = this.naScianie(e)
    if (!q) return null
    const tol = (e.pointerType === 'touch' ? 24 : 14) * this.mmPx(), W = p.sciany[s.sciana]
    if (Math.abs(q.x - (s.sciana === 1 ? 0 : W)) < tol && Math.abs(q.y - wysokoscSciany(p, s.sciana) / 2) < tol * 1.6) return s.sciana
    if (s.sciana !== WYSPA && Math.abs(q.y - p.wysokosc) < tol && Math.abs(q.x - W / 2) < tol * 1.6) return WYSOKOSC
    return null
  }

  /** Co na skosie jest pod kursorem: końce, środek do przesuwania, sama linia albo krzyżyk. */
  private uchwytSkosu(e: PointerEvent): { nr: number; co: UchwytSkosu | 'usun' } | null {
    const s = pobierz(), p = s.projekt!
    if (!skosyDoEdycji(s)) return null
    const r = this.el.getBoundingClientRect(), tol = e.pointerType === 'touch' ? 24 : 15
    const mx = e.clientX - r.left, my = e.clientY - r.top
    const widoczne = [...p.skosy.entries()].filter(([, k]) => s.widok === '3d' || k.sciana === s.sciana).map(([nr, k]) => {
      const u = koncowkiSkosu(p, k)
      return { nr, h: this.rzut(k.sciana, ...u.h), w: this.rzut(k.sciana, ...u.w), x: this.rzut(k.sciana, ...u.x) }
    })
    for (const q of widoczne) {
      if (Math.hypot(mx - q.x[0] - KRZYZYK[0], my - q.x[1] - KRZYZYK[1]) < tol) return { nr: q.nr, co: 'usun' }
      for (const co of ['h', 'w', 'x'] as const) if (Math.hypot(mx - q[co][0], my - q[co][1]) < (co === 'x' ? tol + 5 : tol)) return { nr: q.nr, co }
    }
    // linia też się łapie, o ile kursor nie stoi na szafce
    for (const q of widoczne) {
      const dx = q.w[0] - q.h[0], dy = q.w[1] - q.h[1], t = ((mx - q.h[0]) * dx + (my - q.h[1]) * dy) / (dx * dx + dy * dy)
      if (t > 0 && t < 1 && Math.hypot(mx - q.h[0] - t * dx, my - q.h[1] - t * dy) < 8 && !this.trafiony(e)) return { nr: q.nr, co: 'x' }
    }
    return null
  }

  /** Co w 3D leży pod kursorem i da się przesunąć. */
  private doChwycenia = (e: PointerEvent): string | null => this.trafiony(e)?.m.id ?? this.trafionyElement(e)?.id ?? null

  /** Zaczyna przesuwanie w 3D od punktu, w którym kursor dotknął bryły. */
  private chwyc(e: PointerEvent, id: string) {
    const s = pobierz(), p = s.projekt!
    const m = p.moduly.find((q) => q.id === id), el = p.elementy.find((q) => q.id === id)
    const o = m ?? el
    if (!o) return
    const cele = m ? [...this.bryly.values()].map((q) => q.b.grupa) : this.pokoj.children.filter((g) => g.visible)
    const pkt = this.promien(e).intersectObjects(cele, true)[0]?.point
    if (!pkt) return
    if (m) ustaw({ modul: m.id, element: null, komora: s.modul === m.id ? s.komora : null, sciana: m.sciana })
    else ustaw({ element: id, modul: null, komora: null, sciana: o.sciana, zakladka: 'uklad' })
    if (m?.sciana === WYSPA) this.akcja = { typ: 'wyspa', dx: pkt.x / MM - p.wyspa!.x, dz: pkt.z / MM - p.wyspa!.z, wys: pkt.y, przed: p, ruszone: false }
    else {
      const l = this.sciany[o.sciana].worldToLocal(pkt.clone())
      this.akcja = { typ: 'przenies', id, dx: l.x / MM - o.x, dy: l.y / MM - o.y, przed: p, ruszone: false, x: e.clientX, y: e.clientY, pz: l.z / MM }
    }
    this.podniesione = true
    this.el.style.cursor = 'move'
    this.odswiez()
  }

  private komoraW(m: Modul, x: number, y: number) {
    const ks = polozenia(pobierz().projekt!, m)
    return ks.find((q) => x >= q.fx0 && x <= q.fx1 && y >= q.fy0 && y <= q.fy1) ?? ks.find((q) => x >= q.fx0 && x <= q.fx1) ?? ks[0]
  }

  private uchwytPod(e: PointerEvent): { id: string; u: Uchwyt } | null {
    const s = pobierz()
    const m = this.zaznaczony()
    if (!m || s.widok !== 'rysunek' || s.narzedzie !== 'szafka') return null
    const q = this.naScianie(e)
    if (!q) return null
    const tol = (e.pointerType === 'touch' ? 18 : 8) * this.mmPx()
    // wewnątrz szafki łapie cała krawędź, na zewnątrz tylko okolica kwadracika, żeby dało się rysować tuż obok
    const srX = m.x + m.w / 2, srY = m.y + m.h / 2
    const wX = q.x > m.x && q.x < m.x + m.w, wY = q.y > m.y && q.y < m.y + m.h
    const przyX = Math.abs(q.x - srX) < tol * 1.6, przyY = Math.abs(q.y - srY) < tol * 1.6
    const pion = (d: number) => (d >= 0 ? wY && d < tol : przyY && -d < tol), poziom = (d: number) => (d >= 0 ? wX && d < tol : przyX && -d < tol)
    // ramię narożnej ciągnie się tylko od wolnej strony
    const prz = m.m?.rog ? (m.x > 1 ? 'l' : 'p') : null
    if (prz !== 'p' && pion(q.x - m.x)) return { id: m.id, u: 'l' }
    if (prz !== 'l' && pion(m.x + m.w - q.x)) return { id: m.id, u: 'p' }
    if (poziom(m.y + m.h - q.y)) return { id: m.id, u: 'g' }
    if (m.y > 1 && poziom(q.y - m.y)) return { id: m.id, u: 'd' }
    return null
  }

  private zdarzenia() {
    const el = this.el
    el.addEventListener('contextmenu', (e) => e.preventDefault())
    el.addEventListener('wheel', (e) => { e.preventDefault(); this.zbliz(Math.exp(e.deltaY * 0.0012)) }, { passive: false })
    el.addEventListener('pointerdown', (e) => this.dol(e))
    el.addEventListener('pointermove', (e) => this.ruch(e))
    el.addEventListener('pointerup', (e) => this.gora(e))
    el.addEventListener('pointercancel', (e) => { this.wskazniki.delete(e.pointerId); clearTimeout(this.zegarChwytu); this.podniesione = false; const a = this.akcja; if (a && 'przed' in a && a.ruszone) punktHistorii(a.przed); this.akcja = null; this.odswiez() })
    el.addEventListener('pointerleave', () => { this.kursor = null; this.ciecie = null; this.podglad = null; this.odswiez() })
    window.addEventListener('keydown', this.klawisz)
  }

  private dol(e: PointerEvent) {
    const s = pobierz(), p = s.projekt
    if (!p) return
    ;(document.activeElement as HTMLElement | null)?.blur?.()
    this.el.setPointerCapture(e.pointerId)
    this.wskazniki.set(e.pointerId, e)
    if (this.wskazniki.size === 2) {
      const [a, b] = [...this.wskazniki.values()]
      this.akcja = { typ: 'szczypta', d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 }
      return
    }
    if (e.button !== 0) { this.akcja = { typ: 'przesun', x: e.clientX, y: e.clientY, ruszone: false, klik: false }; return }
    const sk = this.uchwytSkosu(e)
    if (sk?.co === 'usun') { usunSkos(p.skosy[sk.nr]); return }
    if (sk) { this.akcja = { typ: 'skos', nr: sk.nr, co: sk.co, x0: this.naScianie(e, p.skosy[sk.nr].sciana)?.x ?? 0, przed: p, ruszone: false, odmowa: false, opis: '' }; this.odswiez(); return }
    if (s.widok === '3d') {
      const akcja: Akcja = { typ: 'orbita', x: e.clientX, y: e.clientY, ruszone: false, klik: true }
      this.akcja = akcja
      this.el.style.cursor = 'grabbing'
      // przytrzymanie podnosi szafkę, szybki ruch obraca widok
      const c = this.doChwycenia(e)
      clearTimeout(this.zegarChwytu)
      if (c) this.zegarChwytu = window.setTimeout(() => { if (this.akcja === akcja && !akcja.ruszone) this.chwyc(e, c) }, 260)
      return
    }
    if (s.narzedzie === 'rog') { this.planujRog(e); this.wstawRog(); return }
    if (s.narzedzie !== 'szafka') { this.planujCiecie(e); this.tnij(); return }
    const sc = this.uchwytSciany(e)
    if (sc !== null) { this.akcja = { typ: 'sciana', i: sc, przed: p, ruszone: false, odmowa: false }; return }
    const u = this.uchwytPod(e)
    if (u) { this.akcja = { typ: 'rozmiar', ...u, przed: p, ruszone: false }; return }
    const q = this.naScianie(e)
    if (!q) return
    // zaznaczony komin da się chwycić także wtedy, gdy jest schowany za szafką
    const schowany = p.elementy.find((a) => a.id === s.element && a.sciana === s.sciana && q.x >= a.x && q.x <= a.x + a.w && q.y >= a.y && q.y <= a.y + a.h)
    const t = schowany ? null : this.trafiony(e)
    if (t) {
      const k = this.komoraW(t.m, t.x, t.y)
      ustaw({ modul: t.m.id, element: null, komora: k.komora.id })
      this.akcja = { typ: 'przenies', id: t.m.id, dx: q.x - t.m.x, dy: q.y - t.m.y, przed: p, ruszone: false, x: e.clientX, y: e.clientY, pz: 0 }
      return
    }
    const el = schowany ?? this.trafionyElement(e)
    if (el) {
      ustaw({ element: el.id, modul: null, komora: null, zakladka: 'uklad' })
      this.akcja = { typ: 'przenies', id: el.id, dx: q.x - el.x, dy: q.y - el.y, przed: p, ruszone: false, x: e.clientX, y: e.clientY, pz: 0 }
      return
    }
    if (s.modul || s.element) ustaw({ modul: null, element: null, komora: null })
    if (q.x < -60 || q.x > p.sciany[s.sciana] + 60 || q.y < -120 || q.y > wysokoscSciany(p, s.sciana) + 60) return
    const zas = 12 * this.mmPx()
    this.el.dataset.rysuje = '1'
    this.akcja = { typ: 'rysuj', x0: przyciagnij(q.x, celeX(p, s.sciana), zas), y0: Math.max(0, przyciagnij(q.y, celeY(p, s.sciana), q.y < 250 ? 260 : zas)), r: null }
  }

  private ruch(e: PointerEvent) {
    const s = pobierz(), p = s.projekt
    if (!p) return
    const a = this.akcja
    if (this.wskazniki.has(e.pointerId)) this.wskazniki.set(e.pointerId, e)
    const q = s.widok === 'rysunek' ? this.naScianie(e) : null
    this.kursor = q
    if (!a) {
      if (s.widok === 'rysunek') {
        if (s.narzedzie === 'rog') this.planujRog(e)
        else if (s.narzedzie !== 'szafka') this.planujCiecie(e)
        else {
          const u = this.uchwytPod(e), sc = this.uchwytSciany(e), sk = this.uchwytSkosu(e)
          this.el.style.cursor = sk ? (sk.co === 'usun' ? 'pointer' : sk.co === 'h' ? 'ns-resize' : 'ew-resize') : sc !== null ? (sc === WYSOKOSC ? 'ns-resize' : 'ew-resize') : u ? (u.u === 'l' || u.u === 'p' ? 'ew-resize' : 'ns-resize') : this.trafiony(e) || this.trafionyElement(e) ? 'move' : 'crosshair'
        }
        this.odswiez()
      } else if (e.pointerType !== 'touch') this.el.style.cursor = this.uchwytSkosu(e) ? 'pointer' : 'grab'
      return
    }
    if (a.typ === 'szczypta') {
      const [b, c] = [...this.wskazniki.values()]
      if (!c) return
      const d = Math.hypot(b.clientX - c.clientX, b.clientY - c.clientY), x = (b.clientX + c.clientX) / 2, y = (b.clientY + c.clientY) / 2
      this.k.zakres = this.cel.zakres = Math.min(14, Math.max(0.35, (this.cel.zakres * a.d) / d))
      this.przesunKamere(x - a.x, y - a.y)
      a.d = d; a.x = x; a.y = y
      return
    }
    if (a.typ === 'orbita' || a.typ === 'przesun') {
      const dx = e.clientX - a.x, dy = e.clientY - a.y
      if (!a.ruszone && Math.hypot(dx, dy) < 5) return
      a.ruszone = true; a.x = e.clientX; a.y = e.clientY
      if (a.typ === 'przesun') { this.przesunKamere(dx, dy); return }
      const gr: [number, number] = p.wyspa ? [-3.1, 3.1] : p.uklad === 'prosta' ? [-1.35, 1.35] : p.uklad === 'L' ? [-0.35, 1.9] : [-1.1, 1.1]
      this.cel.az = this.k.az = Math.min(gr[1], Math.max(gr[0], this.cel.az - dx * 0.006))
      this.cel.el = this.k.el = Math.min(1.35, Math.max(-0.02, this.cel.el + dy * 0.005))
      this.odswiez()
      return
    }
    if (a.typ === 'skos') {
      const k = a.przed.skosy[a.nr], l = this.naScianie(e, k.sciana)
      if (!l) return
      const W = a.przed.sciany[k.sciana]
      const d = k.strona === 'lewy' ? l.x : W - l.x, dx = k.strona === 'lewy' ? l.x - a.x0 : a.x0 - l.x
      const z = a.co === 'x' ? przesunSkos(a.przed, k, dx)
        : a.co === 'h' ? { h: Math.round(Math.min(p.wysokosc - 100, Math.max(300, l.y)) / 10) * 10, w: k.w, od: k.od }
          : { h: k.h, w: Math.round(Math.min(W - k.od, Math.max(200, d - k.od)) / 10) * 10, od: k.od }
      const pr = structuredClone(a.przed)
      const zmiany = skosZDopasowaniem(pr, k, z)
      a.odmowa = !zmiany
      if (!zmiany) return
      // kolejność skosów musi zostać, bo uchwyt pamięta numer
      const nowy = pr.skosy.pop()!
      pr.skosy.splice(a.nr, 0, nowy)
      a.opis = opisDopasowania(zmiany)
      a.ruszone = true
      ustaw({ projekt: pr })
      return
    }
    if (a.typ === 'wyspa') {
      const v = this.promien(e).ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -a.wys), new THREE.Vector3())
      if (!v) return
      const x = Math.round((v.x / MM - a.dx) / 10) * 10, z = Math.round((v.z / MM - a.dz) / 10) * 10
      const akt = p.wyspa!
      for (const [xx, zz] of [[x, z], [x, akt.z], [akt.x, z]]) {
        if (xx === akt.x && zz === akt.z) continue
        const w = { ...akt, x: xx, z: zz }
        const r = { ...p, wyspa: w }
        const s = rzutWyspy(r)!
        if (s.x < -1 || s.x + s.w > p.sciany[0] + 1 || s.z + s.d > 7000 || !wyspaPasuje(r)) continue
        a.ruszone = true
        zmien((pp) => { pp.wyspa = w }, true)
        break
      }
      return
    }
    if (a.typ === 'przenies') { this.przenies(e, a); return }
    if (!q) return
    const zas = 12 * this.mmPx()
    if (a.typ === 'rysuj') {
      const W = p.sciany[s.sciana]
      const x1 = Math.min(W, Math.max(0, przyciagnij(q.x, celeX(p, s.sciana), zas)))
      const y1 = Math.min(wysokoscSciany(p, s.sciana), Math.max(0, przyciagnij(q.y, celeY(p, s.sciana), zas)))
      const x0 = Math.min(W, Math.max(0, a.x0))
      let r: Prost = { x: Math.min(x0, x1), y: Math.min(a.y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - a.y0) }
      // rysowany prostokąt zatrzymuje się na sąsiednich szafkach
      for (const o of przeszkody(p, s.sciana)) if (r.y < o.y + o.h - 1 && o.y < r.y + r.h - 1 && r.x < o.x + o.w - 1 && o.x < r.x + r.w - 1) {
        if (x1 > x0 && o.x >= x0 - 1) r = { ...r, w: Math.max(0, o.x - r.x) }
        else if (x1 < x0 && o.x + o.w <= x0 + 1) r = { ...r, x: o.x + o.w, w: Math.max(0, x0 - o.x - o.w) }
        else r = { ...r, w: 0 }
      }
      a.r = r.w > 20 && r.h > 20 ? r : null
      this.odswiez()
    } else if (a.typ === 'rozmiar') {
      const mod = a.przed.moduly.find((m) => m.id === a.id)
      const m0 = (mod ?? a.przed.elementy.find((m) => m.id === a.id))!
      const { minW, minH } = mod ? granice(a.przed, mod) : { minW: 150, minH: 150 }
      let { x, y, w, h } = m0
      const ob = mod && obszar(a.przed, mod, s.sciana)
      if (ob) { x = ob.x; w = ob.w }
      if (a.u === 'p') w = Math.max(minW, przyciagnij(q.x, celeX(a.przed, s.sciana, a.id), zas) - x)
      if (a.u === 'l') { const pr = x + w; x = Math.min(pr - minW, przyciagnij(q.x, celeX(a.przed, s.sciana, a.id), zas)); w = pr - x }
      if (a.u === 'g') h = Math.max(minH, przyciagnij(q.y, celeY(a.przed, s.sciana, a.id), zas) - y)
      if (a.u === 'd') { const gr = y + h; y = Math.max(0, Math.min(gr - minH, przyciagnij(q.y, celeY(a.przed, s.sciana, a.id), zas))); h = gr - y }
      let m: Modul | undefined
      if (mod) {
        m = structuredClone(mod)
        Object.assign(m, { y, h })
        if (m.rog && s.sciana !== 0) m.rog.w2 = w
        else m.w = w
        if (m.rog) dosunRogi({ ...a.przed, moduly: [m] })
        else m.x = x
        if (kolidujeModul(a.przed, m)) return
      } else if (koliduje(a.przed, s.sciana, { x, y, w, h }, a.id, Math.max(2, m0.d))) return
      a.ruszone = true
      zmien((pp) => {
        if (!m) { Object.assign(pp.elementy.find((b) => b.id === a.id)!, { x, y, w, h }); return }
        przelicz(pp, m)
        pp.moduly[pp.moduly.findIndex((b) => b.id === a.id)] = m
      }, true)
    } else if (a.typ === 'sciana') {
      // lewa ściana rośnie od strony przeciwnej do rogu
      const surowa = a.i === WYSOKOSC ? q.y : a.i === 1 ? p.sciany[1] - q.x : q.x
      const v = Math.round(Math.min(a.i === WYSOKOSC ? 4000 : a.i === WYSPA ? 4000 : 8000, Math.max(a.i === WYSOKOSC ? 1800 : a.i === WYSPA ? 600 : 800, surowa)) / 10) * 10
      if (v === (a.i === WYSOKOSC ? p.wysokosc : p.sciany[a.i])) return
      const pr = structuredClone(a.przed)
      a.odmowa = !zmienSciane(pr, a.i, v)
      if (a.odmowa) return
      a.ruszone = true
      ustaw({ projekt: pr })
    }
  }

  /** Przesuwa szafkę, okno, komin… po ścianie. W 3D może też przejść na inną ścianę. */
  private przenies(e: PointerEvent, a: Extract<Akcja, { typ: 'przenies' }>) {
    const s = pobierz(), p = s.projekt!
    if (!a.ruszone && Math.hypot(e.clientX - a.x, e.clientY - a.y) < 5) return
    const mod = a.przed.moduly.find((m) => m.id === a.id), el = a.przed.elementy.find((m) => m.id === a.id)
    const m0 = (mod ?? el)!
    const akt = (mod ? p.moduly : p.elementy).find((m) => m.id === a.id)!
    const w3d = s.widok === '3d'
    let sciana = w3d ? akt.sciana : s.sciana
    let q = this.naScianie(e, sciana, a.pz)
    if (w3d && !mod?.rog) {
      // kursor wyjechał poza ścianę: sprawdź, czy nie wskazuje innej
      const trafia = (i: number, zapas: number) => { const v = this.naScianie(e, i, a.pz); return v && v.x >= -zapas && v.x <= p.sciany[i] + zapas && v.y > -400 && v.y < p.wysokosc + 400 ? v : null }
      if (!trafia(sciana, 150)) for (const i of scianyPokoju(p)) if (i !== sciana) { const v = trafia(i, 0); if (v) { sciana = i; q = v; break } }
    }
    if (!q) return
    const zas = 12 * this.mmPx(), W = p.sciany[sciana]
    const gl = mod ? pelnaGlebokosc(mod) : Math.max(2, m0.d)
    const cx = celeX(a.przed, sciana, a.id), cy = celeY(a.przed, sciana, a.id)
    const x = przyciagnij(q.x - a.dx, [...cx, ...cx.map((c) => c - m0.w)], zas)
    const y = Math.max(0, przyciagnij(q.y - a.dy, [...cy, ...cy.map((c) => c - m0.h)], zas * 1.5))
    const wolne = (xx: number, yy: number) => mod ? !kolidujeModul(a.przed, { ...mod, sciana, x: xx, y: yy }) : elementPasuje(a.przed, { ...el!, sciana, x: xx, y: yy })
    // narożna nie rusza się z rogu, drzwi i komin z podłogi, a w 3D stojąca szafka też na niej zostaje
    const stoi = el ? el.typ === 'drzwi' || el.typ === 'przejscie' || el.typ === 'komin' : w3d && mod!.y < 1
    const gx = mod?.rog ? mod.x : Math.min(W - m0.w, Math.max(0, x)), gy = stoi ? 0 : Math.min(wysokoscSciany(p, sciana) - m0.h, y)
    const ta = sciana === akt.sciana
    let cel: [number, number] | null = null
    for (const yy of ta ? [gy, akt.y] : [gy, m0.y]) {
      const xx = mod?.rog ? (wolne(gx, yy) ? gx : null) : najblizszeWolne(a.przed, sciana, gx, m0.w, a.id, gl, (v) => wolne(v, yy))
      if (xx !== null) { cel = [xx, yy]; break }
    }
    if (!cel || (ta && cel[0] === akt.x && cel[1] === akt.y)) return
    a.ruszone = true
    const c = cel
    zmien((pp) => {
      const m = (mod ? pp.moduly : pp.elementy).find((b) => b.id === a.id)!
      m.sciana = sciana; m.x = c[0]; m.y = c[1]
      if (pp.skosy.length && 'sekcje' in m) przelicz(pp, m)
    }, true, ta ? {} : { sciana })
  }

  private gora(e: PointerEvent) {
    clearTimeout(this.zegarChwytu)
    this.podniesione = false
    this.wskazniki.delete(e.pointerId)
    const a = this.akcja, s = pobierz()
    delete this.el.dataset.rysuje
    this.akcja = this.wskazniki.size ? this.akcja : null
    if (s.widok === '3d') this.el.style.cursor = 'grab'
    if (!a) return
    if (a.typ === 'orbita' && a.klik && !a.ruszone) {
      const t = this.trafiony(e)
      const el = t ? null : this.trafionyElement(e)
      if (el) ustaw({ element: el.id, modul: null, komora: null, sciana: el.sciana, zakladka: 'uklad' })
      else ustaw(t ? { element: null, modul: t.m.id, komora: this.komoraW(t.m, t.x, t.y).komora.id, sciana: t.m.sciana } : { modul: null, element: null, komora: null })
    }
    if (a.typ === 'sciana') {
      if (a.odmowa) powiedz('Dalej się nie da, bo meble, okna lub drzwi nie zmieszczą się na ścianie. Najpierw je przesuń albo zwęź.')
      this.dopasuj()
    }
    if (a.typ === 'skos') powiedzSkos(a)
    if ((a.typ === 'przenies' || a.typ === 'rozmiar' || a.typ === 'sciana' || a.typ === 'skos' || a.typ === 'wyspa') && a.ruszone) punktHistorii(a.przed)
    if (a.typ === 'rysuj' && a.r) {
      const r = a.r
      if (r.w < 150 || r.h < 150) powiedz('Za mała szafka. Narysuj prostokąt co najmniej 15 × 15 cm.')
      else {
        let id = '', blad = ''
        zmien((p) => {
          if (koliduje(p, s.sciana, r)) return false
          const ms = narysowane(p, s.sciana, r)
          if ('tekst' in ms) { blad = ms.tekst; return false }
          id = ms[0].id
          for (const m of ms) p.moduly.push(m)
          if (ms.some((m) => kolidujeModul(p, m))) { blad = 'W tym miejscu szafka się nie mieści.'; id = ''; return false }
        })
        if (blad) powiedz(blad)
        if (id) ustaw({ modul: id, element: null, komora: null })
      }
    }
    this.odswiez()
  }

  /** Podgląd szafki narożnej w rogu najbliższym kursora. */
  private planujRog(e: PointerEvent) {
    const s = pobierz(), p = s.projekt!
    const q = this.naScianie(e)
    this.podglad = null
    if (!q) return
    const W = p.sciany[s.sciana]
    const rogi = ([[false, q.x], [true, W - q.x]] as [boolean, number][]).sort((a, b) => a[1] - b[1])
    for (const [prawa] of rogi) {
      const strona = stronaRogu(s.sciana, prawa)
      if (!strona || !rogiProjektu(p).includes(strona)) continue
      const war = wariantyRogu(p)
      const wariant: WariantRogu = war.length === 1 ? war[0] : q.y > 1150 ? 'gorna' : 'dolna'
      const [y, h] = wariant === 'gorna' ? [1440, 720] : wariant === 'dolna' ? [0, 820] : [0, Math.min(2300, p.wysokosc - 50)]
      const m = szafkaNarozna({ ...p, moduly: [], elementy: [] }, strona, y, h)
      if ('tekst' in m) return
      const w = s.sciana === 0 ? m.w : m.rog!.w2
      this.podglad = { strona, wariant, r: { x: prawa ? W - w : 0, y, w, h } }
      break
    }
    this.odswiez()
  }
  private wstawRog() {
    const g = this.podglad
    if (!g) return
    this.podglad = null
    let w: ReturnType<typeof dodajNarozna> | null = null
    zmien((p) => { w = dodajNarozna(p, g.strona, g.wariant); return 'id' in w ? undefined : false })
    const q = w as ReturnType<typeof dodajNarozna> | null
    if (!q) return
    if ('id' in q) { ustaw({ modul: q.id, element: null, komora: null, narzedzie: 'szafka' }); if (q.uwaga) powiedz(q.uwaga) }
    else powiedz(q.tekst)
  }

  private planujCiecie(e: PointerEvent) {
    const s = pobierz(), p = s.projekt!
    const t = this.trafiony(e)
    this.ciecie = null
    if (!t || (t.m.rog && s.narzedzie === 'pion')) return
    const q = this.komoraW(t.m, t.x, t.y)
    const gr = grubKorpusu(p, t.m)
    const zas = 10 * this.mmPx()
    if (s.narzedzie === 'pion') {
      const x = przyciagnij(t.x, [(q.x0 + q.x1) / 2], zas)
      this.ciecie = { sciana: t.m.sciana, modul: t.m.id, sekcja: q.sekcja.id, komora: q.komora.id, x, y: 0, a: [t.m.x + x, t.m.y + t.m.cokol, t.m.x + x, t.m.y + t.m.h], wym: [Math.round(x - gr / 2 - q.x0), Math.round(q.x1 - x - gr / 2)], pion: true }
    } else {
      const y = przyciagnij(t.y, [(q.y0 + q.y1) / 2], zas)
      this.ciecie = { sciana: s.sciana, modul: t.m.id, sekcja: q.sekcja.id, komora: q.komora.id, x: 0, y, a: [(t.m.rog ? obszar(p, t.m, s.sciana)!.x + gr : t.m.x + q.x0), t.m.y + y, (obszar(p, t.m, s.sciana)?.x ?? t.m.x) + (t.m.rog ? obszar(p, t.m, s.sciana)!.w - gr : q.x1), t.m.y + y], wym: [Math.round(y - gr / 2 - q.y0), Math.round(q.y1 - y - gr / 2)], pion: false }
    }
  }

  private tnij() {
    const c = this.ciecie
    if (!c) return
    let ok = false
    zmien((p) => {
      const m = p.moduly.find((q) => q.id === c.modul)!
      const s = m.sekcje.find((q) => q.id === c.sekcja)!
      ok = c.pion ? tnijPion(p, m, s, c.x) : tnijPoziom(p, m, s, s.komory.find((k) => k.id === c.komora)!, c.y)
      return ok ? undefined : false
    })
    if (ok) ustaw({ modul: c.modul, komora: c.komora })
    else powiedz(c.pion ? 'Tu się nie da. Po obu stronach ścianki musi zostać co najmniej 8 cm.' : 'Tu się nie da. Nad i pod półką musi zostać co najmniej 6 cm, a wnęk na sprzęt nie można dzielić.')
    this.ciecie = null
  }

  private przesunKamere(dx: number, dy: number) {
    const s = this.cel.zakres / this.h
    const pr = new THREE.Vector3().setFromMatrixColumn(this.kam.matrixWorld, 0), gr = new THREE.Vector3().setFromMatrixColumn(this.kam.matrixWorld, 1)
    for (const k of [this.cel, this.k]) { k.x -= (pr.x * dx - gr.x * dy) * s; k.y -= (pr.y * dx - gr.y * dy) * s; k.z -= (pr.z * dx - gr.z * dy) * s }
    this.odswiez()
  }

  private klawisz = (e: KeyboardEvent) => {
    const s = pobierz()
    if (s.ekran !== 'edytor' || (e.target as HTMLElement).closest?.('input, textarea, select')) return
    const m = s.projekt?.moduly.find((q) => q.id === s.modul)
    if (e.key === 'Escape') ustaw(s.narzedzie !== 'szafka' ? { narzedzie: 'szafka' } : { modul: null, element: null, komora: null })
    else if ((e.key === 'Delete' || e.key === 'Backspace') && m) { e.preventDefault(); zmien((p) => { p.moduly = p.moduly.filter((q) => q.id !== m.id) }, false, { modul: null, komora: null }) }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && s.element) { e.preventDefault(); zmien((p) => { p.elementy = p.elementy.filter((q) => q.id !== s.element) }, false, { element: null }) }
    else if (e.key.startsWith('Arrow') && m && !m.rog && s.widok === 'rysunek') {
      e.preventDefault()
      const k = e.shiftKey ? 100 : 10
      const dx = e.key === 'ArrowLeft' ? -k : e.key === 'ArrowRight' ? k : 0, dy = e.key === 'ArrowUp' ? k : e.key === 'ArrowDown' ? -k : 0
      zmien((p) => {
        const q = p.moduly.find((a) => a.id === m.id)!
        if (koliduje(p, q.sciana, { x: q.x + dx, y: q.y + dy, w: q.w, h: q.h }, q.id)) return false
        q.x += dx; q.y += dy
      })
    }
  }
}
