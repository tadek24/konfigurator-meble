import { dekor, gruboscPlyty } from './dekory'
import { elem, naW, wyp } from './katalog'
import type { ElementSciany, Komora, Modul, Projekt, Rog, Sekcja, Skos, StronaSkosu, WymiarySkosu, TypElementu, TypFrontu, TypNaWierzchu, TypWnetrza } from './typy'

let licznik = 0
export const nowyId = () => Date.now().toString(36).slice(-5) + (licznik++).toString(36) + Math.random().toString(36).slice(2, 5)

export const BLAT = 38
export const COKOL_KUCHNIA = 100

export const plytaModulu = (p: Projekt, m: Modul, rola: 'korpus' | 'front' | 'blat') => m.plyty[rola] ?? p.plyty[rola]
export const grubKorpusu = (p: Projekt, m: Modul) => gruboscPlyty(plytaModulu(p, m, 'korpus'))
export const nazwaPlyty = (id: string) => { if (id === 'HDF') return 'Płyta HDF'; const d = dekor(id); return `${d.nazwa} ${d.kod}` }

export const MIN_SEKCJA = 80
export const MIN_KOMORA = 60

/** Dopasowuje sumę wartości do celu. Element `stale[i]` nie zmienia się, o ile to możliwe. */
export function dopasuj(wart: number[], cel: number, stale: boolean[], min: number): number[] {
  const n = wart.length
  if (n === 1) return [Math.max(min, Math.round(cel))]
  let wolne = wart.map((_, i) => !stale[i])
  if (!wolne.some(Boolean)) wolne = wart.map((_, i) => i === n - 1)
  const sumaStalych = wart.reduce((s, v, i) => s + (wolne[i] ? 0 : v), 0)
  const ile = wolne.filter(Boolean).length
  const reszta = Math.max(ile * min, cel - sumaStalych)
  const sumaWolnych = wart.reduce((s, v, i) => s + (wolne[i] ? v : 0), 0) || 1
  const wynik = wart.map((v, i) => (wolne[i] ? Math.max(min, Math.round((v / sumaWolnych) * reszta)) : v))
  // nadwyżka z zaokrągleń i minimów trafia do największego wolnego pola
  const roznica = Math.round(cel) - wynik.reduce((a, b) => a + b, 0)
  if (roznica) {
    let k = -1
    wynik.forEach((v, i) => { if (wolne[i] && (k < 0 || v > wynik[k])) k = i })
    wynik[k] = Math.max(min, wynik[k] + roznica)
  }
  return wynik
}

export const wnetrzeW = (p: Projekt, m: Modul, ile = m.sekcje.length) => m.w - grubKorpusu(p, m) * (ile + 1)
/** `H` to wysokość sekcji w najwyższym miejscu, pod skosem mniejsza niż wysokość szafki. */
export const wnetrzeH = (p: Projekt, m: Modul, ile: number, H = m.h) => H - m.cokol - grubKorpusu(p, m) * (ile + 1)

/** Przelicza sekcje i komory po zmianie wymiarów. `pinS`/`pinK` to elementy, których wymiar ma zostać. */
export function przelicz(p: Projekt, m: Modul, pinS?: string, pinK?: string) {
  const ws = dopasuj(m.sekcje.map((s) => s.w), wnetrzeW(p, m), m.sekcje.map((s) => s.id === pinS), MIN_SEKCJA)
  const t = grubKorpusu(p, m), pr = profil(p, m)
  let x = t
  m.sekcje.forEach((s, i) => {
    s.w = ws[i]
    const H = pr ? Math.round(zakresGory(pr, i ? x - t / 2 : 0, i === ws.length - 1 ? m.w : x + s.w + t / 2)[1]) : m.h
    x += s.w + t
    const hs = dopasuj(
      s.komory.map((k) => k.h), wnetrzeH(p, m, s.komory.length, H),
      s.komory.map((k) => k.id === pinK || !!wyp(k.typ).stala), MIN_KOMORA,
    )
    s.komory.forEach((k, j) => (k.h = hs[j]))
  })
}

export interface PolozenieKomory {
  sekcja: Sekcja; komora: Komora; si: number; ki: number
  x0: number; x1: number; y0: number; y1: number
  /** obszar frontu */
  fx0: number; fx1: number; fy0: number; fy1: number
}

/** Współrzędne komór względem lewego dolnego rogu szafki. */
export function polozenia(p: Projekt, m: Modul): PolozenieKomory[] {
  const t = grubKorpusu(p, m)
  const wynik: PolozenieKomory[] = []
  const pr = profil(p, m)
  let x = t
  m.sekcje.forEach((s, si) => {
    const fx0 = si === 0 ? 0 : x - t / 2, fx1 = si === m.sekcje.length - 1 ? m.w : x + s.w + t / 2
    const H = pr ? Math.round(zakresGory(pr, fx0, fx1)[1]) : m.h
    let y = m.cokol + t
    s.komory.forEach((k, ki) => {
      const ost = ki === s.komory.length - 1
      wynik.push({
        sekcja: s, komora: k, si, ki, x0: x, x1: x + s.w, y0: y, y1: y + k.h,
        fx0, fx1,
        fy0: ki === 0 ? m.cokol : y - t / 2, fy1: ost ? H : y + k.h + t / 2,
      })
      y += k.h + t
    })
    x += s.w + t
  })
  return wynik
}

/** Czy komora ma własny front (szuflada, cargo…), a nie drzwi sekcji. */
export const wlasnyFront = (m: Modul, k: Komora) => !!wyp(k.typ).wlasnyFront && !k.wewn && !m.przesuwne
/** Zmywarka na całą szafkę stoi luzem między sąsiadami: bez boków, tylko front, cokół i blat. */
export const bezKorpusu = (m: Modul) => m.sekcje.length === 1 && m.sekcje[0].komory.length === 1 && m.sekcje[0].komory[0].typ === 'zmywarka'
export const otwartaKomora = (s: Sekcja, k: Komora) => !!k.otwarta || !!wyp(k.typ).bezFrontu || s.front === 'brak'

export const komora = (typ: TypWnetrza, h = 300, n?: number, reszta: Partial<Komora> = {}): Komora => ({
  id: nowyId(), typ, h, n: n ?? (typ === 'szuflady' ? 3 : typ === 'polki' ? 1 : wyp(typ).n?.[0] ?? 1), ...reszta,
})
export const sekcja = (w: number, komory: Komora[], reszta: Partial<Sekcja> = {}): Sekcja => ({
  id: nowyId(), w, front: w > 600 ? 'para' : 'lewe', wyk: 'plyta', komory, ...reszta,
})

/* ---------- ściany, kolizje ---------- */

export interface Prost { x: number; y: number; w: number; h: number }
export const nachodza = (a: Prost, b: Prost) => a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1

export const WYSPA = 3
/** numer „ściany” oznaczający wysokość pomieszczenia */
export const WYSOKOSC = 9
export const scianyPokoju = (p: Projekt) => (p.uklad === 'prosta' ? [0] : p.uklad === 'L' ? [0, 1] : [0, 1, 2])
/** Wszystko, na czym można rysować szafki: ściany i wyspa. */
export const scianyProjektu = (p: Projekt) => [...scianyPokoju(p), ...(p.wyspa ? [WYSPA] : [])]
export const nazwySciany = ['Ściana główna', 'Ściana lewa', 'Ściana prawa', 'Wyspa']
export const wysokoscSciany = (p: Projekt, sciana: number) => (sciana === WYSPA ? 1200 : p.wysokosc)

/* ---------- skosy ---------- */

/** odstęp szafki od skosu */
export const LUZ_SKOSU = 5
/** najniższy bok szafki pod skosem, licząc od wieńca dolnego */
const MIN_BOK = 120
/** Końce ścian, które nie są rogiem pomieszczenia, więc może przy nich być skos. */
export const wolneKonce = (p: Projekt): StronaSkosu[] =>
  p.uklad === 'prosta' ? [{ sciana: 0, strona: 'lewy' }, { sciana: 0, strona: 'prawy' }]
    : p.uklad === 'L' ? [{ sciana: 1, strona: 'lewy' }, { sciana: 0, strona: 'prawy' }]
      : [{ sciana: 1, strona: 'lewy' }, { sciana: 2, strona: 'prawy' }]

/** Wysokość sufitu nad punktem x ściany. */
export function sufit(p: Projekt, sciana: number, x: number) {
  const H = wysokoscSciany(p, sciana)
  let v = H
  for (const s of p.skosy) if (s.sciana === sciana) {
    const d = s.strona === 'lewy' ? x : p.sciany[sciana] - x
    if (d < s.od + s.w) v = Math.min(v, s.h + ((H - s.h) * Math.max(0, d - s.od)) / s.w)
  }
  return v
}
/** Miejsca, w których sufit się załamuje. */
export const zalamania = (p: Projekt, sciana: number) => p.skosy.filter((s) => s.sciana === sciana).flatMap((s) => [s.od, s.od + s.w].filter((d) => d > 0).map((d) => (s.strona === 'lewy' ? d : p.sciany[sciana] - d)))

