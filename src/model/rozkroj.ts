import { formatki } from './czesci'
import { dekor } from './dekory'
import type { Projekt } from './typy'

/** Szerokość cięcia piły i pasek obcinany z brzegu arkusza, w mm. */
export const RZAZ = 4
export const OBRZYNKA = 10

export interface Kawalek { x: number; y: number; w: number; h: number; nazwa: string; szafki: string; dl: number; szer: number }
export interface Arkusz { kawalki: Kawalek[]; wykorzystanie: number }
export interface Rozkroj { dekor: string; grubosc: number; format: [number, number]; obrot: boolean; arkusze: Arkusz[]; zaDuze: { nazwa: string; dl: number; szer: number; ile: number }[] }

export function formatArkusza(id: string): [number, number] {
  if (id === 'HDF') return [2800, 2070]
  const k = dekor(id).kolekcja
  return /Mirror/.test(k) ? [2800, 2050] : /Acrylic|Metal/.test(k) ? [2800, 1300] : [2800, 2070]
}

interface Czesc { w: number; h: number; nazwa: string; szafki: string }
interface Wolne { x: number; y: number; w: number; h: number }
type Regula = 'krotki' | 'poziom' | 'pion'

/** Rozkrój gilotynowy: każde cięcie idzie przez całą szerokość kawałka, jak na pile formatowej. */
function uloz(czesci: Czesc[], W: number, H: number, obrot: boolean, regula: Regula): Kawalek[][] {
  const ark: { k: Kawalek[]; wolne: Wolne[] }[] = []
  for (const c of czesci) {
    let naj: { a: number; i: number; w: number; h: number; ocena: number } | null = null
    const szukaj = (a: number) => ark[a].wolne.forEach((f, i) => {
      for (const [w, h] of obrot && c.w !== c.h ? [[c.w, c.h], [c.h, c.w]] : [[c.w, c.h]]) {
        if (w > f.w || h > f.h) continue
        const ocena = Math.min(f.w - w, f.h - h) + a * 5
        if (!naj || ocena < naj.ocena) naj = { a, i, w, h, ocena }
      }
    })
    ark.forEach((_, a) => szukaj(a))
    if (!naj) { ark.push({ k: [], wolne: [{ x: 0, y: 0, w: W, h: H }] }); szukaj(ark.length - 1) }
    const n = naj as { a: number; i: number; w: number; h: number } | null
    if (!n) continue
    const f = ark[n.a].wolne.splice(n.i, 1)[0]
    ark[n.a].k.push({ x: f.x, y: f.y, w: n.w, h: n.h, nazwa: c.nazwa, szafki: c.szafki, dl: c.w, szer: c.h })
    const pw = f.w - n.w - RZAZ, ph = f.h - n.h - RZAZ
    const wzdluz = regula === 'poziom' || (regula === 'krotki' && pw < ph)
    const a: Wolne = wzdluz ? { x: f.x + n.w + RZAZ, y: f.y, w: pw, h: n.h } : { x: f.x + n.w + RZAZ, y: f.y, w: pw, h: f.h }
    const b: Wolne = wzdluz ? { x: f.x, y: f.y + n.h + RZAZ, w: f.w, h: ph } : { x: f.x, y: f.y + n.h + RZAZ, w: n.w, h: ph }
    for (const q of [a, b]) if (q.w > 30 && q.h > 30) ark[n.a].wolne.push(q)
  }
  return ark.map((a) => a.k)
}

/** Układa formatki na arkuszach. Dekory z rysunkiem zachowują kierunek słojów, jednolite można obracać. */
export function rozkroj(p: Projekt): Rozkroj[] {
  const grupy = new Map<string, ReturnType<typeof formatki>>()
  for (const f of formatki(p)) grupy.set(`${f.dekor}|${f.grubosc}`, [...(grupy.get(`${f.dekor}|${f.grubosc}`) ?? []), f])
  return [...grupy.values()].map((fs): Rozkroj => {
    const id = fs[0].dekor, format = formatArkusza(id)
    const obrot = id === 'HDF' || dekor(id).rysunek === 'J'
    const W = format[0] - 2 * OBRZYNKA, H = format[1] - 2 * OBRZYNKA
    const miesci = (f: { dl: number; szer: number }) => (f.dl <= W && f.szer <= H) || (obrot && f.szer <= W && f.dl <= H)
    const czesci = fs.filter(miesci).flatMap((f) => Array.from({ length: f.ile }, (): Czesc => ({ w: f.dl, h: f.szer, nazwa: f.nazwa, szafki: f.szafki })))
    const kolejnosci: ((a: Czesc, b: Czesc) => number)[] = [
      (a, b) => b.w * b.h - a.w * a.h, (a, b) => b.h - a.h || b.w - a.w, (a, b) => b.w - a.w || b.h - a.h, (a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h,
    ]
    let naj: Kawalek[][] | null = null, najOcena = Infinity
    for (const k of kolejnosci) for (const r of ['krotki', 'poziom', 'pion'] as const) {
      const u = uloz([...czesci].sort(k), W, H, obrot, r)
      // mniej arkuszy, a przy remisie jak najmniej na ostatnim, żeby został duży odpad do użycia
      const ost = u.length ? u[u.length - 1].reduce((s, q) => s + q.w * q.h, 0) / (W * H) : 0
      if (u.length + ost * 0.9 < najOcena) { najOcena = u.length + ost * 0.9; naj = u }
    }
    return {
      dekor: id, grubosc: fs[0].grubosc, format, obrot,
      arkusze: (naj ?? []).map((k) => ({ kawalki: k, wykorzystanie: k.reduce((s, q) => s + q.w * q.h, 0) / (format[0] * format[1]) })),
      zaDuze: fs.filter((f) => !miesci(f)).map(({ nazwa, dl, szer, ile }) => ({ nazwa, dl, szer, ile })),
    }
  })
}
