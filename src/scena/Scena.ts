import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { blaty } from '../model/czesci'
import type { Modul, Projekt } from '../model/typy'
import {
  celeX, celeY, granice, grubKorpusu, koliduje, polozenia, przeszkody, przelicz, przyciagnij, scianyProjektu, szafkaZProstokata, tnijPion, tnijPoziom,
  type Prost,
} from '../model/uklad'
import { pobierz, powiedz, punktHistorii, subskrybuj, ustaw, zmien, type Stan } from '../store'
import { bryla, otworz, siatkaBlatu, ustawDuchy, ustawSciane, zwolnij, type Bryla } from './budowa'
import { poZdjeciu } from './materialy'
import { rysujNakladke, type Nakladka } from './nakladka'

const MM = 0.001
interface Kamera { x: number; y: number; z: number; az: number; el: number; fov: number; /** widoczna wysokość w metrach */ zakres: number }

type Uchwyt = 'l' | 'p' | 'g' | 'd'
type Akcja =
  | { typ: 'orbita' | 'przesun'; x: number; y: number; ruszone: boolean; klik: boolean }
  | { typ: 'rysuj'; x0: number; y0: number; r: Prost | null }
  | { typ: 'przenies'; id: string; dx: number; dy: number; przed: Projekt; ruszone: boolean; x: number; y: number }
  | { typ: 'rozmiar'; id: string; u: Uchwyt; przed: Projekt; ruszone: boolean }
  | { typ: 'szczypta'; d: number; x: number; y: number }