export type Profil = [number, number][]
/** Górna krawędź szafki jako łamana w jej układzie, albo null, gdy skos jej nie dotyka. */
export function profil(p: Projekt, m: Modul): Profil | null {
  if (m.rog || !p.skosy.some((s) => s.sciana === m.sciana)) return null
  const g = (x: number) => Math.min(m.h, sufit(p, m.sciana, m.x + x) - m.y - LUZ_SKOSU)
  if (g(0) > m.h - 0.5 && g(m.w) > m.h - 0.5) return null
  const xs = new Set([0, m.w, ...zalamania(p, m.sciana).map((x) => x - m.x)])
  for (const s of p.skosy) if (s.sciana === m.sciana) {
    // tu skos schodzi poniżej wysokości szafki
    const d = s.od + ((m.h + m.y + LUZ_SKOSU - s.h) * s.w) / (wysokoscSciany(p, m.sciana) - s.h)
    xs.add((s.strona === 'lewy' ? d : p.sciany[m.sciana] - d) - m.x)
  }
  return [...xs].filter((x) => x >= 0 && x <= m.w).sort((a, b) => a - b).map((x): [number, number] => [x, g(x)])
}
export function goraW(pr: Profil, x: number) {
  for (let i = 1; i < pr.length; i++) if (x <= pr[i][0]) { const [a, b] = [pr[i - 1], pr[i]]; return b[0] - a[0] < 0.01 ? Math.min(a[1], b[1]) : a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]) }
  return pr[pr.length - 1][1]
}
/** Najniższy i najwyższy punkt górnej krawędzi między x0 a x1. */
export function zakresGory(pr: Profil, x0: number, x1: number): [number, number] {
  const v = [goraW(pr, x0), goraW(pr, x1), ...pr.filter(([x]) => x > x0 && x < x1).map((q) => q[1])]
  return [Math.min(...v), Math.max(...v)]
}
/** Grubość płyty mierzona pionowo na najbardziej stromym kawałku skosu. */
export function gruboscPodSkosem(pr: Profil, t: number) {
  let k = 0
  for (let i = 1; i < pr.length; i++) if (pr[i][0] - pr[i - 1][0] > 1) k = Math.max(k, Math.abs((pr[i][1] - pr[i - 1][1]) / (pr[i][0] - pr[i - 1][0])))
  return t * Math.hypot(1, k)
}
/* Skrzydło otworzy się pod skosem tylko wtedy, gdy wisi na swojej wyższej krawędzi:
   każdy jego punkt przechodzi wtedy pod coraz wyższy sufit. */
export interface DrzwiPodSkosem { typ: TypFrontu | 'lamaneLewe' | 'lamanePrawe'; /** żadna krawędź nie jest najwyższa, np. szczyt wypada w środku skrzydła */ zablokowane?: boolean }
/** Jak naprawdę wiszą drzwi zajmujące x0…x1 i sięgające do y1. Bez skosu tak, jak wybrał użytkownik. */
export function drzwiPodSkosem(pr: Profil | null, front: TypFrontu, x0: number, x1: number, y1: number): DrzwiPodSkosem {
  if (!pr || front === 'brak' || front === 'zaslepka' || zakresGory(pr, x0, x1)[0] >= y1 - 0.5) return { typ: front }
  const gora = (x: number) => Math.min(y1, goraW(pr, x))
  const maks = (a: number, b: number) => Math.min(y1, zakresGory(pr, a, b)[1])
  const lewa = (a: number, b: number) => maks(a, b) <= gora(a) + 2, prawa = (a: number, b: number) => maks(a, b) <= gora(b) + 2
  const sr = (x0 + x1) / 2
  if (front === 'para' && lewa(x0, sr) && prawa(sr, x1)) return { typ: 'para' }
  const L = lewa(x0, x1), P = prawa(x0, x1)
  if (!L && !P) return { typ: front === 'klapa' ? 'lewe' : front, zablokowane: true }
  // szerokie drzwi składają się na pół, bo na środku nie ma do czego przykręcić zawiasów
  if (x1 - x0 > MAX_SKRZYDLO) return { typ: L ? 'lamaneLewe' : 'lamanePrawe' }
  if (front === 'prawe') return { typ: P ? 'prawe' : 'lewe' }
  return { typ: L ? 'lewe' : 'prawe' }
}
const MAX_SKRZYDLO = 620

/** Grupy sąsiednich komór sekcji zakrywane jednymi drzwiami. */
export function grupyDrzwi(m: Modul, s: Sekcja, qs: PolozenieKomory[]): [PolozenieKomory, PolozenieKomory][] {
  const zakryta = (q?: PolozenieKomory) => !!q && !wlasnyFront(m, q.komora) && !otwartaKomora(s, q.komora)
  const wynik: [PolozenieKomory, PolozenieKomory][] = []
  let start: PolozenieKomory | null = null
  qs.forEach((q, i) => {
    if (zakryta(q) && !start) start = q
    if (start && !zakryta(qs[i + 1])) { wynik.push([start, q]); start = null }
  })
  return wynik
}
/** Drzwi szafki, które pod skosem wiszą inaczej, niż wybrano. */
export function drzwiZeSkosem(p: Projekt, m: Modul): { sekcja: Sekcja; x0: number; x1: number; d: DrzwiPodSkosem }[] {
  const pr = profil(p, m)
  if (!pr || m.przesuwne) return []
  const ks = polozenia(p, m)
  return m.sekcje.flatMap((s) => grupyDrzwi(m, s, ks.filter((q) => q.sekcja.id === s.id)).map(([a, b]) => ({ sekcja: s, x0: a.fx0, x1: a.fx1, d: drzwiPodSkosem(pr, s.front, a.fx0, a.fx1, b.fy1) })))
    .filter((q) => q.d.typ !== q.sekcja.front || q.d.zablokowane)
}

/** Po zmianie skosu albo przesunięciu szafki wnętrze dopasowuje się do nowej wysokości. */
export const przeliczWszystko = (p: Projekt) => p.moduly.forEach((m) => przelicz(p, m))

function podSufitem(p: Projekt, m: Modul) {
  if (!p.skosy.length) return true
  if (obszary(p, m).every((o) => Math.min(sufit(p, o.sciana, o.x), sufit(p, o.sciana, o.x + o.w)) >= m.y + pelnaWysokosc(m) - 1)) return true
  if (m.rog || m.przesuwne) return false
  const pr = profil(p, m)
  return !pr || Math.min(pr[0][1], pr[pr.length - 1][1]) - m.cokol >= MIN_BOK
}

/** Gdzie przedłużona linia skosu przecina poziom `y`, licząc od krawędzi ściany. */
const przeciecie = (p: Projekt, s: Skos, y: number) => s.od + ((y + LUZ_SKOSU - s.h) * s.w) / (wysokoscSciany(p, s.sciana) - s.h)
/** Blat szafki docięty do skosu: pełny odcinek i kliny na ściętych końcach. Null, gdy nic z niego nie zostaje. */
export function blatPodSkosem(p: Projekt, m: Modul, x: number, w: number, sciana: number): { x0: number; x1: number; kliny: [number, number][][] } | null {
  let x0 = x, x1 = x + w
  const y = m.y + m.h, W = p.sciany[sciana]
  const kliny: [number, number][][] = []
  for (const s of p.skosy) if (s.sciana === sciana) {
    if (s.h >= y + BLAT + LUZ_SKOSU) continue
    if (y + BLAT + LUZ_SKOSU > wysokoscSciany(p, sciana)) return null
    // klin zaczyna się najwcześniej tam, gdzie kończy się niski, płaski odcinek
    const dol = przeciecie(p, s, y), gora = przeciecie(p, s, y + BLAT), pocz = Math.max(dol, s.od)
    if (s.strona === 'lewy' && gora > x0) {
      const a = Math.max(x, pocz)
      if (gora - a > 1) kliny.push([[a, y], [gora, y], [gora, y + BLAT], ...(a > dol ? [[a, y + (BLAT * (a - dol)) / (gora - dol)] as [number, number]] : [])])
      x0 = gora
    }
    if (s.strona === 'prawy' && W - gora < x1) {
      const a = Math.min(x + w, W - pocz)
      if (a - (W - gora) > 1) kliny.push([[W - gora, y], [a, y], ...(a < W - dol ? [[a, y + (BLAT * (W - dol - a)) / (gora - dol)] as [number, number]] : []), [W - gora, y + BLAT]])
      x1 = W - gora
    }
  }
  return x1 - x0 < 60 ? null : { x0, x1, kliny }
}

