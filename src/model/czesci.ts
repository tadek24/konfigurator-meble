import { gruboscPlyty } from './dekory'
import { wyp } from './katalog'
import type { Modul, Projekt, Rog, Sekcja, Wykonczenie } from './typy'
import { BLAT, WYSPA, bezKorpusu, goraW, grubKorpusu, blatPodSkosem, drzwiPodSkosem, grupyDrzwi, wneki, zabranaGlebokosc, gruboscPodSkosem, obszar, plytaModulu, profil, zakresGory, polozenia, wlasnyFront, type PolozenieKomory } from './uklad'

/**
 * Jedno źródło prawdy o budowie szafki: z tych części powstaje i model 3D, i lista formatek.
 * Układ współrzędnych szafki: x w prawo, y w górę, z od ściany do przodu, wymiary w mm.
 */
export type Os = 'x' | 'y' | 'z'
export type Mat =
  | 'okucie' | 'drut' | 'stal' | 'czarne' | 'szkloCzarne' | 'szklo' | 'lustro' | 'biale' | 'szare' | 'hdf' | 'led' | 'tkanina' | 'ekran' | 'ciemne'

export type Ruch =
  /** kat0 = ustawienie drzwi w planie, rodzic = skrzydło, do którego są przykręcone (drzwi łamane) */
  | { typ: 'zawias'; x: number; z: number; kat: number; kat0?: number; rodzic?: number; /** pełne otwarcie w radianach */ maks?: number; /** o ile zawias odsuwa otwarte skrzydło od sąsiada, w mm */ odsun?: number }
  | { typ: 'klapa'; y: number; z: number; kier: 1 | -1; odsun?: number }
  /** po = rusza dopiero, gdy drzwi są otwarte */
  | { typ: 'wysuw'; dz: number; po?: boolean }
  | { typ: 'przesuw'; dx: number }
  | { typ: 'obrot'; x: number; z: number; kat: number }

export interface Plyta {
  k: 'plyta'
  nazwa: string
  dekor: string
  /** narożnik i rozmiar */
  x: number; y: number; z: number
  sx: number; sy: number; sz: number
  /** kierunek usłojenia */
  usl: Os
  /** oklejone krawędzie, do listy formatek */
  okl: string
  ruch?: number
  front?: boolean
  /** kształt w planie [x, z]; pierwszy punkt widzi wszystkie pozostałe */
  plan?: [number, number][]
  /** kształt od przodu [x, y], wypukły; grubość wzdłuż z */
  czolo?: [number, number][]
  /** wymiary płyty przed wycięciem, gdy na rysunku składa się z kilku kawałków */
  ciecie?: [number, number]
  /** część gotowego akcesorium, nie trafia na listę formatek */
  gotowe?: boolean
}
export interface Detal {
  k: 'box' | 'walec' | 'kula' | 'bryla' | 'czolo'
  czolo?: [number, number][]
  plan?: [number, number][]
  mat: Mat
  /** środek i rozmiar; dla walca sx = średnica, sy = długość */
  x: number; y: number; z: number
  sx: number; sy: number; sz: number
  os?: Os
  ruch?: number
  front?: boolean
}
export interface Okucie { nazwa: string; ile: number; jm?: string }

export interface Hdf { nazwa: string; dl: number; szer: number }
export interface Budowa { hdf: Hdf[]; plyty: Plyta[]; detale: Detal[]; ruchy: Ruch[]; okucia: Okucie[] }

const ileZawiasow = (h: number) => (h < 900 ? 2 : h < 1600 ? 3 : h < 2000 ? 4 : 5)
const GF = 2 // odstęp korpus–front
const SZ = 1.5 // połowa szczeliny między frontami

