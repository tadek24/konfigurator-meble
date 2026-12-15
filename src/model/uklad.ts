import { dekor, gruboscPlyty } from './dekory'
import { naW, wyp } from './katalog'
import type { Komora, Modul, Projekt, Sekcja, TypNaWierzchu, TypWnetrza } from './typy'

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
export const wnetrzeH = (p: Projekt, m: Modul, ile: number) => m.h - m.cokol - grubKorpusu(p, m) * (ile + 1)

/** Przelicza sekcje i komory po zmianie wymiarów. `pinS`/`pinK` to elementy, których wymiar ma zostać. */
export function przelicz(p: Projekt, m: Modul, pinS?: string, pinK?: string) {
  const ws = dopasuj(m.sekcje.map((s) => s.w), wnetrzeW(p, m), m.sekcje.map((s) => s.id === pinS), MIN_SEKCJA)
  m.sekcje.forEach((s, i) => {
    s.w = ws[i]
    const hs = dopasuj(
      s.komory.map((k) => k.h), wnetrzeH(p, m, s.komory.length),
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
  let x = t
  m.sekcje.forEach((s, si) => {
    let y = m.cokol + t
    s.komory.forEach((k, ki) => {
      const ost = ki === s.komory.length - 1
      wynik.push({
        sekcja: s, komora: k, si, ki, x0: x, x1: x + s.w, y0: y, y1: y + k.h,
        fx0: si === 0 ? 0 : x - t / 2, fx1: si === m.sekcje.length - 1 ? m.w : x + s.w + t / 2,
        fy0: ki === 0 ? m.cokol : y - t / 2, fy1: ost ? m.h : y + k.h + t / 2,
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

export const scianyProjektu = (p: Projekt) => (p.uklad === 'prosta' ? [0] : p.uklad === 'L' ? [0, 1] : [0, 1, 2])
export const nazwySciany = ['Ściana główna', 'Ściana lewa', 'Ściana prawa']

export const pelnaGlebokosc = (m: Modul) => m.d + 22
const wysokoscZajeta = (m: Modul): [number, number] => [m.y, m.y + m.h + (m.blat ? BLAT : 0)]

/** Zajęte prostokąty na danej ścianie: inne szafki i te, które wystają z sąsiedniej ściany w rogu. */
export function przeszkody(p: Projekt, sciana: number, bez?: string, glebokosc?: number): (Prost & { rog?: boolean })[] {
  const ja = p.moduly.find((m) => m.id === bez)
  // w rogu liczy się głębokość szafki, która ma tu stanąć
  const moja = (glebokosc ?? (ja ? pelnaGlebokosc(ja) : 582)) - 1
  const wynik: (Prost & { rog?: boolean })[] = []
  for (const m of p.moduly) {
    if (m.id === bez) continue
    const [y0, y1] = wysokoscZajeta(m)
    if (m.sciana === sciana) { wynik.push({ x: m.x, y: y0, w: m.w, h: y1 - y0 }); continue }
    const gl = pelnaGlebokosc(m)
    const W = p.sciany[sciana]
    if (sciana === 0 && m.sciana === 1 && p.sciany[1] - m.x - m.w < moja) wynik.push({ x: 0, y: y0, w: gl, h: y1 - y0, rog: true })
    if (sciana === 0 && m.sciana === 2 && m.x < moja) wynik.push({ x: W - gl, y: y0, w: gl, h: y1 - y0, rog: true })
    if (sciana === 1 && m.sciana === 0 && m.x < moja) wynik.push({ x: W - gl, y: y0, w: gl, h: y1 - y0, rog: true })
    if (sciana === 2 && m.sciana === 0 && p.sciany[0] - m.x - m.w < moja) wynik.push({ x: 0, y: y0, w: gl, h: y1 - y0, rog: true })
  }
  return wynik
}

export function koliduje(p: Projekt, sciana: number, r: Prost, bez?: string) {
  if (r.x < -1 || r.x + r.w > p.sciany[sciana] + 1 || r.y < -1 || r.y + r.h > p.wysokosc + 1) return true
  return przeszkody(p, sciana, bez).some((o) => nachodza(o, r))
}

const zaokr = (v: number, k = 10) => Math.round(v / k) * k

/** Przyciąga wartość do najbliższej z listy, gdy jest w zasięgu. */
export function przyciagnij(v: number, cele: number[], zasieg: number) {
  let best = zaokr(v), d = zasieg
  for (const c of cele) if (Math.abs(c - v) < d) { d = Math.abs(c - v); best = c }
  return best
}

export function celeX(p: Projekt, sciana: number, bez?: string) {
  const c = [0, p.sciany[sciana]]
  for (const o of przeszkody(p, sciana, bez)) c.push(o.x, o.x + o.w)
  return c
}

/* ---------- z narysowanego prostokąta robi się szafka ---------- */

export function celeY(p: Projekt, sciana: number, bez?: string) {
  const c = [0, p.wysokosc]
  for (const m of p.moduly) if (m.sciana === sciana && m.id !== bez) c.push(m.y, m.y + m.h)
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
        return sekcja(r.w / n, [komora('buty', 360, 2), komora('drazek', 1200), komora('polki', 320, 0)], { front })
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
  if (m.d < w.d) return { tekst: `${naz} wymaga szafki o głębokości co najmniej ${w.d} mm. Ta ma ${m.d} mm.` }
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
      cargo: k.h > 1200 ? 5 : 2, kosze: Math.max(1, Math.min(4, Math.round(k.h / 230))), buty: Math.max(1, Math.min(6, Math.round(k.h / 190))), sortownik: s.w > 500 ? 3 : 2, nerka: 2,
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
  if (m.y + m.h > 1150) return { tekst: `„${n.nazwa}” pasuje tylko na niską szafkę.` }
  if ((typ === 'zlew' || typ === 'plyta') && !m.blat) return { tekst: `„${n.nazwa}” wymaga blatu. Włącz blat w zakładce Wymiary.` }
  if (s.w < n.w - 2) return { tekst: `„${n.nazwa}” wymaga szafki szerokiej na co najmniej ${n.w + 36} mm.` }
  if (m.d < n.d) return { tekst: `„${n.nazwa}” wymaga szafki głębokiej na co najmniej ${n.d} mm.` }
  return null
}

export function podzielSekcje(p: Projekt, m: Modul, s: Sekcja, n = 2) {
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
  return { minW: Math.ceil(Math.max(150, minW)), minH: Math.ceil(Math.max(150, minH)) }
}

/** Wyposażenie, które po zmianie wymiarów przestało się mieścić. */
export function ostrzezenia(p: Projekt, m: Modul): { tekst: string }[] {
  const wynik: { tekst: string }[] = []
  if (m.w > 2800) wynik.push({ tekst: 'Arkusz płyty ma 2800 mm długości. Tak szeroką zabudowę lepiej zrobić z dwóch szafek obok siebie.' })
  if (m.h > 2800) wynik.push({ tekst: 'Arkusz płyty ma 2800 mm długości. Tak wysoką zabudowę lepiej zrobić z szafki i nadstawki.' })
  for (const s of m.sekcje) for (const k of s.komory) {
    const b = sprawdz(p, m, s, k, k.typ)
    if (b) wynik.push({ tekst: b.tekst })
  }
  return wynik
}