/* ---------- wyspa ---------- */

export interface Plan { x: number; z: number; w: number; d: number }
export const GLEBOKOSC_WYSPY = 600
/** Punkt z układu wyspy (x wzdłuż, z ku frontom) w rzucie pomieszczenia. */
export function punktWyspy(p: Projekt, x: number, z: number): [number, number] {
  const w = p.wyspa!, a = (w.obrot * Math.PI) / 180, dx = x - p.sciany[WYSPA] / 2, dz = z - GLEBOKOSC_WYSPY / 2
  return [w.x + dx * Math.cos(a) + dz * Math.sin(a), w.z - dx * Math.sin(a) + dz * Math.cos(a)]
}
const ramka = (a: [number, number], b: [number, number]): Plan => ({ x: Math.min(a[0], b[0]), z: Math.min(a[1], b[1]), w: Math.abs(a[0] - b[0]), d: Math.abs(a[1] - b[1]) })
/** Ślad szafki na podłodze. Narożna zwraca dwa prostokąty. */
export function rzuty(p: Projekt, m: Modul): Plan[] {
  const gl = m.blat ? Math.max(m.d + 42, 0) : pelnaGlebokosc(m)
  if (m.sciana === WYSPA) return p.wyspa ? [ramka(punktWyspy(p, m.x, -20 - (m.blat ? p.wyspa.nawis : 0)), punktWyspy(p, m.x + m.w, gl))] : []
  return obszary(p, m).map((o) => o.sciana === 0 ? { x: o.x, z: 0, w: o.w, d: gl }
    : o.sciana === 1 ? { x: 0, z: p.sciany[1] - o.x - o.w, w: gl, d: o.w } : { x: p.sciany[0] - gl, z: o.x, w: gl, d: o.w })
}
export function rzutWyspy(p: Projekt): Plan | null {
  if (!p.wyspa) return null
  const r = p.moduly.filter((m) => m.sciana === WYSPA).flatMap((m) => rzuty(p, m))
  if (!r.length) return ramka(punktWyspy(p, 0, 0), punktWyspy(p, p.sciany[WYSPA], GLEBOKOSC_WYSPY))
  const x = Math.min(...r.map((q) => q.x)), z = Math.min(...r.map((q) => q.z))
  return { x, z, w: Math.max(...r.map((q) => q.x + q.w)) - x, d: Math.max(...r.map((q) => q.z + q.d)) - z }
}
/** Najwęższe przejście wokół wyspy; ujemne, gdy na coś nachodzi. */
export function przejscie(p: Projekt): number {
  const w = rzutWyspy(p)
  if (!w) return Infinity
  const inne = p.moduly.filter((m) => m.sciana !== WYSPA && m.y < 900).flatMap((m) => rzuty(p, m))
  for (const e of p.elementy) if (e.d > 0 && e.y < 900) inne.push(e.sciana === 0 ? { x: e.x, z: 0, w: e.w, d: e.d } : e.sciana === 1 ? { x: 0, z: p.sciany[1] - e.x - e.w, w: e.d, d: e.w } : { x: p.sciany[0] - e.d, z: e.x, w: e.d, d: e.w })
  let v = w.z
  if (p.uklad !== 'prosta') v = Math.min(v, w.z < p.sciany[1] ? w.x : Infinity)
  if (p.uklad === 'U') v = Math.min(v, w.z < p.sciany[2] ? p.sciany[0] - w.x - w.w : Infinity)
  for (const o of inne) {
    const dx = Math.max(o.x - w.x - w.w, w.x - o.x - o.w), dz = Math.max(o.z - w.z - w.d, w.z - o.z - o.d)
    v = Math.min(v, dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz))
  }
  return v
}
export const wyspaPasuje = (p: Projekt) => !p.wyspa || przejscie(p) >= -1

export const pelnaGlebokosc = (m: Modul) => m.d + 22
export const pelnaWysokosc = (m: Modul) => m.h + (m.blat ? BLAT : 0)

/** Które miejsce na których ścianach zajmuje szafka. Narożna stoi przy dwóch naraz. */
export function obszary(p: Projekt, m: Modul): { sciana: number; x: number; w: number }[] {
  if (!m.rog) return [{ sciana: m.sciana, x: m.x, w: m.w }]
  return [
    { sciana: 0, x: m.x, w: m.w },
    m.rog.strona === 'lewy' ? { sciana: 1, x: p.sciany[1] - m.rog.w2, w: m.rog.w2 } : { sciana: 2, x: 0, w: m.rog.w2 },
  ]
}
export const obszar = (p: Projekt, m: Modul, sciana: number) => obszary(p, m).find((o) => o.sciana === sciana)

/** Ile co najmniej musi zostać z głębokości szafki (z frontem) przed kominem, żeby dało się go zabudować. */
const PRZED_KOMINEM = 82
export const LUZ_KOMINA = 10
export interface Wneka { x0: number; x1: number; d: number }
/** Kominy schowane za szafką, w jej układzie: zakres szerokości i głębokość wycięcia. */
export const wneki = (p: Projekt, m: Modul): Wneka[] => m.rog ? [] : p.elementy
  .filter((e) => e.typ === 'komin' && e.sciana === m.sciana && e.x < m.x + m.w - 1 && m.x < e.x + e.w - 1)
  .map((e) => ({ x0: Math.max(0, e.x - m.x - LUZ_KOMINA), x1: Math.min(m.w, e.x + e.w - m.x + LUZ_KOMINA), d: e.d + LUZ_KOMINA }))
/** Głębokość, którą komin zabiera między x0 a x1 szafki. */
export const zabranaGlebokosc = (w: Wneka[], x0: number, x1: number) => Math.max(0, ...w.filter((q) => q.x0 < x1 - 0.5 && x0 < q.x1 - 0.5).map((q) => q.d))

type Przeszkoda = Prost & { rog?: boolean; id: string }
/** Zajęte prostokąty na ścianie: szafki, okna, drzwi i to, co wystaje z sąsiedniej ściany w rogu. */
export function przeszkody(p: Projekt, sciana: number, bez?: string, glebokosc?: number, zabudowaKomina = true): Przeszkoda[] {
  const ja = p.moduly.find((m) => m.id === bez)
  const komin = p.elementy.find((e) => e.id === bez && e.typ === 'komin')
  // w rogu liczy się głębokość tego, co ma tu stanąć
  const moja = (glebokosc ?? (ja ? pelnaGlebokosc(ja) : 582)) - 1
  const wynik: Przeszkoda[] = []
  const W = p.sciany[sciana]
  const zRogu = (id: string, s: number, x: number, w: number, y: number, h: number, gl: number) => {
    const lewy = (sciana === 0 && s === 1 && p.sciany[1] - x - w < moja) || (sciana === 2 && s === 0 && p.sciany[0] - x - w < moja)
    const prawy = (sciana === 0 && s === 2 && x < moja) || (sciana === 1 && s === 0 && x < moja)
    if (lewy || prawy) wynik.push({ id, x: lewy ? 0 : W - gl, y, w: gl, h, rog: true })
  }
  for (const m of p.moduly) {
    if (m.id === bez) continue
    // komin może wejść za dostatecznie głęboką szafkę
    if (komin && !m.rog && m.sciana === sciana && pelnaGlebokosc(m) - komin.d >= PRZED_KOMINEM) continue
    const o = obszar(p, m, sciana)
    if (o) wynik.push({ id: m.id, x: o.x, y: m.y, w: o.w, h: pelnaWysokosc(m) })
    else if (!m.rog) zRogu(m.id, m.sciana, m.x, m.w, m.y, pelnaWysokosc(m), pelnaGlebokosc(m))
  }
  for (const e of p.elementy) {
    if (e.id === bez) continue
    if (zabudowaKomina && !ja?.rog && e.typ === 'komin' && e.sciana === sciana && moja + 1 - e.d >= PRZED_KOMINEM) continue
    if (e.sciana === sciana) wynik.push({ id: e.id, x: e.x, y: e.y, w: e.w, h: e.h })
    else zRogu(e.id, e.sciana, e.x, e.w, e.y, e.h, Math.max(20, e.d))
  }
  return wynik
}

export function koliduje(p: Projekt, sciana: number, r: Prost, bez?: string, glebokosc?: number, zabudowaKomina = true) {
  if (r.x < -1 || r.x + r.w > p.sciany[sciana] + 1 || r.y < -1 || r.y + r.h > wysokoscSciany(p, sciana) + 1) return true
  return przeszkody(p, sciana, bez, glebokosc, zabudowaKomina).some((o) => nachodza(o, r))
}
export const kolidujeModul = (p: Projekt, m: Modul) =>
  !podSufitem(p, m) || obszary(p, m).some((o) => koliduje(p, o.sciana, { x: o.x, y: m.y, w: o.w, h: pelnaWysokosc(m) }, m.id, pelnaGlebokosc(m), !m.rog))