export function zbuduj(p: Projekt, m: Modul): Budowa {
  const t = grubKorpusu(p, m)
  const dk = plytaModulu(p, m, 'korpus')
  const df = plytaModulu(p, m, 'front')
  const tf = gruboscPlyty(df)
  const naNogach = p.kategoria === 'kuchnia' || p.kategoria === 'lazienka'
  const b: Budowa = { hdf: [], plyty: [], detale: [], ruchy: [], okucia: [] }
  const luzem = bezKorpusu(m)
  const usl: Os = p.uslojenie === 'pion' ? 'y' : 'x'
  const przesuniecia = new Map<number, number>()
  const glCaly = m.przesuwne ? m.d - 85 : m.d // użyteczna głębokość wnętrza
  const kominy = wneki(p, m)
  const zKomina = (x0: number, x1: number) => zabranaGlebokosc(kominy, x0, x1)

  const okucie = (nazwa: string, ile = 1, jm?: string) => {
    const o = b.okucia.find((q) => q.nazwa === nazwa)
    if (o) o.ile += ile
    else b.okucia.push({ nazwa, ile, jm })
  }
  const plyta = (nazwa: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, u: Os, okl = 'przód', reszta: Partial<Plyta> = {}) =>
    b.plyty.push({ k: 'plyta', nazwa, dekor: dk, x, y, z, sx, sy, sz, usl: u, okl, ...reszta })
  const box = (mat: Mat, x: number, y: number, z: number, sx: number, sy: number, sz: number, ruch?: number, front?: boolean) =>
    b.detale.push({ k: 'box', mat, x, y, z, sx, sy, sz, ruch, front })
  const pret = (mat: Mat, x: number, y: number, z: number, sr: number, dl: number, os: Os, ruch?: number, front?: boolean) =>
    b.detale.push({ k: 'walec', mat, x, y, z, sx: sr, sy: dl, sz: sr, os, ruch, front })
  const ruch = (r: Ruch) => {
    // za drzwiami przesuwnymi nic się nie wysuwa, bo skrzydła zasłaniają część wnęk
    if (m.przesuwne && r.typ === 'wysuw') r = { ...r, dz: 0 }
    return b.ruchy.push(r) - 1
  }

  /* ---------- skos: górna krawędź szafki ---------- */
  const pr = profil(p, m)
  const tc = pr ? gruboscPodSkosem(pr, t) : t
  const najnizej = (x0: number, x1: number) => (pr ? zakresGory(pr, x0, x1)[0] : m.h)
  /** Obrys pod skosem: prostokąt x0…x1, y0…y1 ścięty o `luz` poniżej górnej krawędzi. Null, gdy skos go nie dotyka. */
  const sciety = (x0: number, x1: number, y0: number, y1: number, luz: number): [number, number][] | null => {
    if (!pr || najnizej(x0, x1) - luz >= y1 - 0.5) return null
    const g = (x: number) => Math.min(y1, goraW(pr, x) - luz)
    const xs = new Set([x0, x1, ...pr.map((q) => q[0])])
    // przecięcie skosu z poziomem y1
    for (let i = 1; i < pr.length; i++) { const [a, c] = [pr[i - 1], pr[i]], d = c[1] - a[1]; if (Math.abs(d) > 0.1) xs.add(a[0] + ((y1 + luz - a[1]) * (c[0] - a[0])) / d) }
    const pts = [...xs].filter((x) => x >= x0 && x <= x1).sort((a, c) => c - a).map((x): [number, number] => [x, Math.max(y0 + 1, g(x))])
    return [[x0, y0], [x1, y0], ...pts]
  }
  /** Część półki na wysokości y, która mieści się pod skosem. */
  const podSkosem = (x0: number, x1: number, y: number): [number, number] | null => {
    if (!pr) return [x0, x1]
    let a = x0, c = x1
    while (a < c && goraW(pr, a) - tc < y) a += 5
    while (c > a && goraW(pr, c) - tc < y) c -= 5
    return c - a < 60 ? null : [a, c]
  }

  /** Płyta pozioma od z0 do z1. Gdy za szafką stoi komin, dostaje z tyłu wycięcie. */
  const pozioma = (nazwa: string, x: number, y: number, z0: number, sx: number, z1: number) => {
    const w = kominy.filter((k) => k.x0 < x + sx - 1 && x < k.x1 - 1)
    if (!w.length) { plyta(nazwa, x, y, z0, sx, t, z1 - z0, 'x'); return }
    const ciecia = [x, x + sx, ...w.flatMap((k) => [k.x0, k.x1])].filter((q) => q >= x && q <= x + sx).sort((q, v) => q - v)
    const kaw = ciecia.slice(1).map((c, i) => ({ a: ciecia[i], c, z: Math.max(z0, zKomina(ciecia[i] + 1, c - 1)) })).filter((k) => k.c - k.a > 1)
    if (kaw.every((k) => k.z === kaw[0].z)) { plyta(nazwa, x, y, kaw[0].z, sx, t, z1 - kaw[0].z, 'x'); return }
    const n = kaw.filter((k) => k.z > z0).map((k) => `${Math.round(k.c - k.a)} × ${Math.round(k.z - z0)}`).join(' i ')
    kaw.forEach((k, i) => plyta(`${nazwa}, wyciąć pod komin ${n} mm`, k.a, y, k.z, k.c - k.a, t, z1 - k.z, 'x', 'przód', i ? { gotowe: true } : { ciecie: [sx, z1 - z0] }))
  }

  /* ---------- korpus ---------- */
  const kom = polozenia(p, m)
  const dolne = new Set(kom.filter((q) => q.ki === 0 && wyp(q.komora.typ).dolna).map((q) => q.si))
  // pralka stoi na podłodze między bokami, zmywarka na własnych nóżkach za wspólnym cokołem
  const pralki = new Set(kom.filter((q) => q.komora.typ === 'pralka').map((q) => q.si))
  const bokDol = naNogach && !pralki.size ? m.cokol : 0
  if (!luzem && !m.rog) for (const x of [0, m.w - t]) plyta('Bok', x, bokDol, zKomina(x, x + t), t, (pr ? najnizej(x, x + t) - tc : m.h) - bokDol, m.d - zKomina(x, x + t), 'y')

  const sekX = m.sekcje.map((_, i) => kom.find((q) => q.si === i)!)
  if (m.rog) { /* korpus narożny niżej */ } else if (dolne.size) sekX.forEach((q) => { if (!dolne.has(q.si)) pozioma('Wieniec dolny', q.x0, m.cokol, 0, q.sekcja.w, m.d) })
  else pozioma('Wieniec dolny', t, m.cokol, 0, m.w - 2 * t, m.d)

  if (pr) {
    // wieniec łamie się razem ze skosem, każdy prosty kawałek to osobna płyta
    for (let i = 1; i < pr.length; i++) {
      const [ax, ay] = pr[i - 1], [cx, cy] = pr[i]
      if (cx - ax < 2) continue
      const prosty = Math.abs(ay - cy) < 0.5, g = prosty ? t : t * Math.hypot(1, (cy - ay) / (cx - ax))
      plyta((prosty ? 'Wieniec górny' : 'Wieniec górny pod skosem, ściąć końce pod kątem') + (zKomina(ax, cx) ? ', wyciąć pod komin' : ''), ax, Math.min(ay, cy) - g, 0, Math.hypot(cx - ax, cy - ay), t, m.d, 'x', 'przód', { czolo: [[ax, ay - g], [cx, cy - g], [cx, cy], [ax, ay]] })
    }
  } else if (luzem || m.rog) { /* sprzęt podtrzymują sąsiednie szafki i blat */ } else if (m.blat && p.kategoria === 'kuchnia') {
    plyta('Trawers', t, m.h - t, zKomina(t, m.w - t), m.w - 2 * t, t, 100, 'x')
    plyta('Trawers', t, m.h - t, m.d - 100, m.w - 2 * t, t, 100, 'x')
  } else pozioma('Wieniec górny', t, m.h - t, 0, m.w - 2 * t, m.d)

  for (let i = 1; i < sekX.length; i++) {
    const y = pralki.has(i) || pralki.has(i - 1) ? 0 : dolne.has(i) || dolne.has(i - 1) ? m.cokol : m.cokol + t
    plyta('Przegroda', sekX[i].x0 - t, y, Math.max(3, zKomina(sekX[i].x0 - t, sekX[i].x0)), t, (pr ? najnizej(sekX[i].x0 - t, sekX[i].x0) - tc : m.h - t) - y, glCaly - 3 - zKomina(sekX[i].x0 - t, sekX[i].x0), 'y')
  }
  if (!luzem && !m.rog) {
    // plecy dzielą się przy kominie: po bokach przy ścianie, przed kominem wysunięte do przodu
    const ciecia = [3, m.w - 3, ...kominy.flatMap((k) => [k.x0, k.x1])].filter((x) => x >= 3 && x <= m.w - 3).sort((x, y) => x - y)
    for (let i = 1; i < ciecia.length; i++) {
      const a = ciecia[i - 1], c = ciecia[i]
      if (c - a < 8) continue
      const z = zKomina(a + 1, c - 1), sk = sciety(a, c, m.cokol + 3, m.h - 3, 3)
      if (sk) b.detale.push({ k: 'czolo', mat: 'hdf', czolo: sk, x: 0, y: 0, z: z + 1.5, sx: 0, sy: 0, sz: 3 })
      else box('hdf', (a + c) / 2, (m.h + m.cokol) / 2, z + 1.5, c - a, m.h - m.cokol - 6, 3)
      b.hdf.push({ nazwa: `Plecy${z ? ' przed kominem' : ''}${sk ? ', ściąć skos' : ''}`, dl: Math.round(pr ? zakresGory(pr, a, c)[1] : m.h) - m.cokol - 6, szer: c - a })
    }
    for (const k of kominy) for (const x of [k.x0, k.x1]) if (x > 3 && x < m.w - 3) {
      const h = najnizej(x - 2, x + 2) - m.cokol - t - tc
      box('hdf', x, m.cokol + t + h / 2, k.d / 2, 3, h, k.d); b.hdf.push({ nazwa: 'Plecy boczne przy kominie', dl: h, szer: k.d })
    }
  }
  // wyspę widać z każdej strony, więc z tyłu dostaje panel z płyty frontowej
  if (m.sciana === WYSPA) plyta('Panel tylny wyspy', 0, 0, -tf, m.w, m.h, tf, usl, 'dookoła', { dekor: df })

  if (m.cokol > 0 && !m.rog) {
    if (naNogach) {
      if (!luzem) okucie('Nóżka regulowana', m.w > 900 ? 6 : 4)
      for (const x of [60, m.w - 60]) for (const z of [70, m.d - 90]) pret('czarne', x, m.cokol / 2, z, 34, m.cokol, 'y')
    }
    if (!pralki.size) {
      const x0 = naNogach ? 0 : t
      plyta('Cokół', x0, 0, m.d - 50 - t, m.w - 2 * x0, m.cokol - 2, t, 'x', 'dół', { dekor: df })
    } else sekX.forEach((q) => { if (!pralki.has(q.si)) plyta('Cokół', q.x0, 0, m.d - 50 - t, q.sekcja.w, m.cokol - 2, t, 'x', 'dół', { dekor: df }) })
  }

  /* ---------- fronty ---------- */
  const zF = m.d + GF
  const uchwyt = (x: number, y: number, pion: boolean, dl: number, r: number, krawX: number, krawY: number) => {
    if (p.uchwyt === 'brak') return
    const z = zF + tf
    okucie({ reling: 'Uchwyt reling', krawedz: 'Uchwyt krawędziowy', galka: 'Gałka', listwa: 'Uchwyt płaski' }[p.uchwyt])
    if (p.uchwyt === 'galka') {
      pret('okucie', x, y, z + 8, 12, 16, 'z', r, true)
      pret('okucie', x, y, z + 20, 28, 10, 'z', r, true)
    } else if (p.uchwyt === 'reling') {
      pret('okucie', x, y, z + 30, 12, dl, pion ? 'y' : 'x', r, true)
      for (const s of [-1, 1]) pret('okucie', x + (pion ? 0 : s * (dl / 2 - 20)), y + (pion ? s * (dl / 2 - 20) : 0), z + 14, 9, 28, 'z', r, true)
    } else if (p.uchwyt === 'listwa') {
      box('okucie', x, y, z + 24, pion ? 14 : dl, pion ? dl : 14, 6, r, true)
      for (const s of [-1, 1]) box('okucie', x + (pion ? 0 : s * (dl / 2 - 7)), y + (pion ? s * (dl / 2 - 7) : 0), z + 11, 12, 12, 22, r, true)
    } else {
      // nakładka na krawędź frontu
      if (pion) box('okucie', krawX, y, z + 8, 4, dl, 22, r, true)
      else box('okucie', x, krawY, z + 8, dl, 4, 22, r, true)
    }
  }

  const plytaFrontu = (nazwa: string, x0: number, x1: number, y0: number, y1: number, wyk: Wykonczenie, r?: number) => {
    const w = x1 - x0, h = y1 - y0
    const sk = sciety(x0, x1, y0, y1, SZ * 2)
    if (sk) {
      const hs = [goraW(pr!, x0), goraW(pr!, x1)].map((v) => Math.round(Math.min(y1, v - SZ * 2) - y0)), maks = Math.max(...sk.map((q) => q[1])) - y0
      const opis = `lewy bok ${hs[0]}, prawy ${hs[1]} mm`
      const czolo = (mat: Mat, pts: [number, number][], z: number, sz: number) => b.detale.push({ k: 'czolo', mat, czolo: pts, x: 0, y: 0, z, sx: 0, sy: 0, sz, ruch: r, front: true })
      if (wyk === 'szklo') {
        okucie(`Front szklany w ramce pod skos, szerokość ${Math.round(w)}, ${opis}`)
        czolo('szklo', sk, zF + 10, 5)
        const sr = [sk.reduce((a, q) => a + q[0], 0) / sk.length, sk.reduce((a, q) => a + q[1], 0) / sk.length]
        sk.forEach((a, i) => {
          const c = sk[(i + 1) % sk.length], L = Math.hypot(c[0] - a[0], c[1] - a[1])
          if (L < 5) return
          let nx = -(c[1] - a[1]) / L, ny = (c[0] - a[0]) / L
          if (nx * (sr[0] - a[0]) + ny * (sr[1] - a[1]) < 0) { nx = -nx; ny = -ny }
          czolo('okucie', [a, c, [c[0] + nx * 20, c[1] + ny * 20], [a[0] + nx * 20, a[1] + ny * 20]], zF + 10, 20)
        })
        return
      }
      b.plyty.push({ k: 'plyta', nazwa: `${nazwa} pod skos, ${opis}`, dekor: df, x: x0, y: y0, z: zF, sx: w, sy: maks, sz: tf, usl, okl: 'dookoła', ruch: r, front: true, czolo: sk })
      if (wyk === 'lustro') { okucie(`Lustro klejone pod skos, szerokość ${Math.round(w)}, ${opis}`); czolo('lustro', sk, zF + tf + 1.5, 3) }
      return
    }
    if (wyk === 'szklo') {
      const s = 20
      okucie(`Front szklany w ramce ${Math.round(w)} × ${Math.round(h)} mm`)
      for (const x of [x0 + s / 2, x1 - s / 2]) box('okucie', x, (y0 + y1) / 2, zF + 10, s, h, 20, r, true)
      for (const y of [y0 + s / 2, y1 - s / 2]) box('okucie', (x0 + x1) / 2, y, zF + 10, w - 2 * s, s, 20, r, true)
      box('szklo', (x0 + x1) / 2, (y0 + y1) / 2, zF + 10, w - 2 * s, h - 2 * s, 5, r, true)
      return
    }
    b.plyty.push({ k: 'plyta', nazwa, dekor: df, x: x0, y: y0, z: zF, sx: w, sy: h, sz: tf, usl, okl: 'dookoła', ruch: r, front: true })
    if (wyk === 'lustro') {
      okucie(`Lustro klejone ${Math.round(w - 4)} × ${Math.round(h - 4)} mm`)
      box('lustro', (x0 + x1) / 2, (y0 + y1) / 2, zF + tf + 1.5, w - 4, h - 4, 3, r, true)
    }
  }

  const wysY = (y0: number, y1: number, dl: number) => {
    // dolne szafki: uchwyt u góry, wiszące: u dołu, wysokie: na wysokości ręki
    if (m.y > 900) return y0 + dl / 2 + 40
    if (y1 - y0 < 1000 && m.y + y1 < 1300) return y1 - dl / 2 - 40
    const cel = 1050 - m.y
    return Math.min(y1 - dl / 2 - 40, Math.max(y0 + dl / 2 + 40, cel))
  }

  const drzwi = (s: Sekcja, q0: PolozenieKomory, q1: PolozenieKomory) => {
    const y0 = q0.fy0 + SZ, y1 = q1.fy1 - SZ
    const x0 = q0.fx0 + SZ, x1 = q0.fx1 - SZ
    const h = y1 - y0
    const dl = Math.min(p.uchwyt === 'krawedz' ? 200 : 192, h - 60)
    if (s.front === 'zaslepka') { plytaFrontu('Zaślepka', x0, x1, y0, y1, 'plyta'); return }
    const jak = drzwiPodSkosem(pr, s.front, q0.fx0, q0.fx1, q1.fy1)
    if (jak.typ === 'klapa') {
      const r = ruch({ typ: 'klapa', y: y1, z: zF, kier: -1, odsun: tf })
      plytaFrontu('Front uchylny', x0, x1, y0, y1, s.wyk, r)
      uchwyt((x0 + x1) / 2, y0 + 40, false, Math.min(192, x1 - x0 - 60), r, 0, y0)
      okucie('Zawias z cichym domykiem', 2); okucie('Podnośnik klapy')
      return
    }
    // obok skosu drzwi otwierają się najwyżej do kąta prostego, żeby nie zajść pod niższy sufit
    const maks = jak.zablokowane ? 0 : p.skosy.some((q) => q.sciana === m.sciana) ? 1.5 : undefined
    // zawias odsuwa skrzydło od sąsiada, chyba że jego góra opada już od samego zawiasu i weszłaby przez to w skos
    const odsun = (x: number, lewe: boolean) => maks && (!pr || goraW(pr, x + (lewe ? 60 : -60)) >= y1) ? tf : undefined
    const raczka = (x: number, r: number, krawedz: number) => {
      const gora = pr ? Math.min(y1, goraW(pr, x) - 10, goraW(pr, krawedz) - 10) : y1
      uchwyt(x, wysY(y0, gora, Math.min(dl, gora - y0 - 60)), true, Math.min(dl, gora - y0 - 60), r, krawedz, 0)
    }
    const skrzydlo = (a: number, c: number, lewe: boolean) => {
      const r = ruch({ typ: 'zawias', x: lewe ? a : c, z: zF, kat: lewe ? -1 : 1, maks, odsun: odsun(lewe ? a : c, lewe) })
      plytaFrontu('Drzwi', a, c, y0, y1, s.wyk, r)
      raczka(lewe ? c - 40 : a + 40, r, lewe ? c : a)
      okucie('Zawias z cichym domykiem', ileZawiasow(h))
    }
    const sr = (x0 + x1) / 2
    if (jak.typ === 'para') { skrzydlo(x0, sr - SZ, true); skrzydlo(sr + SZ, x1, false) }
    else if (jak.typ === 'lamaneLewe' || jak.typ === 'lamanePrawe') {
      // pierwsze skrzydło wisi na wyższym boku, drugie składa się do środka i jedzie krawędzią wzdłuż frontu, więc nic nie wychodzi poza szafkę
      const lewe = jak.typ === 'lamaneLewe', kat = lewe ? -1 : 1
      const A = ruch({ typ: 'zawias', x: lewe ? x0 : x1, z: zF, kat, maks, odsun: odsun(lewe ? x0 : x1, lewe) })
      const B = ruch({ typ: 'zawias', x: sr, z: zF - 1, kat: -kat, rodzic: A, maks: 2.9 })
      const [a0, a1, b0, b1] = lewe ? [x0, sr - SZ, sr + SZ, x1] : [sr + SZ, x1, x0, sr - SZ]
      plytaFrontu('Drzwi łamane', a0, a1, y0, y1, s.wyk, A)
      plytaFrontu('Drzwi łamane', b0, b1, y0, y1, s.wyk, B)
      raczka(lewe ? b1 - 40 : b0 + 40, B, lewe ? b1 : b0)
      okucie('Zawias z cichym domykiem', ileZawiasow(h)); okucie('Zawias łączący drzwi łamane', ileZawiasow(h))
    } else skrzydlo(x0, x1, jak.typ === 'lewe')
  }

  /** Front na prowadnicach: szuflada, cargo, kosze. Zwraca numer ruchu. */
  const frontWysuwany = (q: PolozenieKomory, y0: number, y1: number, dz: number, nazwa: string, uch = true) => {
    const r = ruch({ typ: 'wysuw', dz })
    const x0 = q.fx0 + SZ, x1 = q.fx1 - SZ
    plytaFrontu(nazwa, x0, x1, y0 + SZ, y1 - SZ, 'plyta', r)
    const yu = pr ? Math.min(y1, najnizej(x0, x1) - 4) : y1
    if (uch) uchwyt((x0 + x1) / 2, yu - Math.min(40, Math.max(10, (yu - y0) / 2)), false, Math.max(40, Math.min(p.uchwyt === 'krawedz' ? 200 : 192, x1 - x0 - 40)), r, 0, yu - SZ)
    return r
  }

  /** Sąsiednie komory bez własnego frontu zakrywają jedne drzwi. */
  const podDrzwiami = (s: Sekcja, qs: PolozenieKomory[], f: (od: PolozenieKomory, doo: PolozenieKomory) => void) => grupyDrzwi(m, s, qs).forEach(([a, c]) => f(a, c))

  if (m.rog) { narozna(m.rog); return b }

  if (m.przesuwne) {
    const n = m.przesuwne, zak = 35
    const W = m.w - 2 * t
    const w = (W + (n - 1) * zak) / n
    const y0 = m.cokol + t + 6, y1 = m.h - t - 6
    for (let i = 0; i < n; i++) {
      const x0 = t + i * (w - zak)
      const z = m.d - (i % 2 ? 34 : 68)
      const r = i ? ruch({ typ: 'przesuw', dx: -(w - zak) }) : undefined
      const lustro = m.przesuwneLustro && (n === 2 ? i === 1 : i === 1)
      if (lustro) {
        okucie(`Lustro do drzwi przesuwnych ${Math.round(w)} × ${Math.round(y1 - y0)} mm`)
        box('lustro', x0 + w / 2, (y0 + y1) / 2, z + 10, w - 36, y1 - y0 - 36, 8, r, true)
      } else b.plyty.push({ k: 'plyta', nazwa: 'Drzwi przesuwne', dekor: df, x: x0 + 18, y: y0 + 18, z: z + 1, sx: w - 36, sy: y1 - y0 - 36, sz: tf, usl, okl: 'bez', ruch: r, front: true })
      for (const x of [x0 + 10, x0 + w - 10]) box('okucie', x, (y0 + y1) / 2, z + 10, 20, y1 - y0, 26, r, true)
      for (const y of [y0 + 10, y1 - 10]) box('okucie', x0 + w / 2, y, z + 10, w - 40, 20, 24, r, true)
    }
    for (const y of [m.cokol + t + 2, m.h - t - 2]) box('okucie', m.w / 2, y, m.d - 42, W, 4, 78)
    okucie(`System drzwi przesuwnych, ${n} skrzydła, tor ${Math.round(W)} mm`)
  } else {
    for (let si = 0; si < m.sekcje.length; si++) {
      const s = m.sekcje[si]
      podDrzwiami(s, kom.filter((q) => q.si === si), (od, doo) => drzwi(s, od, doo))
    }
  }

  /* ---------- wnętrze ---------- */
  const poczatki: { zb: number; np: number; nd: number }[] = []
  for (const q of kom) {
    const { komora: k, sekcja: s, y0 } = q
    const x0 = luzem ? 2 : q.x0, x1 = luzem ? m.w - 2 : q.x1
    const swobodna = k.typ === 'polki' || k.typ === 'puste'
    const y1 = luzem ? m.h - 2 : pr && !swobodna ? Math.min(q.y1, najnizej(x0, x1) - tc) : q.y1
    // przed kominem wnętrze jest płytsze: liczymy je jak w płytszej szafce i odsuwamy od ściany
    const zb = swobodna ? 0 : zKomina(x0, x1), gl = glCaly - zb
    const dlProw = Math.max(200, Math.floor((gl - 40) / 50) * 50)
    poczatki.push({ zb, np: b.plyty.length, nd: b.detale.length })
    const w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
    if (q.ki > 0) { const z = podSkosem(x0, x1, y0); if (z) pozioma('Półka stała', z[0], y0 - t, 3, z[1] - z[0], glCaly) }
    if (h < 60) continue
    let nr = 0
    const wysuwSrodka = () => ruch({ typ: 'wysuw', dz: Math.min(dlProw, 420) * (0.75 - 0.4 * (nr++ % 3) / 2), po: true })

    switch (k.typ) {
      case 'polki':
        for (let i = 1; i <= k.n; i++) { const yp = y0 + (h + t) * (i / (k.n + 1)) - t, z = podSkosem(x0 + 1, x1 - 1, yp + t); if (z) pozioma('Półka', z[0], yp, 8, z[1] - z[0], glCaly - 20) }
        if (k.n) okucie('Podpórka półki', 4 * k.n)
        break

      case 'szuflady': {
        const wlasny = wlasnyFront(m, k)
        const a = wlasny ? q.fy0 : y0, c = wlasny ? Math.min(q.fy1, najnizej(q.fx0, q.fx1) - (pr ? 4 : 0)) : y1
        const H = c - a
        const niska = k.niska && k.n > 1 ? Math.min(150, H / k.n) : H / k.n
        const pozost = k.n > 1 ? (H - niska) / (k.n - 1) : H
        let y = a
        for (let i = 0; i < k.n; i++) {
          const fh = i === k.n - 1 ? (k.n > 1 ? niska : H) : pozost
          const dz = dlProw * (0.75 - 0.5 * (i / Math.max(1, k.n)))
          const r = wlasny ? frontWysuwany(q, y, pr && i === k.n - 1 ? q.fy1 : y + fh, dz, 'Front szuflady') : ruch({ typ: 'wysuw', dz: dz * 0.7, po: true })
          const bh = Math.max(50, Math.min(wlasny ? 180 : 200, fh - (wlasny ? 45 : 30)))
          const by = Math.max(y0 + 12, y + (wlasny ? 22 : 14))
          const bw = w - 26, bx = x0 + 13, bz = (wlasny ? m.d : gl) - dlProw - 4
          plyta('Bok szuflady', bx, by, bz, t, bh, dlProw, 'z', 'góra', { ruch: r })
          plyta('Bok szuflady', bx + bw - t, by, bz, t, bh, dlProw, 'z', 'góra', { ruch: r })
          plyta('Tył szuflady', bx + t, by, bz, bw - 2 * t, bh, t, 'x', 'góra', { ruch: r })
          plyta(wlasny ? 'Przód wewnętrzny szuflady' : 'Przód szuflady wewnętrznej', bx + t, by, bz + dlProw - t, bw - 2 * t, bh, t, 'x', 'góra', { ruch: r })
          box('hdf', bx + bw / 2, by + 2, bz + dlProw / 2, bw - 2, 3, dlProw - 2, r)
          b.hdf.push({ nazwa: 'Dno szuflady', dl: dlProw - 2, szer: bw - 2 })
          okucie(`Prowadnica pełny wysuw z domykiem ${dlProw} mm`, 1, 'kpl.')
          if (k.wklad && i === k.n - 1) {
            okucie(p.kategoria === 'kuchnia' ? `Wkład na sztućce ${Math.round(bw - 2 * t)} mm` : `Organizer do szuflady ${Math.round(bw - 2 * t)} mm`)
            const ile = Math.max(2, Math.round(bw / 110))
            for (let j = 1; j < ile; j++) box('szare', bx + t + ((bw - 2 * t) * j) / ile, by + 24, bz + dlProw / 2, 5, 40, dlProw - 2 * t, r)
            box('szare', cx, by + 24, bz + dlProw * 0.72, bw - 2 * t, 40, 5, r)
          }
          y += fh
        }
        break
      }

      case 'cargo': {
        const r = frontWysuwany(q, q.fy0, q.fy1, dlProw * 0.85, 'Front cargo')
        const bw = w - 24, z0 = m.d - dlProw, zc = z0 + dlProw / 2
        for (const z of [z0 + 12, m.d - 14]) box('okucie', cx, cy, z, Math.min(30, bw), h - 60, 10, r)
        for (let i = 0; i < k.n; i++) {
          const ky = y0 + 50 + ((h - 100) * i) / k.n
          kosz(cx, ky, zc, bw, 75, dlProw - 40, r)
        }
        for (const y of [y0 + 14, y1 - 14]) box('stal', cx, y, zc, Math.min(46, bw), 14, dlProw)
        okucie(h > 1200 ? `Cargo wysokie (spiżarnia), szafka ${Math.round(w + 2 * t)} mm` : `Cargo dolne, szafka ${Math.round(w + 2 * t)} mm`)
        okucie('Kosz do cargo', k.n)
        break
      }

      case 'sortownik': {
        const r = frontWysuwany(q, q.fy0, q.fy1, dlProw * 0.8, 'Front kosza na odpady')
        const bw = w - 40, gz = dlProw - 30, z0 = m.d - 10 - gz
        const hb = Math.min(h - 130, 420)
        const wszerz = w > 420
        box('stal', cx, y0 + 40, z0 + gz / 2, bw, 8, gz, r)
        for (let i = 0; i < k.n; i++) {
          const pw = wszerz ? bw / k.n - 8 : bw - 6, pd = wszerz ? gz - 10 : gz / k.n - 8
          const px = wszerz ? cx - bw / 2 + (bw * (i + 0.5)) / k.n : cx, pz = wszerz ? z0 + gz / 2 : z0 + (gz * (i + 0.5)) / k.n
          pojemnik(px, y0 + 46, pz, pw, hb, pd, r, i === 0 ? 'ciemne' : 'szare')
        }
        okucie(`Sortownik na odpady, ${k.n} pojemniki`)
        break
      }

      case 'pranie': {
        const r = frontWysuwany(q, q.fy0, q.fy1, Math.min(gl, 400) * 0.7, 'Front kosza na pranie')
        pojemnik(cx, y0 + 25, (m.d + zb) / 2 + 5, w - 50, Math.min(h - 80, 620), gl - 50, r, 'tkanina')
        okucie('Kosz na pranie, wysuwany')
        break
      }

      case 'nerka':
        for (let i = 0; i < 2; i++) {
          const r = ruch({ typ: 'obrot', x: s.front === 'lewe' ? x0 + 30 : x1 - 30, z: m.d - 40, kat: (s.front === 'lewe' ? -1 : 1) * 0.9 })
          const y = y0 + 60 + (h * 0.5) * i
          const R = Math.min(w * 0.46, m.d * 0.42)
          pret('szare', cx - w * 0.2, y, m.d * 0.47, R * 1.5, 14, 'y', r)
          pret('szare', cx + w * 0.17, y, m.d * 0.5, R * 1.7, 14, 'y', r)
          pret('okucie', cx - w * 0.2, y + 34, m.d * 0.47, R * 1.5 + 6, 5, 'y', r)
          pret('okucie', cx + w * 0.17, y + 34, m.d * 0.5, R * 1.7 + 6, 5, 'y', r)
        }
        pret('okucie', s.front === 'lewe' ? x0 + 30 : x1 - 30, cy, m.d - 40, 22, h - 10, 'y')
        okucie('Półki narożne wychylne (nerka), komplet 2 szt.')
        break

      case 'ociekarka':
        for (const [i, yy] of [y0 + h * 0.12, y0 + h * 0.55].entries()) {
          for (const z of [60, gl - 50]) pret('drut', cx, yy, z, 8, w - 4, 'x')
          const n = Math.floor((w - 40) / 34)
          for (let j = 0; j <= n; j++) {
            const x = x0 + 20 + ((w - 40) * j) / n
            pret('drut', x, yy, gl / 2, 4, gl - 110, 'z')
            if (i) box('biale', x + 12, yy + 105, gl / 2, j % 4 === 3 ? 0.1 : 5, 200, 200)
          }
        }
        box('stal', cx, y0 + 8, gl / 2, w - 8, 6, gl - 60)
        okucie(`Ociekarka do szafki ${Math.round(w + 2 * t)} mm`)
        break

      case 'wino': {
        const nx = Math.max(1, Math.round(w / 105)), ny = Math.max(1, Math.round(h / 105))
        for (let i = 1; i < nx; i++) plyta('Kratownica pion', x0 + (w * i) / nx - 5, y0, 8, 10, h, gl - 12, 'y', '', { gotowe: true })
        for (let j = 1; j < ny; j++) plyta('Kratownica poziom', x0, y0 + (h * j) / ny - 5, 8, w, 10, gl - 12, 'x', '', { gotowe: true })
        for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) if ((i * 7 + j * 5) % 3) {
          const x = x0 + (w * (i + 0.5)) / nx, y = y0 + (h * j) / ny + 5 + 38
          pret('szkloCzarne', x, y, gl * 0.4, 74, Math.min(200, gl * 0.6), 'z')
          pret('szkloCzarne', x, y, gl * 0.4 + Math.min(200, gl * 0.6) / 2 + 40, 30, 80, 'z')
        }
        okucie(`Półka na wino, ${nx * ny} miejsc`)
        break
      }

      case 'piekarnik': case 'mikrofala': {
        const H = Math.min(h, wyp(k.typ).stala!), yc = y0 + H / 2, W = Math.min(596, w + 2 * t - 4)
        const z = m.d + 10
        box('czarne', cx, yc, m.d / 2 + 10, w - 10, H - 10, m.d - 30)
        if (k.typ === 'piekarnik') {
          box('szkloCzarne', cx, yc + H / 2 - 48, z, W, 92, 20)
          box('szkloCzarne', cx, yc - 49, z, W, H - 100, 20)
          pret('stal', cx, yc + H / 2 - 135, z + 42, 14, W - 70, 'x')
          for (const sx of [-1, 1]) box('stal', cx + sx * (W / 2 - 60), yc + H / 2 - 135, z + 24, 12, 12, 34)
          box('ekran', cx, yc + H / 2 - 48, z + 10.5, 90, 26, 1)
          for (const sx of [-1, 1]) pret('stal', cx + sx * 190, yc + H / 2 - 48, z + 18, 40, 18, 'z')
        } else {
          box('szkloCzarne', cx - 55, yc, z, W - 114, H - 4, 20)
          box('szkloCzarne', cx + W / 2 - 54, yc, z, 106, H - 4, 20)
          box('ekran', cx + W / 2 - 54, yc + H / 2 - 60, z + 10.5, 60, 22, 1)
          box('stal', cx + W / 2 - 122, yc, z + 18, 10, H - 110, 14)
        }
        okucie(k.typ === 'piekarnik' ? 'Piekarnik do zabudowy 60 cm (po stronie klienta)' : 'Mikrofala do zabudowy 60 cm (po stronie klienta)')
        break
      }

      case 'zmywarka': {
        const r = ruch({ typ: 'klapa', y: q.fy0, z: zF, kier: 1 })
        plytaFrontu('Front zmywarki', q.fx0 + SZ, q.fx1 - SZ, q.fy0 + SZ, q.fy1 - SZ, 'plyta', r)
        uchwyt(cx, q.fy1 - 40, false, 192, r, 0, q.fy1 - SZ)
        box('stal', cx, (q.fy1 - 20) / 2 + m.cokol / 2, zF - 8, w - 8, q.fy1 - m.cokol - 30, 14, r)
        const yd = m.cokol, H = y1 - yd - 4
        for (const x of [x0 + 12, x1 - 12]) box('stal', x, yd + H / 2, m.d / 2, 18, H, m.d - 40)
        box('stal', cx, yd + H - 10, m.d / 2, w - 8, 18, m.d - 40); box('stal', cx, yd + 10, m.d / 2, w - 8, 18, m.d - 40); box('stal', cx, yd + H / 2, 30, w - 8, H, 14)
        for (const f of [0.18, 0.58]) kosz(cx, yd + H * f, m.d / 2, w - 60, 90, m.d - 90)
        okucie('Zmywarka pod zabudowę (po stronie klienta)')
        break
      }

      case 'lodowka': {
        for (const x of [x0 + 18, x1 - 18]) box('biale', x, cy, m.d / 2, 34, h - 6, m.d - 50)
        box('biale', cx, cy, 30, w - 6, h - 6, 30)
        for (const y of [y0 + 18, y1 - 18, y0 + h * 0.36]) box('biale', cx, y, m.d / 2, w - 6, 32, m.d - 50)
        for (const f of [0.5, 0.64, 0.78, 0.9]) box('szklo', cx, y0 + h * f, m.d / 2, w - 70, 6, m.d - 110)
        for (const f of [0.03, 0.14, 0.25]) box('szare', cx, y0 + h * f + h * 0.045, m.d / 2 + 10, w - 80, h * 0.09, m.d - 110)
        okucie('Lodówka do zabudowy (po stronie klienta)')
        break
      }

      case 'okap':
        box('stal', cx, y0 + 4, gl / 2 + 10, w - 4, 40, gl - 6)
        box('czarne', cx, y0 - 17.5, gl / 2 + 10, w - 90, 2, gl - 70)
        box('stal', cx, y0 + 80, gl / 2, w * 0.6, 120, gl * 0.6)
        okucie('Okap podszafkowy (po stronie klienta)')
        break

      case 'drazek':
        pret('okucie', cx, y1 - 60, gl / 2, 26, w, 'x')
        ubrania(x0, x1, y1 - 60, gl / 2, h)
        okucie(`Drążek ${w} mm z uchwytami`)
        break

      case 'pantograf': {
        const r = ruch({ typ: 'wysuw', dz: 200, po: true })
        const yd = y1 - 130
        pret('okucie', cx, yd, gl / 2, 22, w - 90, 'x', r)
        for (const x of [x0 + 32, x1 - 32]) { box('okucie', x, y1 - 330, gl / 2, 14, 400, 22, r); box('czarne', x0 + (x < cx ? 12 : w - 12), y1 - 520, gl / 2, 24, 130, 80) }
        pret('okucie', cx, yd - 210, gl / 2 + 40, 12, 420, 'y', r)
        ubrania(x0 + 50, x1 - 50, yd, gl / 2, h - 120, r)
        okucie(`Pantograf ${w} mm`)
        break
      }

      case 'spodnie': {
        const r = wysuwSrodka()
        const y = y1 - 60, gd = dlProw - 30
        for (const x of [x0 + 18, x1 - 18]) box('okucie', x, y, gl / 2, 12, 30, gd, r)
        box('okucie', cx, y, gl / 2 + gd / 2 - 8, w - 30, 30, 14, r)
        const n = Math.max(4, Math.floor((w - 80) / 62))
        for (let i = 0; i < n; i++) {
          const x = x0 + 50 + ((w - 100) * i) / (n - 1)
          pret('drut', x, y - 4, gl / 2 - 10, 9, gd - 40, 'z', r)
          if (i % 3 !== 2) box(i % 2 ? 'tkanina' : 'ciemne', x, y - 260, gl / 2 - 10, 16, 510, gd * 0.55, r)
        }
        okucie(`Wieszak na spodnie wysuwany ${w} mm`)
        break
      }

      case 'kosze':
        for (let i = 0; i < k.n; i++) {
          const r = wysuwSrodka()
          const ky = y0 + 25 + ((h - 30) * i) / k.n
          kosz(cx, ky, gl / 2 + 6, w - 34, Math.min(160, (h - 30) / k.n - 40), dlProw - 20, r)
          okucie(`Kosz druciany na prowadnicach ${w} mm`)
        }
        break

      case 'buty':
        for (let i = 0; i < k.n; i++) {
          // pochylenie pokazane przez dwa poziomy listew
          const y = y0 + 30 + ((h - 20) * i) / k.n
          plyta('Półka na buty', x0 + 1, y + 12 - t, 10, w - 2, t, gl - 40, 'x')
          pret('okucie', cx, y + 34, gl - 40, 8, w - 6, 'x')
          const par = Math.floor((w - 30) / 215)
          if ((h - 20) / k.n > 120) for (let j = 0; j < par; j++) if ((i + j) % 4 !== 3) {
            const bx = x0 + (w * (j + 0.5)) / par
            for (const o of [-45, 45]) {
              box((i + j) % 2 ? 'ciemne' : 'tkanina', bx + o, y + 12 + 26, gl / 2 + 5, 76, 40, Math.min(260, gl - 70))
              box((i + j) % 2 ? 'ciemne' : 'tkanina', bx + o, y + 12 + 56, gl / 2 - 55, 70, 50, Math.min(120, gl * 0.35))
            }
          }
        }
        okucie('Ogranicznik do półki na buty', k.n)
        break

      case 'wieszaki': {
        plyta('Panel pod wieszaki', x0, y0, 3, w, h, gruboscPlyty(df), usl, 'bez', { dekor: df })
        const z = 3 + gruboscPlyty(df), n = Math.max(2, Math.round(w / 170)), y = Math.min(y1 - 120, 1750 - m.y)
        for (let i = 0; i < n; i++) {
          const x = x0 + (w * (i + 0.5)) / n
          box('okucie', x, y, z + 3, 26, 70, 6); pret('okucie', x, y + 16, z + 32, 11, 60, 'z'); b.detale.push({ k: 'kula', mat: 'okucie', x, y: y + 16, z: z + 62, sx: 20, sy: 20, sz: 20 })
          pret('okucie', x, y - 24, z + 18, 9, 34, 'z')
        }
        okucie('Haczyk na ubrania', n)
        break
      }

      case 'pralka': {
        const W = Math.min(596, w - 4), H = Math.min(845, y1 - 6), D = Math.min(560, m.d - 10)
        box('biale', cx, H / 2 + 5, D / 2 + 10, W, H - 10, D)
        pret('szare', cx, H * 0.46, D + 16, 340, 14, 'z'); pret('szkloCzarne', cx, H * 0.46, D + 22, 270, 16, 'z')
        box('szare', cx, H - 60, D + 11, W - 20, 90, 3); box('ekran', cx + 120, H - 60, D + 13, 120, 30, 1); pret('stal', cx - 20, H - 60, D + 22, 56, 20, 'z')
        okucie('Pralka (po stronie klienta)')
      }
    }

    const { np, nd } = poczatki[poczatki.length - 1]
    // te akcesoria liczą położenie od pleców, reszta od frontu
    if (zb && (['ociekarka', 'wino', 'okap', 'drazek', 'pantograf', 'spodnie', 'kosze', 'buty', 'wieszaki'].includes(k.typ) || (k.typ === 'szuflady' && !wlasnyFront(m, k)))) {
      for (const e of [...b.plyty.slice(np), ...b.detale.slice(nd)]) if (!e.front && !/^Półka stała/.test('nazwa' in e ? e.nazwa : '')) e.z += zb
    }
    if (q.ki === s.komory.length - 1 && s.naWierzchu) naWierzchu(q)
  }

  /* ---------- oświetlenie ---------- */
  if (m.led) {
    if (m.y > 900) box('led', m.w / 2, m.cokol - 3, m.d - 60, m.w - 60, 5, 12)
    else for (const q of sekX) box('led', (q.x0 + q.x1) / 2, najnizej(q.x0, q.x1) - tc - 3, glCaly - 40, q.sekcja.w - 20, 5, 12)
    okucie('Taśma LED z profilem', Math.round((m.y > 900 ? m.w : m.sekcje.reduce((a, s) => a + s.w, 0)) / 100) / 10, 'm')
    okucie('Zasilacz LED z włącznikiem')
  }
  return b

  /* ---------- szafka narożna ---------- */
  /** Rysowana jak dla lewego rogu; prawa jest jej lustrzanym odbiciem. */
  function narozna(rog: Rog) {
    const { w, d, h } = m, w2 = rog.w2, ukos = rog.front === 'ukosny'
    type Plan = [number, number][]
    // obrys wieńca, odsunięty od frontu o `cof`, między bokami
    const obrys = (cof: number, luz = 0): Plan => {
      const a = w - t - luz, c = w2 - t - luz, g = d - cof
      if (!ukos) return [[3, 3], [a, 3], [a, g], [g, g], [g, c], [3, c]]
      // skos frontu przycięty do boków
      const k = (w2 - d) / (w - d), n = cof * Math.hypot(1, k)
      const zNa = (x: number) => d + (w - x) * k - n
      const xNa = (z: number) => w - (z + n - d) / k
      return [[3, 3], [a, 3], [a, Math.min(zNa(a), c)], [Math.min(xNa(c), a), c], [3, c]]
    }
    const pozioma = (nazwa: string, y: number, cof: number, luz = 0) => {
      const pl = obrys(cof, luz), xs = pl.map((q) => q[0]), zs = pl.map((q) => q[1])
      plyta(nazwa, 3, y, 3, Math.max(...xs) - 3, t, Math.max(...zs) - 3, 'x', 'przód', { plan: pl })
    }
    const y0 = naNogach ? m.cokol : 0
    plyta('Bok', w - t, y0, 0, t, h - y0, d, 'y')
    plyta('Bok', 0, y0, w2 - t, d, h - y0, t, 'y')
    const opis = ukos ? 'ściąć skos' : 'wyciąć naroże'
    pozioma(`Wieniec dolny narożny, ${opis}`, m.cokol, 0)
    pozioma(`Wieniec górny narożny, ${opis}`, h - t, 0)
    const hp = h - m.cokol - 6, yp = (h + m.cokol) / 2
    box('hdf', w / 2, yp, 1.5, w - 6, hp, 3); box('hdf', 1.5, yp, w2 / 2, 3, hp, w2 - 6)
    b.hdf.push({ nazwa: 'Plecy', dl: hp, szer: w - 6 }, { nazwa: 'Plecy', dl: hp, szer: w2 - 6 })

    if (m.cokol > 0) {
      const r = d - 50, hc = m.cokol - 2, cok = (pl: Plan, dl: number) =>
        plyta('Cokół', 0, 0, 0, dl, hc, t, 'x', 'dół', { dekor: df, plan: pl })
      const kon = naNogach ? 0 : t
      if (ukos) {
        const dl = Math.hypot(w - r, w2 - r), nx = (w2 - r) / dl, nz = (w - r) / dl
        cok([[w - kon, r], [r, w2 - kon], [r - nx * t, w2 - kon - nz * t], [w - kon - nx * t, r - nz * t]], dl)
      } else {
        cok([[r - t, r - t], [w - kon, r - t], [w - kon, r], [r - t, r]], w - kon - r + t)
        cok([[r - t, r], [r, r], [r, w2 - kon], [r - t, w2 - kon]], w2 - kon - r)
      }
      if (naNogach) {
        okucie('Nóżka regulowana', 6)
        for (const [x, z] of [[60, 70], [w - 60, 70], [w - 60, d - 90], [60, w2 - 60], [d - 90, w2 - 60], [d - 110, d - 110]]) pret('czarne', x, m.cokol / 2, z, 34, m.cokol, 'y')
      }
    }

    const s = m.sekcje[0]
    podDrzwiami(s, kom, (od, doo) => {
      const y0 = od.fy0 + SZ, y1 = doo.fy1 - SZ, dl = Math.min(p.uchwyt === 'krawedz' ? 200 : 192, y1 - y0 - 60), yu = wysY(y0, y1, dl)
      if (ukos) {
        // drzwi opisane na płasko wzdłuż x i ustawione pod skosem; w prawym rogu strony zamieniają się w odbiciu
        const L = Math.hypot(w - d, w2 - d), prawe = (s.front !== 'lewe') === (rog.strona === 'lewy')
        const kat0 = Math.atan2(w2 - d, w - d)
        const px = prawe ? w : d, pz = prawe ? d : w2
        const r = ruch({ typ: 'zawias', x: px, z: zF - GF, kat: prawe ? 1 : -1, kat0 })
        przesuniecia.set(r, pz - d)
        const a = prawe ? px - L + SZ + 12 : px + SZ + 12, c = prawe ? px - SZ - 12 : px + L - SZ - 12
        plytaFrontu('Drzwi skośne', a, c, y0, y1, s.wyk, r)
        uchwyt(prawe ? a + 40 : c - 40, yu, true, dl, r, prawe ? a : c, 0)
        okucie('Zawias do szafki narożnej ukośnej', ileZawiasow(y1 - y0))
      } else {
        const A = ruch({ typ: 'zawias', x: w - SZ, z: zF, kat: 1 })
        plytaFrontu('Drzwi łamane', d + GF, w - SZ, y0, y1, s.wyk, A)
        const o = d + GF + tf
        const B = ruch({ typ: 'zawias', x: o, z: o, kat: 1, kat0: Math.PI / 2, rodzic: A })
        const c = o - 3, a = 2 * o - o - (w2 - SZ - o)
        plytaFrontu('Drzwi łamane', a, c, y0, y1, s.wyk, B)
        uchwyt(a + 40, yu, true, dl, B, a, 0)
        okucie('Zawias 165° do drzwi łamanych', ileZawiasow(y1 - y0)); okucie('Zawias łączący drzwi łamane', ileZawiasow(y1 - y0))
      }
    })

    for (const q of kom) {
      const { komora: k, y0, y1 } = q, hk = y1 - y0
      if (q.ki > 0) pozioma(`Półka stała narożna, ${opis}`, y0 - t, 0)
      if (k.typ === 'polki') {
        for (let i = 1; i <= k.n; i++) pozioma(`Półka narożna, ${opis}`, y0 + (hk + t) * (i / (k.n + 1)) - t, 22, 1)
        if (k.n) okucie('Podpórka półki', 6 * k.n)
      } else if (k.typ === 'karuzela') {
        const c = Math.min(w, w2) * 0.48, R = c - 30
        pret('okucie', c, (y0 + y1) / 2, c, 24, hk - 4, 'y')
        for (let i = 0; i < k.n; i++) {
          const y = y0 + 45 + ((hk - 60) * i) / k.n
          const luk = (r: number): Plan => Array.from({ length: 28 }, (_, j) => { const f = Math.PI / 2 + (j / 27) * Math.PI * 1.5; return [c + Math.cos(f) * r, c + Math.sin(f) * r] })
          const caly = (r: number): Plan => Array.from({ length: 36 }, (_, j) => { const f = (j / 36) * Math.PI * 2; return [c + Math.cos(f) * r, c + Math.sin(f) * r] })
          const pl: Plan = ukos ? [[c, c], ...caly(Math.min(R, 300)), caly(Math.min(R, 300))[0]] : [[c, c], ...luk(R)]
          b.detale.push({ k: 'bryla', mat: 'szare', plan: pl, x: 0, y, z: 0, sx: 0, sy: 16, sz: 0 })
          // relingi wzdłuż krawędzi półki
          for (let j = 1; j < pl.length - 1; j++) {
            const [ax, az] = pl[j], [bx, bz] = pl[j + 1], dx = bx - ax, dz = bz - az, dl = Math.hypot(dx, dz), g = 2
            b.detale.push({ k: 'bryla', mat: 'drut', plan: [[ax, az], [bx, bz], [bx - (dz / dl) * g * 2, bz + (dx / dl) * g * 2], [ax - (dz / dl) * g * 2, az + (dx / dl) * g * 2]], x: 0, y: y + 58, z: 0, sx: 0, sy: 6, sz: 0 })
          }
        }
        okucie(`Półki obrotowe do szafki narożnej ${Math.round(w)} × ${Math.round(w2)} mm, ${k.n} szt.`)
      } else if (k.typ === 'drazek') {
        const y = y1 - 60
        pret('okucie', (d / 2 + w - t) / 2, y, d / 2, 26, w - t - d / 2, 'x')
        pret('okucie', d / 2, y, (d + w2 - t) / 2, 26, w2 - t - d, 'z')
        ubrania(d * 0.95, w - t, y, d / 2, hk)
        okucie(`Drążek ${Math.round(w - t - d / 2)} mm z uchwytami`); okucie(`Drążek ${Math.round(w2 - t - d)} mm z uchwytami`)
      }
    }
    if (m.led) {
      const y = m.y > 900 ? m.cokol - 3 : h - t - 3
      box('led', w / 2 + 40, y, d - 60, w - 140, 5, 12); box('led', d - 60, y, w2 / 2 + 40, 12, 5, w2 - 140)
      okucie('Taśma LED z profilem', Math.round((w + w2 - 2 * d) / 100) / 10 + 1, 'm'); okucie('Zasilacz LED z włącznikiem')
    }
    // oś zawiasu leży na froncie korpusu, a drzwi opisano na wysokości prostego frontu
    for (const e of [...b.plyty, ...b.detale]) if (e.ruch !== undefined && przesuniecia.has(e.ruch)) e.z += przesuniecia.get(e.ruch)!
    for (const [r, dz] of przesuniecia) (b.ruchy[r] as { z: number }).z += dz
    if (rog.strona === 'prawy') odbij()
  }
  function odbij() {
    const W = m.w
    for (const e of b.plyty) { e.x = W - e.x - e.sx; if (e.plan) e.plan = e.plan.map(([x, z]) => [W - x, z]) }
    for (const e of b.detale) { e.x = W - e.x; if (e.plan) e.plan = e.plan.map(([x, z]) => [W - x, z]) }
    for (const r of b.ruchy) { if (r.typ === 'zawias') { r.x = W - r.x; r.kat = -r.kat; if (r.kat0) r.kat0 = -r.kat0 } }
  }

  /* ---------- pomocnicze kształty ---------- */
  function kosz(cx: number, y: number, cz: number, w: number, h: number, d: number, r?: number) {
    box('szare', cx, y + 3, cz, w, 5, d, r)
    for (const yy of [y + 6, y + h / 2, y + h]) {
      for (const z of [cz - d / 2, cz + d / 2]) pret('drut', cx, yy, z, 5, w, 'x', r)
      for (const x of [cx - w / 2, cx + w / 2]) pret('drut', x, yy, cz, 5, d, 'z', r)
    }
    for (const x of [cx - w / 2, cx + w / 2]) for (let i = 0; i <= 4; i++) pret('drut', x, y + h / 2, cz - d / 2 + (d * i) / 4, 4, h, 'y', r)
  }
  function pojemnik(cx: number, y: number, cz: number, w: number, h: number, d: number, r: number, mat: Mat) {
    const g = 4
    box(mat, cx, y + g / 2, cz, w, g, d, r)
    for (const s of [-1, 1]) { box(mat, cx + (s * (w - g)) / 2, y + h / 2, cz, g, h, d, r); box(mat, cx, y + h / 2, cz + (s * (d - g)) / 2, w, h, g, r) }
  }
  function ubrania(x0: number, x1: number, y: number, z: number, h: number, r?: number) {
    const n = Math.floor((x1 - x0 - 80) / 95)
    const mats: Mat[] = ['tkanina', 'szare', 'ciemne', 'tkanina', 'biale']
    for (let i = 0; i < n; i++) if (i % 5 !== 4) {
      const x = x0 + 60 + i * 95
      const dl = Math.min(h - 200, [760, 820, 700, 900, 780][i % 5])
      if (dl < 250) continue
      pret('drut', x, y - 18, z, 4, 70, 'y', r)
      box(mats[i % 5], x, y - 60 - dl / 2, z, 26, dl, Math.min(430, glCaly - 90), r)
    }
  }
  function naWierzchu(q: PolozenieKomory) {
    const typ = q.sekcja.naWierzchu!
    const cx = (q.x0 + q.x1) / 2
    const y = m.h + (m.blat ? BLAT : 0)
    if (typ === 'zlew') {
      const c = wycieciaZlewu(q), W = c.x1 - c.x0, D = c.z1 - c.z0, zc = (c.z0 + c.z1) / 2
      const g = 170
      for (const s of [-1, 1]) { box('stal', cx + (s * W) / 2, y - g / 2 + 2, zc, 3, g, D); box('stal', cx, y - g / 2 + 2, zc + (s * D) / 2, W, g, 3) }
      box('stal', cx, y - g, zc, W, 3, D); pret('czarne', cx, y - g + 3, zc, 70, 4, 'y')
      for (const s of [-1, 1]) { box('stal', cx + s * (W / 2 + 8), y + 1, zc, 16, 3, D + 32); box('stal', cx, y + 1, zc + s * (D / 2 + 8), W, 3, 16) }
      bateria(cx, y, c.z0 - 45, 300, 190)
      okucie('Zlewozmywak wpuszczany z baterią (po stronie klienta)')
    } else if (typ === 'plyta') {
      const W = Math.min(590, q.sekcja.w + 30), zc = m.d / 2 + 15
      box('szkloCzarne', cx, y + 3, zc, W, 6, 510)
      for (const [dx, dz, r] of [[-0.24, -115, 180], [0.24, -115, 210], [-0.24, 105, 210], [0.24, 105, 150]]) {
        pret('szare', cx + dx * W, y + 6.3, zc + dz, r, 0.6, 'y'); pret('szkloCzarne', cx + dx * W, y + 6.6, zc + dz, r - 5, 0.8, 'y')
      }
      okucie('Płyta indukcyjna 60 cm (po stronie klienta)')
    } else if (typ === 'umywalka') {
      const W = Math.min(q.sekcja.w + 10, 480), D = Math.min(m.d - 90, 360), zc = m.d / 2 + 40, H = 130
      for (const s of [-1, 1]) { box('biale', cx + (s * (W - 12)) / 2, y + H / 2, zc, 12, H, D); box('biale', cx, y + H / 2, zc + (s * (D - 12)) / 2, W - 24, H, 12) }
      box('biale', cx, y + 18, zc, W - 24, 36, D - 24); pret('stal', cx, y + 37, zc, 46, 4, 'y')
      bateria(cx, y, zc - D / 2 - 35, 270, 130)
      okucie('Umywalka nablatowa z baterią (po stronie klienta)')
    } else if (typ === 'siedzisko') {
      box('tkanina', (q.fx0 + q.fx1) / 2, y + 30, m.d / 2 + 8, q.fx1 - q.fx0 - 6, 60, m.d + 10)
      okucie(`Siedzisko tapicerowane ${Math.round(q.fx1 - q.fx0)} × ${m.d} mm`)
    } else {
      const W = 1230, H = 710
      box('szkloCzarne', cx, y + 60 + H / 2, m.d / 2, W, H, 28); box('czarne', cx, y + 8, m.d / 2, 420, 14, 200); box('czarne', cx, y + 40, m.d / 2 - 10, 60, 70, 30)
    }
  }
  function bateria(x: number, y: number, z: number, h: number, zasieg: number) {
    pret('okucie', x, y + 10, z, 46, 20, 'y'); pret('okucie', x, y + h / 2, z, 24, h, 'y')
    pret('okucie', x, y + h, z + zasieg / 2 - 5, 22, zasieg, 'z'); pret('okucie', x, y + h - 20, z + zasieg - 14, 22, 40, 'y')
    pret('okucie', x + 36, y + 60, z, 10, 60, 'x')
  }
}