export class Scena {
  private renderer: THREE.WebGLRenderer
  private scena = new THREE.Scene()
  private kam = new THREE.PerspectiveCamera(30, 1, 0.1, 100)
  private k: Kamera = { x: 1.8, y: 1.2, z: 0, az: 0, el: 0, fov: 2, zakres: 3 }
  private cel: Kamera = { ...this.k }
  private swiatlo = new THREE.DirectionalLight('#fff8f0', 1.6)
  /** dwa światła boczne, żeby przy układzie w U boczne ściany nie były ciemne */
  private boczne = [-1, 1].map((x) => { const l = new THREE.DirectionalLight('#fff8f0', 1.15); l.position.set(x, 0.5, 0.15); return l })
  private sciany: THREE.Group[] = []
  private pokoj = new THREE.Group()
  private bryly = new Map<string, { klucz: string; b: Bryla; o: number }>()
  private blaty: THREE.Mesh[] = []
  private kluczPokoju = ''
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
    this.scena.add(...this.boczne, this.swiatlo, this.swiatlo.target, this.pokoj)
    for (let i = 0; i < 3; i++) { const g = new THREE.Group(); this.sciany.push(g); this.scena.add(g) }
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
      const klucz = JSON.stringify([reszta, p.plyty, p.uslojenie, p.uchwyt, p.okucia, p.kategoria])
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
      this.blaty.forEach((m) => { m.removeFromParent(); m.geometry.dispose() })
      this.blaty = blaty(p).map((q) => { const m = siatkaBlatu(q); this.sciany[q.sciana].add(m); return m })
    }
    this.sciany.forEach((g, i) => (g.visible = s.widok === '3d' || i === s.sciana))
    this.poprz = s
    if (b && (b.widok !== s.widok || b.sciana !== s.sciana || b.projekt?.uklad !== p.uklad || b.projekt?.sciany.join() !== p.sciany.join() || b.projekt?.wysokosc !== p.wysokosc)) this.dopasuj(true)
    if (b?.narzedzie !== s.narzedzie) this.ciecie = null
    this.el.style.cursor = s.widok === '3d' ? 'grab' : 'crosshair'
    this.odswiez()
  }

  private maBycOtwarta(id: string, s: Stan) {
    return s.otwarte || (s.widok === 'rysunek' && s.narzedzie !== 'szafka') || (s.modul === id && (s.zakladka === 'wnetrze' || s.zakladka === 'dodatki'))
  }

  private budujPokoj(p: Projekt) {
    const klucz = JSON.stringify([p.uklad, p.sciany, p.wysokosc, p.kolorSciany, p.kategoria])
    if (klucz === this.kluczPokoju) return
    this.kluczPokoju = klucz
    zwolnij(this.pokoj); this.pokoj.clear()
    this.sciany.forEach((g, i) => ustawSciane(g, p, i))
    const H = p.wysokosc * MM, W = p.sciany[0] * MM, G = 0.12
    const mat = new THREE.MeshStandardMaterial({ color: p.kolorSciany, roughness: 0.95 })
    const dlug = Math.max(p.uklad === 'prosta' ? 1.9 : 2.3, p.uklad === 'prosta' ? 0 : p.sciany[1] * MM, p.uklad === 'U' ? p.sciany[2] * MM : 0) + (p.uklad === 'prosta' ? 0 : 0.2)
    for (const i of scianyProjektu(p)) {
      const L = p.sciany[i] * MM
      const g = new THREE.Group()
      ustawSciane(g, p, i)
      const lewo = i === 0 && p.uklad !== 'prosta' ? G : 0, prawo = i === 0 && p.uklad === 'U' ? G : 0
      const m = new THREE.Mesh(new THREE.BoxGeometry(L + lewo + prawo, H, G), mat)
      m.position.set(L / 2 + (prawo - lewo) / 2, H / 2, -G / 2 - 0.0005)
      m.receiveShadow = true
      g.add(m); g.userData.sciana = i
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
    const H = p.wysokosc * MM, W = p.sciany[widok === 'rysunek' ? s.sciana : 0] * MM
    if (widok === 'rysunek') {
      const mx = w < 600 ? 60 : 96, mg = 34, md = 136
      const zakres = Math.max(H / Math.max(0.3, 1 - (mg + md) / h), W / asp / Math.max(0.3, 1 - (2 * mx) / w))
      const g = this.sciany[s.sciana]
      const c = new THREE.Vector3(W / 2, H / 2 - ((md - mg) / 2 / h) * zakres, 0).applyEuler(g.rotation).add(g.position)
      return { x: c.x, y: c.y, z: c.z, az: g.rotation.y, el: 0, fov: 2, zakres }
    }
    const bok = p.uklad === 'prosta' ? 0.6 : Math.max(p.sciany[1], p.uklad === 'U' ? p.sciany[2] : 0) * MM
    const az = p.uklad === 'L' ? 0.62 : p.uklad === 'U' ? 0.02 : -0.42
    const szer = W * Math.cos(az) + bok * Math.abs(Math.sin(az))
    const zakres = Math.max((H + bok * 0.4) * 1.24, (szer * 1.32) / asp)
    return { x: W / 2, y: H * (p.uklad === 'prosta' ? 0.38 : 0.34), z: bok * 0.32, az, el: 0.2, fov: 30, zakres }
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
    this.sciany.forEach((g) => (g.visible = true))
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
      rysowany: this.akcja?.typ === 'rysuj' ? this.akcja.r : null,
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
  private naScianie(e: { clientX: number; clientY: number }, sciana = pobierz().sciana) {
    const g = this.sciany[sciana]
    const n = new THREE.Vector3(0, 0, 1).applyEuler(g.rotation)
    const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(n, g.position)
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
      const m = p.moduly.filter((a) => a.sciana === s.sciana).find((a) => q.x >= a.x && q.x <= a.x + a.w && q.y >= a.y && q.y <= a.y + a.h)
      return m ? { m, x: q.x - m.x, y: q.y - m.y } : null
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
    return { m, x: pkt.x / MM, y: pkt.y / MM }
  }

  private komoraW(m: Modul, x: number, y: number) {
    const ks = polozenia(pobierz().projekt!, m)
    return ks.find((q) => x >= q.fx0 && x <= q.fx1 && y >= q.fy0 && y <= q.fy1) ?? ks.find((q) => x >= q.fx0 && x <= q.fx1) ?? ks[0]
  }

  private uchwytPod(e: PointerEvent): { id: string; u: Uchwyt } | null {
    const s = pobierz(), p = s.projekt!
    const m = p.moduly.find((q) => q.id === s.modul)
    if (!m || m.sciana !== s.sciana || s.widok !== 'rysunek' || s.narzedzie !== 'szafka') return null
    const q = this.naScianie(e)
    if (!q) return null
    const tol = (e.pointerType === 'touch' ? 18 : 8) * this.mmPx()
    // wewnątrz szafki łapie cała krawędź, na zewnątrz tylko okolica kwadracika, żeby dało się rysować tuż obok
    const srX = m.x + m.w / 2, srY = m.y + m.h / 2
    const wX = q.x > m.x && q.x < m.x + m.w, wY = q.y > m.y && q.y < m.y + m.h
    const przyX = Math.abs(q.x - srX) < tol * 1.6, przyY = Math.abs(q.y - srY) < tol * 1.6
    const pion = (d: number) => (d >= 0 ? wY && d < tol : przyY && -d < tol), poziom = (d: number) => (d >= 0 ? wX && d < tol : przyX && -d < tol)
    if (pion(q.x - m.x)) return { id: m.id, u: 'l' }
    if (pion(m.x + m.w - q.x)) return { id: m.id, u: 'p' }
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
    el.addEventListener('pointercancel', (e) => { this.wskazniki.delete(e.pointerId); this.akcja = null; this.odswiez() })
    el.addEventListener('pointerleave', () => { this.kursor = null; this.ciecie = null; this.odswiez() })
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
    if (s.widok === '3d') { this.akcja = { typ: 'orbita', x: e.clientX, y: e.clientY, ruszone: false, klik: true }; this.el.style.cursor = 'grabbing'; return }
    if (s.narzedzie !== 'szafka') { this.planujCiecie(e); this.tnij(); return }
    const u = this.uchwytPod(e)
    if (u) { this.akcja = { typ: 'rozmiar', ...u, przed: p, ruszone: false }; return }
    const t = this.trafiony(e)
    const q = this.naScianie(e)
    if (!q) return
    if (t) {
      const k = this.komoraW(t.m, t.x, t.y)
      ustaw({ modul: t.m.id, komora: k.komora.id })
      this.akcja = { typ: 'przenies', id: t.m.id, dx: q.x - t.m.x, dy: q.y - t.m.y, przed: p, ruszone: false, x: e.clientX, y: e.clientY }
      return
    }
    if (s.modul) ustaw({ modul: null, komora: null })
    if (q.x < -60 || q.x > p.sciany[s.sciana] + 60 || q.y < -120 || q.y > p.wysokosc + 60) return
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
        if (s.narzedzie !== 'szafka') this.planujCiecie(e)
        else {
          const u = this.uchwytPod(e)
          this.el.style.cursor = u ? (u.u === 'l' || u.u === 'p' ? 'ew-resize' : 'ns-resize') : this.trafiony(e) ? 'move' : 'crosshair'
        }
        this.odswiez()
      }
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
      const gr: [number, number] = p.uklad === 'prosta' ? [-1.35, 1.35] : p.uklad === 'L' ? [-0.35, 1.9] : [-1.1, 1.1]
      this.cel.az = this.k.az = Math.min(gr[1], Math.max(gr[0], this.cel.az - dx * 0.006))
      this.cel.el = this.k.el = Math.min(1.35, Math.max(-0.02, this.cel.el + dy * 0.005))
      this.odswiez()
      return
    }
    if (!q) return
    const zas = 12 * this.mmPx()
    if (a.typ === 'rysuj') {
      const W = p.sciany[s.sciana]
      const x1 = Math.min(W, Math.max(0, przyciagnij(q.x, celeX(p, s.sciana), zas)))
      const y1 = Math.min(p.wysokosc, Math.max(0, przyciagnij(q.y, celeY(p, s.sciana), zas)))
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
    } else if (a.typ === 'przenies') {
      if (!a.ruszone && Math.hypot(e.clientX - a.x, e.clientY - a.y) < 5) return
      const m0 = a.przed.moduly.find((m) => m.id === a.id)!
      const cx = celeX(a.przed, s.sciana, a.id), cy = celeY(a.przed, s.sciana, a.id)
      const x = przyciagnij(q.x - a.dx, [...cx, ...cx.map((c) => c - m0.w)], zas)
      const y = Math.max(0, przyciagnij(q.y - a.dy, [...cy, ...cy.map((c) => c - m0.h)], zas * 1.5))
      const akt = p.moduly.find((m) => m.id === a.id)!
      const wolne = (xx: number, yy: number) => !koliduje(a.przed, s.sciana, { x: xx, y: yy, w: m0.w, h: m0.h }, a.id)
      const W = p.sciany[s.sciana]
      const gx = Math.min(W - m0.w, Math.max(0, x)), gy = Math.min(p.wysokosc - m0.h, y)
      const cel = wolne(gx, gy) ? [gx, gy] : wolne(gx, akt.y) ? [gx, akt.y] : wolne(akt.x, gy) ? [akt.x, gy] : null
      if (!cel || (cel[0] === akt.x && cel[1] === akt.y)) return
      a.ruszone = true
      zmien((pp) => { const m = pp.moduly.find((b) => b.id === a.id)!; m.x = cel[0]; m.y = cel[1] }, true)
    } else if (a.typ === 'rozmiar') {
      const m0 = a.przed.moduly.find((m) => m.id === a.id)!
      const { minW, minH } = granice(a.przed, m0)
      let { x, y, w, h } = m0
      if (a.u === 'p') w = Math.max(minW, przyciagnij(q.x, celeX(a.przed, s.sciana, a.id), zas) - x)
      if (a.u === 'l') { const pr = x + w; x = Math.min(pr - minW, przyciagnij(q.x, celeX(a.przed, s.sciana, a.id), zas)); w = pr - x }
      if (a.u === 'g') h = Math.max(minH, przyciagnij(q.y, celeY(a.przed, s.sciana, a.id), zas) - y)
      if (a.u === 'd') { const gr = y + h; y = Math.max(0, Math.min(gr - minH, przyciagnij(q.y, celeY(a.przed, s.sciana, a.id), zas))); h = gr - y }
      if (koliduje(a.przed, s.sciana, { x, y, w, h }, a.id)) return
      a.ruszone = true
      zmien((pp) => {
        const i = pp.moduly.findIndex((b) => b.id === a.id)
        const m = structuredClone(m0)
        Object.assign(m, { x, y, w, h })
        przelicz(pp, m)
        pp.moduly[i] = m
      }, true)
    }
  }

  private gora(e: PointerEvent) {
    this.wskazniki.delete(e.pointerId)
    const a = this.akcja, s = pobierz()
    delete this.el.dataset.rysuje
    this.akcja = this.wskazniki.size ? this.akcja : null
    if (s.widok === '3d') this.el.style.cursor = 'grab'
    if (!a) return
    if (a.typ === 'orbita' && a.klik && !a.ruszone) {
      const t = this.trafiony(e)
      ustaw(t ? { modul: t.m.id, komora: this.komoraW(t.m, t.x, t.y).komora.id, sciana: t.m.sciana } : { modul: null, komora: null })
    }
    if ((a.typ === 'przenies' || a.typ === 'rozmiar') && a.ruszone) punktHistorii(a.przed)
    if (a.typ === 'rysuj' && a.r) {
      const r = a.r
      if (r.w < 150 || r.h < 150) powiedz('Za mała szafka. Narysuj prostokąt co najmniej 15 × 15 cm.')
      else {
        let id = ''
        zmien((p) => {
          if (koliduje(p, s.sciana, r)) return false
          const m = szafkaZProstokata(p, s.sciana, r)
          id = m.id; p.moduly.push(m)
        })
        if (id) ustaw({ modul: id, komora: null })
      }
    }
    this.odswiez()
  }

  private planujCiecie(e: PointerEvent) {
    const s = pobierz(), p = s.projekt!
    const t = this.trafiony(e)
    this.ciecie = null
    if (!t) return
    const q = this.komoraW(t.m, t.x, t.y)
    const gr = grubKorpusu(p, t.m)
    const zas = 10 * this.mmPx()
    if (s.narzedzie === 'pion') {
      const x = przyciagnij(t.x, [(q.x0 + q.x1) / 2], zas)
      this.ciecie = { sciana: t.m.sciana, modul: t.m.id, sekcja: q.sekcja.id, komora: q.komora.id, x, y: 0, a: [t.m.x + x, t.m.y + t.m.cokol, t.m.x + x, t.m.y + t.m.h], wym: [Math.round(x - gr / 2 - q.x0), Math.round(q.x1 - x - gr / 2)], pion: true }
    } else {
      const y = przyciagnij(t.y, [(q.y0 + q.y1) / 2], zas)
      this.ciecie = { sciana: t.m.sciana, modul: t.m.id, sekcja: q.sekcja.id, komora: q.komora.id, x: 0, y, a: [t.m.x + q.x0, t.m.y + y, t.m.x + q.x1, t.m.y + y], wym: [Math.round(y - gr / 2 - q.y0), Math.round(q.y1 - y - gr / 2)], pion: false }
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
    if (e.key === 'Escape') ustaw(s.narzedzie !== 'szafka' ? { narzedzie: 'szafka' } : { modul: null, komora: null })
    else if ((e.key === 'Delete' || e.key === 'Backspace') && m) { e.preventDefault(); zmien((p) => { p.moduly = p.moduly.filter((q) => q.id !== m.id) }, false, { modul: null, komora: null }) }
    else if (e.key.startsWith('Arrow') && m && s.widok === 'rysunek') {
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