const kolidujeElement = (p: Projekt, e: ElementSciany) =>
  (e.typ !== 'komin' && Math.min(sufit(p, e.sciana, e.x), sufit(p, e.sciana, e.x + e.w)) < e.y + e.h - 1) || koliduje({ ...p, elementy: [...p.elementy.filter((q) => q.id !== e.id), e] }, e.sciana, e, e.id, Math.max(2, e.d), false)
export const wszystkoSieMiesci = (p: Projekt) => !p.moduly.some((m) => kolidujeModul(p, m)) && !p.elementy.some((e) => kolidujeElement(p, e)) && wyspaPasuje(p)

/** Szafki narożne zawsze trzymają się swojego rogu. */
export function dosunRogi(p: Projekt) {
  for (const m of p.moduly) if (m.rog) { m.sciana = 0; m.x = m.rog.strona === 'lewy' ? 0 : p.sciany[0] - m.w }
}

/** Zmienia szerokość ściany albo wysokość pomieszczenia (i = WYSOKOSC). Zwraca false, gdy meble się nie mieszczą. */
export function zmienSciane(p: Projekt, i: number, v: number): boolean {
  if (i === WYSOKOSC) p.wysokosc = v
  else {
    const d = v - p.sciany[i]
    p.sciany[i] = v
    // na lewej ścianie róg jest z prawej strony, więc meble trzymają się rogu
    if (i === 1) for (const q of [...p.moduly, ...p.elementy]) if (q.sciana === 1) q.x += d
  }
  for (const e of p.elementy) if (e.typ === 'komin' && i === WYSOKOSC) e.h = v
  if (p.skosy.some((s) => s.h > wysokoscSciany(p, s.sciana) - 100) || skosyZaDlugie(p)) return false
  dosunRogi(p)
  if (p.skosy.length) przeliczWszystko(p)
  return wszystkoSieMiesci(p)
}

const skosyZaDlugie = (p: Projekt) => [0, 1, 2].some((i) => p.skosy.filter((s) => s.sciana === i).reduce((a, s) => a + s.od + s.w, 0) > p.sciany[i] + 1)

/** Wolne miejsce najbliżej podanego x, z tych, które przylegają do sąsiadów. */
export function najblizszeWolne(p: Projekt, sciana: number, x: number, w: number, bez: string, gl: number, wolne: (x: number) => boolean, zasieg = 900): number | null {
  const W = p.sciany[sciana]
  const kand = [x, 0, W - w, ...przeszkody(p, sciana, bez, gl).flatMap((o) => [o.x + o.w, o.x - w]), ...zalamania(p, sciana).flatMap((z) => [z, z - w])]
    .filter((v) => v >= 0 && v <= W - w && Math.abs(v - x) <= zasieg).sort((a, b) => Math.abs(a - x) - Math.abs(b - x))
  return kand.find(wolne) ?? null
}

/** Szafki zostają na swoich miejscach i są docinane do skosu. Zwraca opis zmian albo null, gdy się nie da. */
function dopasujDoSkosow(p: Projekt): string[] | null {
  const zmiany: string[] = []
  for (const m of [...p.moduly]) {
    if (podSufitem(p, m)) continue
    if (m.rog) return null
    if (m.przesuwne) {
      m.przesuwne = 0; przelicz(p, m)
      zmiany.push('drzwi przesuwne zamieniłem na uchylne, bo przesuwne nie wejdą pod skos')
      if (podSufitem(p, m)) continue
    }
    // róg szafki wypada całkiem poza skosem: odcina się go pionowo, reszta stoi tam, gdzie stała
    const dosc = (x: number) => sufit(p, m.sciana, x) >= m.y + LUZ_SKOSU + m.cokol + MIN_BOK + 1
    let a = m.x, b = m.x + m.w
    while (a < b && !dosc(a)) a += 5
    while (b > a && !dosc(b)) b -= 5
    if (b - a < 150) {
      p.moduly = p.moduly.filter((q) => q.id !== m.id)
      zmiany.push(`usunąłem szafkę ${m.y >= 900 ? 'wiszącą' : 'stojącą'}, która była w całości ponad skosem`)
      continue
    }
    const odLewej = a > m.x
    m.x = a; m.w = b - a
    // gdy zostało mało miejsca, znikają wnęki od strony skosu
    while (m.sekcje.length > 1 && granice(p, m).minW > m.w) odLewej ? m.sekcje.shift() : m.sekcje.pop()
    przelicz(p, m)
    zmiany.push(`szafka, która wychodziła poza skos, ma teraz ${Math.round(m.w)} mm szerokości`)
  }
  // okna i drzwi nie da się dociąć, więc odsuwają się od skosu
  for (const e of p.elementy) {
    if (!kolidujeElement(p, e)) continue
    const x = najblizszeWolne(p, e.sciana, e.x, e.w, e.id, Math.max(2, e.d), (v) => !kolidujeElement(p, { ...e, x: v }), 99999)
    if (x === null) return null
    zmiany.push(`${elem(e.typ).biernik} przesunąłem o ${Math.round(Math.abs(x - e.x))} mm`)
    e.x = x
  }
  return zmiany
}

/** Dodaje albo zmienia skos i dopasowuje do niego meble. Zwraca opis zmian, a null, gdy coś się nie zmieści. */
export function skosZDopasowaniem(p: Projekt, gdzie: StronaSkosu, z: WymiarySkosu): string[] | null {
  p.skosy = [...p.skosy.filter((s) => s.sciana !== gdzie.sciana || s.strona !== gdzie.strona), { sciana: gdzie.sciana, strona: gdzie.strona, h: z.h, w: z.w, od: z.od }]
  // dwa skosy na jednej ścianie dzielą się miejscem: ustawiany ma pierwszeństwo
  const drugi = p.skosy.find((s) => s.sciana === gdzie.sciana && s.strona !== gdzie.strona)
  const nowy = p.skosy[p.skosy.length - 1], W = p.sciany[gdzie.sciana], min = drugi ? 200 : 0
  nowy.w = Math.min(nowy.w, W - min)
  nowy.od = Math.max(0, Math.min(nowy.od, W - min - nowy.w))
  if (drugi) {
    const zostaje = W - nowy.od - nowy.w
    drugi.od = Math.max(0, Math.min(drugi.od, zostaje - drugi.w))
    drugi.w = Math.min(drugi.w, zostaje)
  }
  przeliczWszystko(p)
  const zmiany = dopasujDoSkosow(p)
  return zmiany && wszystkoSieMiesci(p) ? zmiany : null
}
export const opisDopasowania = (z: string[]) => { const t = [...new Set(z)].join(', '); return t ? `${t[0].toUpperCase()}${t.slice(1)}.` : '' }

/** Dodaje, zmienia albo (null) usuwa skos. */
export function ustawSkos(p: Projekt, gdzie: StronaSkosu, z: WymiarySkosu | null): boolean {
  p.skosy = p.skosy.filter((s) => s.sciana !== gdzie.sciana || s.strona !== gdzie.strona)
  if (z) p.skosy.push({ ...gdzie, ...z })
  if (skosyZaDlugie(p)) return false
  przeliczWszystko(p)
  return wszystkoSieMiesci(p)
}

const zaokr = (v: number, k = 10) => Math.round(v / k) * k

/** Przyciąga wartość do najbliższej z listy, gdy jest w zasięgu. */
export function przyciagnij(v: number, cele: number[], zasieg: number) {
  let best = zaokr(v), d = zasieg
  for (const c of cele) if (Math.abs(c - v) < d) { d = Math.abs(c - v); best = c }
  return best
}

export function celeX(p: Projekt, sciana: number, bez?: string) {
  const c = [0, p.sciany[sciana], ...zalamania(p, sciana)]
  for (const o of przeszkody(p, sciana, bez)) c.push(o.x, o.x + o.w)
  return c
}

/* ---------- z narysowanego prostokąta robi się szafka ---------- */

export function celeY(p: Projekt, sciana: number, bez?: string) {
  const c = [0, wysokoscSciany(p, sciana)]
  for (const m of p.moduly) if (obszar(p, m, sciana) && m.id !== bez) c.push(m.y, m.y + m.h)
  for (const e of p.elementy) if (e.sciana === sciana && e.id !== bez) c.push(e.y, e.y + e.h)
  if (p.kategoria === 'kuchnia') c.push(820, 1440, 2160)
  if (p.kategoria === 'lazienka') c.push(300, 800)
  return c
}