export function wycieciaZlewu(q: PolozenieKomory) {
  const W = Math.min(q.sekcja.w - 40, 520), cx = (q.x0 + q.x1) / 2
  return { x0: cx - W / 2, x1: cx + W / 2, z0: 130, z1: 520 }
}

/* ---------- blaty ---------- */

export interface Blat {
  sciana: number; x0: number; x1: number; y: number
  /** przednia i tylna krawędź, licząc od pleców szafek */
  d: number; z0: number; dekor: string
  wyciecia: { x0: number; x1: number; z0: number; z1: number }[]
  moduly: string[]
  skosy?: [number, number][][]
  /** końce ścięte do skosu dachu, kształt od przodu */
  kliny: [number, number][][]
}
/** Długość blatu razem ze ściętymi końcami. */
export const dlugoscBlatu = (b: Blat) => Math.round(b.x1 - b.x0 + b.kliny.reduce((a, k) => a + Math.max(...k.map((q) => q[0])) - Math.min(...k.map((q) => q[0])), 0))

/** Sąsiadujące szafki o tej samej wysokości dostają jeden wspólny blat. */
export function blaty(p: Projekt): Blat[] {
  const wynik: Blat[] = []
  for (let s = 0; s < 4; s++) {
    const ms = p.moduly.flatMap((m) => { const o = m.blat && obszar(p, m, s), b = o && blatPodSkosem(p, m, o.x, o.w, s); return b ? [{ m, x: b.x0, w: b.x1 - b.x0, kliny: b.kliny }] : [] }).sort((a, b) => a.x - b.x)
    for (const { m, x, w, kliny } of ms) {
      const y = m.y + m.h
      const dek = plytaModulu(p, m, 'blat')
      let d = m.d + 42
      if (Math.abs(d - 600) < 5) d = 600
      const wyc = m.rog ? [] : polozenia(p, m).filter((q) => q.ki === 0 && q.sekcja.naWierzchu === 'zlew').map((q) => {
        const c = wycieciaZlewu(q); return { ...c, x0: c.x0 + m.x, x1: c.x1 + m.x }
      })
      for (const k of wneki(p, m)) wyc.push({ x0: k.x0 + m.x, x1: k.x1 + m.x, z0: 0, z1: k.d })
      const wycOk = wyc.filter((q) => q.x0 >= x - 1 && q.x1 <= x + w + 1)
      const ost = wynik.at(-1)
      if (ost && ost.sciana === s && Math.abs(ost.x1 - x) < 2 && ost.y === y && ost.d === d && ost.dekor === dek) {
        ost.x1 = x + w; ost.wyciecia.push(...wycOk); ost.kliny.push(...kliny); ost.moduly.push(m.id)
      } else wynik.push({ sciana: s, x0: x, x1: x + w, y, d, z0: s === WYSPA ? -20 - (p.wyspa?.nawis ?? 0) : 0, dekor: dek, wyciecia: wycOk, kliny: [...kliny], moduly: [m.id] })
      // przy ukośnym froncie blat zachodzi na skos
      if (s === 0 && m.rog?.front === 'ukosny') {
        const l = m.rog.strona === 'lewy', pl: [number, number][] = [[d, d], [m.w, d], [d, m.rog.w2]]
        wynik.at(-1)!.skosy = [...(wynik.at(-1)!.skosy ?? []), l ? pl : pl.map(([a, c]) => [p.sciany[0] - a, c])]
      }
    }
  }
  // w rogu blat ściany bocznej kończy się na krawędzi blatu ściany głównej
  for (const b of wynik) {
    if (!b.sciana || b.sciana === WYSPA) continue
    const W = p.sciany[b.sciana]
    for (const g of wynik) {
      if (g.sciana || Math.abs(g.y - b.y) > 5) continue
      if (b.sciana === 1 && g.x0 < 600) b.x1 = Math.min(b.x1, W - g.d)
      if (b.sciana === 2 && g.x1 > p.sciany[0] - 600) b.x0 = Math.max(b.x0, g.d)
    }
  }
  return wynik.filter((b) => b.x1 - b.x0 > 10)
}