/** Pierwsze wolne miejsce na ścianie, od lewej. */
export function wolneMiejsce(p: Projekt, sciana: number, w: number, h: number, y: number): number | null {
  const kandydaci = [0, ...przeszkody(p, sciana).map((o) => o.x + o.w)].sort((a, b) => a - b)
  for (const x of kandydaci) if (!koliduje(p, sciana, { x, y, w, h })) return x
  return null
}

export function szafkaZProstokata(p: Projekt, sciana: number, r: Prost): Modul {
  const m: Modul = {
    id: nowyId(), sciana, x: r.x, y: r.y, w: r.w, h: r.h, d: 560, cokol: 0, blat: false, led: false,
    przesuwne: 0, przesuwneLustro: false, plyty: {}, sekcje: [],
  }
  const naPodlodze = r.y < 1
  const wisi = r.y >= 1100
  const ile = (max: number) => Math.max(1, Math.ceil((r.w - 60) / max))
  const powtorz = (n: number, f: (i: number) => Sekcja) => Array.from({ length: n }, (_, i) => f(i))
  // sąsiednie drzwi otwierają się od środka
  const strona = (i: number, n: number): Sekcja['front'] => (n === 1 ? 'lewe' : i % 2 ? 'prawe' : 'lewe')

  switch (p.kategoria) {
    case 'kuchnia': {
      if (naPodlodze) m.cokol = Math.min(COKOL_KUCHNIA, r.h / 4)
      if (naPodlodze && r.h < 1150) {
        m.d = 560; m.blat = true
        const n = ile(900)
        m.sekcje = powtorz(n, (i) => sekcja(r.w / n, [komora('polki', 600, 1)], { front: r.w / n > 600 ? 'para' : strona(i, n) }))
      } else if (naPodlodze) {
        m.d = 580
        const n = ile(900)
        m.sekcje = powtorz(n, (i) => sekcja(r.w / n, [komora('polki', 1250, 3), komora('polki', 700, 1)], { front: r.w / n > 600 ? 'para' : strona(i, n) }))
      } else {
        m.d = 320
        const n = ile(800)
        m.sekcje = powtorz(n, (i) => sekcja(r.w / n, [komora('polki', 600, r.h > 450 ? 2 : 1)], { front: r.h < 420 ? 'klapa' : r.w / n > 600 ? 'para' : strona(i, n) }))
      }
      break
    }
    case 'szafa': {
      m.d = 600
      if (naPodlodze) m.cokol = 80
      const n = ile(950)
      m.sekcje = powtorz(n, (i) => {
        const front = r.w / n > 600 ? 'para' : strona(i, n)
        if (r.h < 1300) return sekcja(r.w / n, [komora('polki', 600, 2)], { front })
        if (n > 1 && i % 2 === 1) return sekcja(r.w / n, [komora('szuflady', 600, 3, { wewn: true }), komora('polki', 1400, 4)], { front })
        return sekcja(r.w / n, [komora('drazek', 1650), komora('polki', 380, 0)], { front })
      })
      break
    }
    case 'lazienka': {
      m.d = wisi ? 160 : r.h > 1000 ? 320 : 460
      if (naPodlodze) m.cokol = 60
      const n = ile(900)
      const nisko = !wisi && r.h <= 1000
      m.blat = nisko
      m.sekcje = powtorz(n, (i) => sekcja(
        r.w / n,
        nisko ? [komora('szuflady', 400, Math.max(1, Math.min(3, Math.round(r.h / 260))))] : [komora('polki', 600, Math.max(1, Math.round(r.h / 380) - 1))],
        { front: r.w / n > 600 ? 'para' : strona(i, n), wyk: wisi ? 'lustro' : 'plyta' },
      ))
      break
    }
    case 'salon': {
      m.d = r.h < 700 ? 420 : 360
      if (naPodlodze) m.cokol = 60
      const n = ile(r.h < 700 ? 700 : 900)
      m.sekcje = powtorz(n, (i) => sekcja(
        r.w / n,
        r.h < 700
          ? [i % 2 ? komora('polki', 300, 0, { otwarta: true }) : komora('szuflady', 300, r.h > 420 ? 2 : 1)]
          : [komora('polki', r.h * 0.35, 1), komora('polki', r.h * 0.6, Math.max(1, Math.round((r.h * 0.6) / 340) - 1), { otwarta: true })],
        { front: r.w / n > 600 ? (r.h < 700 ? 'klapa' : 'para') : strona(i, n) },
      ))
      break
    }
    case 'przedpokoj': {
      m.d = r.h < 700 ? 360 : 400
      if (naPodlodze) m.cokol = 60
      const n = ile(900)
      m.sekcje = powtorz(n, (i) => {
        const front = r.w / n > 600 ? 'para' : strona(i, n)
        if (r.h < 1400 || !naPodlodze) return sekcja(r.w / n, [komora(naPodlodze && r.w / n > 340 && r.h > 260 ? 'buty' : 'polki', 300, Math.max(1, Math.round(r.h / 220)))], { front })
        return sekcja(r.w / n, r.w / n < 340 ? [komora('polki', 1800, 5)] : [komora('buty', 360, 2), komora('drazek', 1200), komora('polki', 320, 0)], { front })
      })
    }
  }
  przelicz(p, m)
  return m
}

/* ---------- wyposażenie ---------- */

export interface Blad { tekst: string; /** na ile części podzielić sekcję, żeby się zmieściło */ podziel?: number }

export function sprawdz(p: Projekt, m: Modul, s: Sekcja, k: Komora, typ: TypWnetrza): Blad | null {
  const w = wyp(typ)
  const naz = `„${w.nazwa}”`
  if (m.rog && !w.narozna) return { tekst: `${naz} nie pasuje do szafki narożnej. Wstaw to do szafki obok.` }
  if (!m.rog && typ === 'karuzela') return { tekst: 'Półki obrotowe pasują tylko do szafki narożnej. Dodasz ją w zakładce Układ.' }
  if (m.d < w.d) return { tekst: `${naz} wymaga szafki o głębokości co najmniej ${w.d} mm. Ta ma ${m.d} mm.` }
  const kominy = wneki(p, m)
  if (kominy.length && typ !== 'polki' && typ !== 'puste') {
    const q = polozenia(p, m).find((a) => a.sekcja.id === s.id)
    const zostaje = m.d - (q ? zabranaGlebokosc(kominy, q.x0, q.x1) : 0)
    if (zostaje < w.d) return { tekst: `${naz} wymaga ${w.d} mm głębokości, a przed kominem zostaje ${zostaje} mm. Wstaw tam półki.` }
  }
  if (typ === 'zmywarka') {
    const miejsce = m.sekcje.length === 1 && s.komory.length === 1 ? m.w : s.w
    if (!((miejsce >= 448 && miejsce <= 460) || (miejsce >= 598 && miejsce <= 620))) return { tekst: `Zmywarka wymaga miejsca o szerokości 450 albo 600 mm. Tu jest ${Math.round(miejsce)} mm.` }
  } else if (s.w < w.w[0]) return { tekst: `${naz} wymaga wnęki szerokiej na co najmniej ${w.w[0]} mm. Ta ma ${s.w} mm.` }
  if (typ !== 'zmywarka' && s.w > w.w[1]) {
    const t = grubKorpusu(p, m)
    const n = Math.ceil((s.w + t) / (w.w[1] + t))
    const po = Math.floor((s.w - (n - 1) * t) / n)
    return { tekst: `${naz} mieści się we wnęce do ${w.w[1]} mm. Ta ma ${s.w} mm.`, podziel: po >= w.w[0] ? n : undefined }
  }
  if (k.h < w.h[0] - 1 && !(w.stala && k.h >= w.stala - 1)) return { tekst: `${naz} wymaga komory o wysokości co najmniej ${w.stala ?? w.h[0]} mm. Ta ma ${k.h} mm.` }
  if (w.dolna && s.komory[0].id !== k.id) return { tekst: `${naz} może stać tylko na dole szafki. Wybierz dolną komorę.` }
  if (w.dolna && m.y > 1) return { tekst: `${naz} pasuje tylko do szafki stojącej na podłodze.` }
  if (typ === 'ociekarka' && m.y < 900) return { tekst: 'Ociekarkę montuje się w szafce wiszącej.' }
  if (typ === 'okap' && m.y < 900) return { tekst: 'Okap podszafkowy montuje się w szafce wiszącej.' }
  if (typ === 'nerka' && (m.y > 1 || s.w < 400)) return { tekst: 'Półki narożne montuje się w dolnej szafce w rogu.' }
  return null
}

/** Wstawia wyposażenie do komory; nadmiar wysokości zostaje jako osobna komora nad (lub pod) nim. */
export function wstaw(p: Projekt, m: Modul, s: Sekcja, k: Komora, typ: TypWnetrza): Blad | null {
  const blad = sprawdz(p, m, s, k, typ)
  if (blad) return blad
  const w = wyp(typ)
  const t = grubKorpusu(p, m)
  const cel = w.stala ?? (k.h > w.h[1] ? w.h[1] : 0)
  if (cel && k.h - cel >= t + MIN_KOMORA) {
    const i = s.komory.indexOf(k)
    const reszta = { ...k, id: nowyId(), h: k.h - cel - t }
    k.h = cel
    if (w.bezFrontu && reszta.h > 900) {
      // sprzęt w słupku na wysokości rąk, reszta nad i pod nim
      const dol = { ...reszta, id: nowyId(), h: Math.round(Math.min(720, reszta.h * 0.5)) }
      reszta.h -= dol.h + t
      s.komory.splice(i, 0, dol)
      s.komory.splice(i + 2, 0, reszta)
    } else s.komory.splice(i + 1, 0, reszta)
  }
  // resztka za niska na swoje dotychczasowe wyposażenie staje się zwykłą półką
  for (const r of s.komory) if (r !== k && !wyp(r.typ).stala && r.h < wyp(r.typ).h[0]) { r.typ = 'polki'; r.n = r.h > 500 ? 1 : 0; r.wewn = r.niska = r.wklad = undefined }
  k.typ = typ
  k.wewn = undefined
  k.niska = undefined
  k.wklad = undefined
  k.otwarta = undefined
  if (w.n) {
    const doms: Partial<Record<TypWnetrza, number>> = {
      szuflady: Math.max(1, Math.min(5, Math.round(k.h / 220))), polki: Math.max(1, Math.min(8, Math.round(k.h / 360) - 1)),
      cargo: k.h > 1200 ? 5 : 2, karuzela: 2, kosze: Math.max(1, Math.min(4, Math.round(k.h / 230))), buty: Math.max(1, Math.min(6, Math.round(k.h / 190))), sortownik: s.w > 500 ? 3 : 2, nerka: 2,
    }
    k.n = doms[typ] ?? w.n[0]
  }
  if (typ === 'szuflady' && p.kategoria === 'szafa') k.wewn = true
  if (typ === 'szuflady' && p.kategoria === 'kuchnia' && k.n >= 3) k.niska = true
  if (typ === 'zmywarka' || typ === 'sortownik' || typ === 'cargo' || typ === 'pranie') { if (s.front === 'zaslepka' || s.front === 'brak') s.front = 'lewe' }
  if (typ === 'nerka' && s.front === 'para') s.front = 'prawe'
  przelicz(p, m)
  return null
}

export function sprawdzWierzch(m: Modul, s: Sekcja, typ: TypNaWierzchu): Blad | null {
  const n = naW(typ)
  if (m.rog) return { tekst: `„${n.nazwa}” postaw na zwykłej szafce obok narożnej.` }
  if (m.y + m.h > 1150) return { tekst: `„${n.nazwa}” pasuje tylko na niską szafkę.` }
  if ((typ === 'zlew' || typ === 'plyta') && !m.blat) return { tekst: `„${n.nazwa}” wymaga blatu. Włącz blat w zakładce Wymiary.` }
  if (s.w < n.w - 2) return { tekst: `„${n.nazwa}” wymaga szafki szerokiej na co najmniej ${n.w + 36} mm.` }
  if (m.d < n.d) return { tekst: `„${n.nazwa}” wymaga szafki głębokiej na co najmniej ${n.d} mm.` }
  return null
}

export function podzielSekcje(p: Projekt, m: Modul, s: Sekcja, n = 2) {
  if (m.rog) return false
  const t = grubKorpusu(p, m)
  const w = Math.floor((s.w - (n - 1) * t) / n)
  if (w < MIN_SEKCJA) return false
  const i = m.sekcje.indexOf(s)
  const nowe = Array.from({ length: n }, (_, j): Sekcja => ({
    ...structuredClone(s), id: j ? nowyId() : s.id, w,
    naWierzchu: j ? undefined : s.naWierzchu,
    front: s.front === 'para' ? (w > 600 ? 'para' : j % 2 ? 'prawe' : 'lewe') : s.front,
    komory: s.komory.map((k) => ({ ...k, id: j ? nowyId() : k.id })),
  }))
  m.sekcje.splice(i, 1, ...nowe)
  przelicz(p, m)
  return true
}

export function podzielKomore(p: Projekt, m: Modul, s: Sekcja, k: Komora) {
  const t = grubKorpusu(p, m)
  const h = Math.floor((k.h - t) / 2)
  if (h < MIN_KOMORA || wyp(k.typ).stala) return false
  const i = s.komory.indexOf(k)
  k.h = h
  const gora: Komora = { ...k, id: nowyId() }
  if (k.typ !== 'polki' && k.typ !== 'puste') { gora.typ = 'polki'; gora.n = 0; gora.wewn = gora.niska = gora.wklad = undefined }
  else { k.n = Math.floor(k.n / 2); gora.n = k.n }
  s.komory.splice(i + 1, 0, gora)
  przelicz(p, m)
  return true
}

/** Ścianka pionowa w miejscu x (mm od lewej krawędzi szafki). */
export function tnijPion(p: Projekt, m: Modul, s: Sekcja, x: number) {
  const q = polozenia(p, m).find((a) => a.sekcja.id === s.id)!
  const t = grubKorpusu(p, m)
  const lewa = Math.round(x - t / 2 - q.x0), prawa = s.w - lewa - t
  if (lewa < MIN_SEKCJA || prawa < MIN_SEKCJA || !podzielSekcje(p, m, s)) return false
  const i = m.sekcje.indexOf(m.sekcje.find((a) => a.id === s.id)!)
  const [a, b] = [m.sekcje[i], m.sekcje[i + 1]]
  a.w = lewa; b.w = prawa
  for (const [r, strona] of [[a, 'lewe'], [b, 'prawe']] as const) if (r.front === 'lewe' || r.front === 'prawe' || r.front === 'para') r.front = r.w > 600 ? 'para' : strona
  przelicz(p, m)
  return true
}

/** Półka stała w miejscu y (mm od dołu szafki). */
export function tnijPoziom(p: Projekt, m: Modul, s: Sekcja, k: Komora, y: number) {
  const q = polozenia(p, m).find((a) => a.komora.id === k.id)!
  const t = grubKorpusu(p, m)
  const dol = Math.round(y - t / 2 - q.y0), gora = k.h - dol - t
  if (dol < MIN_KOMORA || gora < MIN_KOMORA || !podzielKomore(p, m, s, k)) return false
  const i = s.komory.indexOf(k)
  s.komory[i].h = dol; s.komory[i + 1].h = gora
  przelicz(p, m)
  return true
}

/** Najmniejszy wymiar, przy którym wnętrze się nie rozsypie. */
export function granice(p: Projekt, m: Modul) {
  const t = grubKorpusu(p, m)
  const minW = m.sekcje.length * MIN_SEKCJA + (m.sekcje.length + 1) * t
  const minH = Math.max(...m.sekcje.map((s) => s.komory.reduce((a, k) => a + (wyp(k.typ).stala ?? MIN_KOMORA), 0) + (s.komory.length + 1) * t)) + m.cokol
  return { minW: Math.ceil(Math.max(150, m.rog ? minRamie(m.d) : minW)), minH: Math.ceil(Math.max(150, minH)) }
}