/* ---------- zestawienia ---------- */

export interface Formatka { dekor: string; grubosc: number; dl: number; szer: number; ile: number; nazwa: string; okl: string; szafki: string }

export function formatki(p: Projekt): Formatka[] {
  const mapa = new Map<string, Formatka & { nr: Set<number> }>()
  ponumerowane(p).forEach(({ m, nr }) => {
    const b = zbuduj(p, m)
    for (const h of b.hdf) {
      const dl = Math.round(h.dl), szer = Math.round(h.szer), klucz = ['HDF', dl, szer, h.nazwa].join('|')
      const f = mapa.get(klucz)
      if (f) { f.ile++; f.nr.add(nr) } else mapa.set(klucz, { dekor: 'HDF', grubosc: 3, dl, szer, ile: 1, nazwa: h.nazwa, okl: 'bez', szafki: '', nr: new Set([nr]) })
    }
    for (const e of b.plyty) {
      if (e.gotowe) continue
      const wym: Record<Os, number> = { x: e.sx, y: e.sy, z: e.sz }
      const dl = Math.round(e.ciecie?.[0] ?? wym[e.usl])
      const inne = (['x', 'y', 'z'] as Os[]).filter((o) => o !== e.usl).map((o) => wym[o]).sort((a, b) => b - a)
      const szer = Math.round(e.ciecie?.[1] ?? inne[0]), g = e.ciecie ? e.sy : inne[1]
      const klucz = [e.dekor, g, dl, szer, e.nazwa, e.okl].join('|')
      const f = mapa.get(klucz)
      if (f) { f.ile++; f.nr.add(nr) } else mapa.set(klucz, { dekor: e.dekor, grubosc: g, dl, szer, ile: 1, nazwa: e.nazwa, okl: e.okl, szafki: '', nr: new Set([nr]) })
    }
  })
  return [...mapa.values()]
    .map(({ nr, ...f }) => ({ ...f, szafki: [...nr].join(', ') }))
    .sort((a, b) => Number(a.dekor === 'HDF') - Number(b.dekor === 'HDF') || a.dekor.localeCompare(b.dekor) || b.grubosc - a.grubosc || b.dl * b.szer - a.dl * a.szer)
}

/** Numeracja szafek: ściana po ścianie, od lewej, od dołu. */
export function ponumerowane(p: Projekt) {
  return [...p.moduly].sort((a, b) => a.sciana - b.sciana || a.x - b.x || a.y - b.y).map((m, i) => ({ m, nr: i + 1 }))
}

export function okuciaProjektu(p: Projekt): Okucie[] {
  const mapa = new Map<string, Okucie>()
  for (const m of p.moduly) for (const o of zbuduj(p, m).okucia) {
    const q = mapa.get(o.nazwa)
    if (q) q.ile = Math.round((q.ile + o.ile) * 10) / 10
    else mapa.set(o.nazwa, { ...o })
  }
  return [...mapa.values()].sort((a, b) => Number(a.nazwa.includes('po stronie klienta')) - Number(b.nazwa.includes('po stronie klienta')) || a.nazwa.localeCompare(b.nazwa, 'pl'))
}