/** Wyposażenie, które po zmianie wymiarów przestało się mieścić. */
export function ostrzezenia(p: Projekt, m: Modul): { tekst: string }[] {
  const wynik: { tekst: string }[] = []
  if (m.w > 2800) wynik.push({ tekst: 'Arkusz płyty ma 2800 mm długości. Tak szeroką zabudowę lepiej zrobić z dwóch szafek obok siebie.' })
  if (m.h > 2800) wynik.push({ tekst: 'Arkusz płyty ma 2800 mm długości. Tak wysoką zabudowę lepiej zrobić z szafki i nadstawki.' })
  const kominy = wneki(p, m)
  if (kominy.length) for (const q of polozenia(p, m)) {
    const t = q.ki === 0 && q.sekcja.naWierzchu
    if (t && t !== 'siedzisko' && t !== 'tv' && zabranaGlebokosc(kominy, q.x0, q.x1) > 120) wynik.push({ tekst: `„${naW(t).nazwa}” wypada w miejscu komina. Przesuń to na inną szafkę.` })
  }
  const pr = profil(p, m)
  if (pr) {
    const tc = gruboscPodSkosem(pr, grubKorpusu(p, m))
    for (const q of polozenia(p, m)) {
      if (q.komora.typ === 'polki' || q.komora.typ === 'puste') continue
      const dol = zakresGory(pr, q.x0, q.x1)[0] - tc
      const wlasny = wlasnyFront(m, q.komora)
      if (q.y1 > dol + 1 && (wlasny || dol - q.y0 < wyp(q.komora.typ).h[0])) wynik.push({ tekst: `„${wyp(q.komora.typ).nazwa}” wchodzi w skos. Wstaw tam półki, obniż to albo przesuń szafkę dalej od skosu.` })
    }
    for (const q of polozenia(p, m)) if (q.ki === 0 && q.sekcja.naWierzchu && Math.min(sufit(p, m.sciana, m.x + q.x0), sufit(p, m.sciana, m.x + q.x1)) < m.y + pelnaWysokosc(m) + LUZ_SKOSU) wynik.push({ tekst: `„${naW(q.sekcja.naWierzchu).nazwa}” wchodzi w skos. Przenieś to na szafkę dalej od skosu.` })
  }
  for (const s of m.sekcje) for (const k of s.komory) {
    const b = sprawdz(p, m, s, k, k.typ)
    if (b) wynik.push({ tekst: b.tekst })
  }
  return wynik
}

/* ---------- szafki narożne ---------- */

export const minRamie = (d: number) => d + 200
export const stronaRogu = (sciana: number, prawaKrawedz: boolean): Rog['strona'] | null =>
  sciana > 2 ? null : sciana === 0 ? (prawaKrawedz ? 'prawy' : 'lewy') : sciana === 1 ? (prawaKrawedz ? 'lewy' : null) : prawaKrawedz ? null : 'prawy'
/** Rogi, które istnieją przy obecnym układzie ścian. */
export const rogiProjektu = (p: Projekt): Rog['strona'][] => (p.uklad === 'prosta' ? [] : p.uklad === 'L' ? ['lewy'] : ['lewy', 'prawy'])

/** Odległość od rogu do najbliższej rzeczy na ścianie, w pasie wysokości y…y+h. */
function wolneOdRogu(p: Projekt, strona: Rog['strona'], sciana: number, y: number, h: number) {
  const W = p.sciany[sciana]
  const odPrawej = (sciana === 0) === (strona === 'prawy')
  let v = W
  for (const o of przeszkody(p, sciana, undefined, undefined, false)) if (!o.rog && o.y < y + h - 1 && y < o.y + o.h - 1) v = Math.min(v, odPrawej ? W - o.x - o.w : o.x)
  return Math.max(0, v)
}

export type WariantRogu = 'dolna' | 'gorna' | 'wysoka'
export const wariantyRogu = (p: Projekt): WariantRogu[] => (p.kategoria === 'szafa' ? ['wysoka'] : ['dolna', 'gorna', 'wysoka'])
export const NAZWY_WARIANTU: Record<WariantRogu, string> = { dolna: 'Dolna', gorna: 'Górna', wysoka: 'Wysoka' }

function pasRogu(p: Projekt, strona: Rog['strona'], w: WariantRogu): { y: number; h: number } {
  const boczna = strona === 'lewy' ? 1 : 2
  // narożna przejmuje wysokość szafek, które już stoją obok
  const pasuje = (m: Modul) => !m.rog && (m.sciana === 0 || m.sciana === boczna) && (w === 'gorna' ? m.y >= 900 : m.y < 1 && (w === 'dolna' ? m.h < 1150 : m.h >= 1150))
  const odl = (m: Modul) => (m.sciana === 0) === (strona === 'lewy') ? m.x : p.sciany[m.sciana] - m.x - m.w
  const s = p.moduly.filter(pasuje).sort((a, b) => odl(a) - odl(b))[0]
  if (s) return { y: s.y, h: s.h }
  return w === 'dolna' ? { y: 0, h: 820 } : w === 'gorna' ? { y: 1440, h: 720 } : { y: 0, h: Math.min(p.kategoria === 'kuchnia' ? 2160 : 2300, p.wysokosc - 50) }
}

/** Tworzy szafkę narożną w podanym pasie wysokości. `ramie` to długość narysowana na ścianie `sciana`. */
export function szafkaNarozna(p: Projekt, strona: Rog['strona'], y: number, h: number, ramie?: { sciana: number; w: number }): Modul | Blad {
  const boczna = strona === 'lewy' ? 1 : 2
  const m = szafkaZProstokata(p, 0, { x: 0, y, w: 900, h })
  const sasiad = p.moduly.find((q) => !q.rog && Math.abs(q.y - y) < 2 && Math.abs(q.h - h) < 2 && (q.sciana === 0 || q.sciana === boczna))
  if (sasiad) Object.assign(m, { d: sasiad.d, cokol: sasiad.cokol, blat: sasiad.blat, led: sasiad.led, plyty: { ...sasiad.plyty } })
  const gorna = y >= 900
  const typowe = m.d + (gorna ? 280 : p.kategoria === 'szafa' ? 400 : 340)
  const dobierz = (sciana: number): number | null => {
    const wolne = wolneOdRogu(p, strona, sciana, y, h + (m.blat ? BLAT : 0))
    if (wolne < minRamie(m.d)) return null
    const cel = ramie?.sciana === sciana ? Math.max(minRamie(m.d), ramie.w) : typowe
    // mała szczelina do sąsiada znika, narożna dochodzi do niego
    return wolne < cel || wolne - cel < 150 ? Math.min(wolne, cel + 150) : cel
  }
  const w = dobierz(0), w2 = dobierz(boczna)
  if (w === null || w2 === null) {
    const sc = w === null ? 0 : boczna
    return { tekst: `Szafka narożna potrzebuje co najmniej ${minRamie(m.d)} mm od rogu. Na ścianie ${['głównej', 'lewej', 'prawej'][sc]} jest ${Math.round(wolneOdRogu(p, strona, sc, y, h))} mm.` }
  }
  return naNarozna(p, m, strona, w, w2)
}

/** Przerabia zwykłą szafkę na narożną. */
function naNarozna(p: Projekt, m: Modul, strona: Rog['strona'], w: number, w2: number): Modul {
  m.sciana = 0
  m.w = Math.round(w)
  m.rog = { strona, w2: Math.round(w2), front: m.y >= 900 || p.kategoria === 'szafa' ? 'ukosny' : 'lamany' }
  m.przesuwne = 0
  const wh = m.h - m.cokol
  const komory = p.kategoria === 'szafa' && m.h > 1500 ? [komora('drazek', wh - 480), komora('polki', 380, 0)]
    : p.kategoria === 'kuchnia' && m.y < 1 && m.h < 1150 ? [komora('karuzela', wh, 2)]
      : [komora('polki', wh, Math.max(1, Math.round(wh / 360) - 1))]
  m.sekcje = [sekcja(900, komory, { front: 'prawe' })]
  dosunRogi({ ...p, moduly: [m] })
  przelicz(p, m)
  return m
}

/** Odsuwa szafki od rogu, aż zmieści się ramię narożnej. Gdy brakuje ściany, zwęża najszerszą z nich. */
function zrobMiejsce(p: Projekt, strona: Rog['strona'], sciana: number, ile: number, y: number, h: number): string {
  const W = p.sciany[sciana]
  const odPrawej = (sciana === 0) === (strona === 'prawy')
  const odl = (q: { x: number; w: number }) => (odPrawej ? W - q.x - q.w : q.x)
  const wPasie = (q: { y: number; h: number }) => q.y < y + h - 1 && y < q.y + q.h - 1
  const rzad = p.moduly.filter((q) => !q.rog && q.sciana === sciana && wPasie({ y: q.y, h: pelnaWysokosc(q) })).sort((a, b) => odl(a) - odl(b))
  if (!rzad.length) return ''
  const ids = new Set(rzad.map((m) => m.id))
  const koniec = Math.min(W, ...przeszkody(p, sciana, undefined, Math.max(...rzad.map(pelnaGlebokosc))).filter((o) => !ids.has(o.id) && wPasie(o) && odl(o) >= odl(rzad[0])).map(odl))
  const start = rzad.map(odl)
  // każda szafka zostaje na miejscu, chyba że poprzednia ją wypycha
  const ustaw = () => {
    let poz = ile
    rzad.forEach((m, i) => {
      const s = Math.max(start[i], poz)
      m.x = odPrawej ? W - s - m.w : s
      poz = s + m.w
    })
    const ost = rzad[rzad.length - 1]
    return Math.round(odl(ost) + ost.w - koniec)
  }
  const brak = ustaw()
  if (brak <= 0) return ''
  for (const m of [...rzad].sort((a, b) => b.w - a.w)) {
    if (m.w - brak < Math.max(300, granice(p, m).minW)) continue
    const n = structuredClone(m)
    n.w -= brak
    przelicz(p, n)
    if (ostrzezenia(p, n).length > ostrzezenia(p, m).length || n.sekcje.some((q) => q.naWierzchu && sprawdzWierzch(n, q, q.naWierzchu))) continue
    Object.assign(m, n)
    ustaw()
    return `Żeby zmieścić narożną, zwęziłem szafkę obok o ${brak} mm, do ${Math.round(m.w)} mm.`
  }
  return ''
}

/** Wstawia narożną; gdy sąsiedzi stoją za blisko rogu, odsuwa ich albo zwęża. */
export function dodajNarozna(p: Projekt, strona: Rog['strona'], wariant: WariantRogu): { id: string; uwaga: string } | Blad {
  const { y, h } = pasRogu(p, strona, wariant)
  const boczna = strona === 'lewy' ? 1 : 2
  const jest = p.moduly.some((m) => m.rog?.strona === strona && m.y < y + h - 1 && y < m.y + m.h - 1)
  if (jest) return { tekst: 'W tym rogu stoi już szafka narożna na tej wysokości.' }
  let m = szafkaNarozna(p, strona, y, h)
  let uwaga = ''
  if ('tekst' in m) {
    const wzor = szafkaNarozna({ ...p, moduly: [], elementy: [] }, strona, y, h)
    if ('tekst' in wzor) return { tekst: 'Ściany są za krótkie na szafkę narożną.' }
    const sasiad = p.moduly.find((q) => !q.rog && Math.abs(q.y - y) < 2 && Math.abs(q.h - h) < 2)
    const ile = wzor.w + (sasiad ? sasiad.d - wzor.d : 0)
    uwaga = [0, boczna].map((s) => zrobMiejsce(p, strona, s, ile, y, h)).filter(Boolean).join(' ')
    m = szafkaNarozna(p, strona, y, h)
    if ('tekst' in m) return m
  }
  p.moduly.push(m)
  if (!wszystkoSieMiesci(p)) return { tekst: 'W tym rogu brakuje miejsca. Wydłuż ścianę albo zwęź lub usuń którąś szafkę obok.' }
  return { id: m.id, uwaga }
}

/** Narysowany prostokąt: przy rogu pomieszczenia powstaje szafka narożna, a reszta długości staje się zwykłą szafką. */
export function narysowane(p: Projekt, sciana: number, r: Prost): Modul[] | Blad {
  const strona = r.x < 2 ? stronaRogu(sciana, false) : r.x + r.w > p.sciany[sciana] - 2 ? stronaRogu(sciana, true) : null
  if (!strona || !rogiProjektu(p).includes(strona)) return [szafkaZProstokata(p, sciana, r)]
  const d = szafkaZProstokata(p, sciana, r).d
  const typowe = d + (r.y >= 900 ? 280 : p.kategoria === 'szafa' ? 400 : 340)
  const dluga = r.w - typowe >= 300
  const m = szafkaNarozna(p, strona, r.y, r.h, { sciana, w: dluga ? typowe : r.w })
  if ('tekst' in m) return m
  const ramie = obszary(p, m).find((o) => o.sciana === sciana)!
  const reszta = r.w - ramie.w
  if (reszta < 150) return [m]
  return [m, szafkaZProstokata(p, sciana, { ...r, w: reszta, x: ramie.x > 1 ? r.x : ramie.w })]
}

export function zamienNaNarozna(p: Projekt, m: Modul, strona: Rog['strona']): Blad | null {
  const bez = { ...p, moduly: p.moduly.filter((q) => q.id !== m.id) }
  const n = szafkaNarozna(bez, strona, m.y, m.h, { sciana: m.sciana, w: m.w })
  if ('tekst' in n) return n
  Object.assign(m, { ...n, id: m.id, plyty: m.plyty })
  return kolidujeModul(p, m) ? { tekst: 'W tym rogu brakuje miejsca na szafkę narożną.' } : null
}
/** Przy którym rogu stoi zwykła szafka, jeśli w ogóle. */
export function rogSzafki(p: Projekt, m: Modul): Rog['strona'] | null {
  if (m.rog) return null
  const s = m.x < 2 ? stronaRogu(m.sciana, false) : m.x + m.w > p.sciany[m.sciana] - 2 ? stronaRogu(m.sciana, true) : null
  return s && rogiProjektu(p).includes(s) ? s : null
}

/* ---------- okna, drzwi, kominy ---------- */

export function nowyElement(p: Projekt, sciana: number, typ: TypElementu): ElementSciany | Blad {
  const w = elem(typ)
  const W = p.sciany[sciana]
  for (const szer of [w.w, Math.round(w.w * 0.75), Math.round(w.w * 0.5)]) {
    const e: ElementSciany = { id: nowyId(), typ, sciana, x: 0, y: w.y, w: Math.min(szer, W), h: w.h ? Math.min(w.h, p.wysokosc - w.y - 50) : p.wysokosc, d: w.d }
    // najpierw środek ściany, potem przy sąsiadach
    for (const x of [Math.round((W - e.w) / 20) * 10, ...celeX(p, sciana).flatMap((c) => [c, c - e.w])]) if (!kolidujeElement(p, { ...e, x })) return { ...e, x }
  }
  return { tekst: `Na tej ścianie nie ma wolnego miejsca na ${w.biernik}. Przesuń albo usuń szafki.` }
}
export const elementPasuje = (p: Projekt, e: ElementSciany) => !kolidujeElement(p, e)

/* ---------- nowa wyspa ---------- */

/** Stawia wyspę przed główną ścianą, w miarę możliwości z przejściem co najmniej 90 cm. */
export function dodajWyspe(p: Projekt): Blad | null {
  for (const min of [900, 600]) for (const dl of [1800, 1500, 1200, 900]) for (const obrot of [180, 90] as const) {
    const szer = obrot === 180 ? dl : GLEBOKOSC_WYSPY
    for (let z = 1500; z <= 3200; z += 50) for (const x of [0.5, 0.45, 0.55, 0.4, 0.6, 0.35, 0.65]) {
      const n = structuredClone(p)
      n.sciany[WYSPA] = dl
      n.wyspa = { x: Math.round((p.sciany[0] * x) / 10) * 10, z, obrot, nawis: p.kategoria === 'kuchnia' ? 250 : 0 }
      if (n.wyspa.x - szer / 2 < 0 || n.wyspa.x + szer / 2 > p.sciany[0]) continue
      const ile = dl > 900 ? 2 : 1
      for (let i = 0; i < ile; i++) {
        const m = szafkaZProstokata(n, WYSPA, { x: (dl / ile) * i, y: 0, w: dl / ile, h: p.kategoria === 'kuchnia' ? 820 : 900 })
        m.d = 560; m.blat = true
        const s = m.sekcje[0]
        m.sekcje = [{ ...s, w: 900, front: 'para', komory: [i ? komora('polki', 600, 1) : komora('szuflady', 600, 3)] }]
        przelicz(n, m)
        n.moduly.push(m)
      }
      if (przejscie(n) < min) continue
      Object.assign(p, n)
      return null
    }
  }
  return { tekst: 'W tym pomieszczeniu nie ma miejsca na wyspę z wygodnym przejściem. Poszerz ścianę główną albo zmień układ.' }
}

/** Nazwa końca ściany, przy którym jest skos. */
export const nazwaKonca = (p: Projekt, g: StronaSkosu) => p.uklad === 'prosta' ? (g.strona === 'lewy' ? 'z lewej' : 'z prawej') : nazwySciany[g.sciana].toLowerCase()
export const domyslnySkos = (p: Projekt, g: StronaSkosu): WymiarySkosu => {
  const drugi = p.skosy.find((s) => s.sciana === g.sciana && s.strona !== g.strona)
  return { h: 1000, w: Math.max(300, Math.min(1500, Math.round((p.sciany[g.sciana] * 0.45) / 10) * 10, drugi ? p.sciany[g.sciana] - drugi.od - drugi.w : Infinity)), od: 0 }
}
/** Przesuwa całą linię skosu w poziomie o `dx` w głąb ściany (ujemne: ku krawędzi). Za krawędzią linia jest ucinana. */
export function przesunSkos(p: Projekt, s: Skos, dx: number): WymiarySkosu {
  const W = p.sciany[s.sciana], H = wysokoscSciany(p, s.sciana)
  const od = Math.round(Math.min(W - s.w, s.od + dx) / 10) * 10
  if (od >= 0) return { h: s.h, w: s.w, od }
  const w = Math.max(200, s.w + od), uciete = s.w - w
  return { h: Math.min(H - 100, Math.round((s.h + ((H - s.h) * uciete) / s.w) / 10) * 10), w, od: 0 }
}
