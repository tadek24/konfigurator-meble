import type { Prost } from '../model/uklad'
import { BLAT, WYSOKOSC, WYSPA, obszar, polozenia, profil, przeszkody, sufit, wysokoscSciany } from '../model/uklad'
import type { Projekt, Skos } from '../model/typy'
import type { Stan } from '../store'

export interface Nakladka {
  w: number; h: number; stan: Stan
  rzut: (sciana: number, x: number, y: number, z?: number) => [number, number]
  widoczna: boolean
  rysowany: Prost | null
  ciagnieSciane: number | null
  ciagnieSkos: { nr: number; co: UchwytSkosu } | null
  podniesione: boolean
  kursor: { x: number; y: number } | null
  ciecie: { sciana: number; modul: string; sekcja: string; komora: string; x: number; y: number; a: [number, number, number, number]; wym: [number, number]; pion: boolean } | null
  otwarcie: number
}

/** Uchwyty skosu: na rysunku zawsze, w 3D tylko przy otwartej zakładce Układ, żeby nie zasłaniały mebli. */
export const skosyDoEdycji = (s: Stan) => s.widok === 'rysunek' ? s.narzedzie === 'szafka' : s.zakladka === 'uklad' && !s.modul && !s.element
/** Punkty do ciągnięcia, w układzie ściany. */
/** h: dolny koniec, w: górny koniec, x: środek do przesuwania całości */
export type UchwytSkosu = 'h' | 'w' | 'x'
/** Odsunięcie krzyżyka „usuń” od środka skosu, w pikselach. */
export const KRZYZYK = [0, -42] as const
export const koncowkiSkosu = (p: Projekt, k: Skos): Record<UchwytSkosu, [number, number]> => {
  const W = p.sciany[k.sciana], l = k.strona === 'lewy'
  const x = (d: number) => (l ? d : W - d)
  return { h: [x(k.od), k.h], w: [x(k.od + k.w), p.wysokosc], x: [x(k.od + k.w / 2), (k.h + p.wysokosc) / 2] }
}

const ZOLTY = '#ffcb1f', GRAFIT = '#23282b', CZERWONY = '#c4261d'
const CZCIONKA = '"Sofia Sans Semi Condensed Variable", "Sofia Sans Variable", sans-serif'

export function rysujNakladke(g: CanvasRenderingContext2D, n: Nakladka) {
  g.clearRect(0, 0, n.w, n.h)
  const p = n.stan.projekt
  if (!p || !n.widoczna) return
  g.lineCap = 'butt'
  if (n.stan.widok === 'rysunek') rysunek(g, n)
  zaznaczenie(g, n)
  if (!skosyDoEdycji(n.stan)) return
  p.skosy.forEach((k, nr) => {
    if (n.stan.widok === 'rysunek' && k.sciana !== n.stan.sciana) return
    const u = koncowkiSkosu(p, k)
    const [a, b] = [n.rzut(k.sciana, ...u.h), n.rzut(k.sciana, ...u.w)]
    if (n.stan.widok === '3d') { g.strokeStyle = CZERWONY; g.lineWidth = 2; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke() }
    for (const [co, [x, y]] of [['h', a], ['w', b]] as const) {
      const akt = n.ciagnieSkos?.nr === nr && n.ciagnieSkos.co === co
      g.beginPath(); g.arc(x, y, akt ? 11 : 9, 0, Math.PI * 2)
      g.fillStyle = ZOLTY; g.fill(); g.strokeStyle = GRAFIT; g.lineWidth = 2; g.stroke()
      if (n.stan.widok === '3d' || akt) napis(g, String(k[co]), x, y - 24, { tlo: '#fff', rozm: 14 })
    }
    // środek: strzałka w lewo i w prawo, nad nią krzyżyk do usuwania
    const [x, y] = n.rzut(k.sciana, ...u.x), akt = n.ciagnieSkos?.nr === nr && n.ciagnieSkos.co === 'x'
    g.beginPath(); g.roundRect(x - 19, y - 12, 38, 24, 12); g.fillStyle = akt ? ZOLTY : '#fff'; g.fill(); g.strokeStyle = GRAFIT; g.lineWidth = 2; g.stroke()
    g.beginPath(); g.moveTo(x - 11, y); g.lineTo(x + 11, y); g.moveTo(x - 6, y - 5); g.lineTo(x - 11, y); g.lineTo(x - 6, y + 5); g.moveTo(x + 6, y - 5); g.lineTo(x + 11, y); g.lineTo(x + 6, y + 5); g.stroke()
    if (n.ciagnieSkos) return
    const kx = x + KRZYZYK[0], ky = y + KRZYZYK[1]
    g.beginPath(); g.arc(kx, ky, 12, 0, Math.PI * 2); g.fillStyle = CZERWONY; g.fill()
    g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(kx - 4.5, ky - 4.5); g.lineTo(kx + 4.5, ky + 4.5); g.moveTo(kx + 4.5, ky - 4.5); g.lineTo(kx - 4.5, ky + 4.5); g.stroke()
  })
}

function napis(g: CanvasRenderingContext2D, t: string, x: number, y: number, o: { tlo?: string; kolor?: string; rozm?: number; obrot?: number } = {}) {
  g.save()
  g.translate(x, y)
  if (o.obrot) g.rotate(o.obrot)
  g.font = `600 ${o.rozm ?? 13}px ${CZCIONKA}`
  g.textAlign = 'center'; g.textBaseline = 'middle'
  if (o.tlo) { const w = g.measureText(t).width + 10; g.fillStyle = o.tlo; g.fillRect(-w / 2, -9, w, 18) }
  g.fillStyle = o.kolor ?? GRAFIT
  g.fillText(t, 0, 1)
  g.restore()
}

/** Linia wymiarowa z ukośnymi znacznikami, jak na rysunku warsztatowym. */
function wymiar(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, t: string, kolor = GRAFIT, tlo = '#e3e7e6') {
  const pion = Math.abs(x1 - x0) < 1
  g.strokeStyle = kolor; g.lineWidth = 1
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1)
  for (const [x, y] of [[x0, y0], [x1, y1]]) { g.moveTo(x - 4, y + 4); g.lineTo(x + 4, y - 4) }
  g.stroke()
  const dl = Math.abs(pion ? y1 - y0 : x1 - x0)
  if (dl < 22) return
  napis(g, t, (x0 + x1) / 2, (y0 + y1) / 2, { tlo, kolor, obrot: pion ? -Math.PI / 2 : 0, rozm: dl < 34 ? 11 : 13 })
}

/** Żółta miarka wzdłuż ściany: kreski co centymetr, czerwone dziesiątki. */
function miarka(g: CanvasRenderingContext2D, a: [number, number], b: [number, number], mm: number, pion: boolean, kursor: number | null) {
  const G = 26
  const dl = pion ? a[1] - b[1] : b[0] - a[0]
  const skala = dl / mm
  g.save()
  g.translate(a[0], a[1])
  if (pion) g.rotate(-Math.PI / 2)
  g.fillStyle = ZOLTY; g.fillRect(0, 0, dl, G)
  g.fillStyle = '#e0ad00'; g.fillRect(0, pion ? 0 : G - 2, dl, 2)
  // zaczep na początku
  g.fillStyle = '#8d9497'; g.fillRect(-4, -2, 5, G + 4)
  const cm = skala * 10
  g.strokeStyle = GRAFIT; g.lineWidth = 1
  g.beginPath()
  for (let i = 1; i * 10 <= mm; i++) {
    if (cm < 2.6 && i % 5) continue
    const x = Math.round(i * cm) + 0.5
    const d = i % 10 === 0 ? 10 : i % 5 === 0 ? 8 : 5
    // podziałka od strony ściany
    if (pion) { g.moveTo(x, G); g.lineTo(x, G - d) } else { g.moveTo(x, 0); g.lineTo(x, d) }
  }
  g.stroke()
  g.textAlign = 'center'; g.textBaseline = 'middle'
  const co = cm * 10 > 26 ? 10 : cm * 10 > 13 ? 20 : 50
  for (let i = co; i * 10 <= mm - 40; i += co) {
    g.font = `${i % 100 === 0 ? 800 : 600} ${i % 100 === 0 ? 14 : 12}px ${CZCIONKA}`
    g.fillStyle = i % 100 === 0 ? CZERWONY : GRAFIT
    g.fillText(String(i), i * cm, pion ? 9 : G - 8)
  }
  if (kursor !== null && kursor >= 0 && kursor <= mm) { g.fillStyle = CZERWONY; g.fillRect(kursor * skala - 1, 0, 2, G) }
  g.restore()
}

function rysunek(g: CanvasRenderingContext2D, n: Nakladka) {
  const { projekt, sciana } = n.stan
  const p = projekt!
  const W = p.sciany[sciana], H = wysokoscSciany(p, sciana)
  const rz = (x: number, y: number) => n.rzut(sciana, x, y)
  const [x0, y0] = rz(0, 0), [x1, yg] = rz(W, H)
  const yMiarki = Math.min(n.h - 30, y0 + 44)
  const xMiarki = Math.max(2, x0 - 46)
  miarka(g, [x0, yMiarki], [x1, yMiarki], W, false, n.kursor?.x ?? null)
  miarka(g, [xMiarki, y0], [xMiarki, yg], H, true, n.kursor?.y ?? null)

  // narożna liczy się ramieniem, które stoi przy tej ścianie
  const ms = p.moduly.flatMap((m) => { const o = obszar(p, m, sciana); return o ? [{ ...m, x: o.x, w: o.w, id: m.id }] : [] })
  // łańcuch wymiarów stojących szafek pod podłogą
  const stoja = [...ms.filter((m) => m.y < 1), ...p.elementy.filter((e) => e.sciana === sciana && e.y < 1 && !ms.some((m) => m.y < 1 && m.x < e.x + e.w - 1 && e.x < m.x + m.w - 1)).map((e) => ({ x: e.x, w: e.w }))].sort((a, b) => a.x - b.x)
  let ost = 0
  for (const m of stoja) {
    if (m.x - ost > 15) wymiar(g, rz(ost, 0)[0], y0 + 22, rz(m.x, 0)[0], y0 + 22, String(Math.round(m.x - ost)), '#7b8589')
    wymiar(g, rz(m.x, 0)[0], y0 + 22, rz(m.x + m.w, 0)[0], y0 + 22, String(m.w))
    ost = m.x + m.w
  }
  if (stoja.length && W - ost > 15) wymiar(g, rz(ost, 0)[0], y0 + 22, x1, y0 + 22, String(Math.round(W - ost)), '#7b8589')
  // wiszące: wymiar nad szafką
  for (const m of ms.filter((q) => q.y >= 1)) {
    const [a, b] = rz(m.x, m.y + m.h + (m.blat ? BLAT : 0)), [c] = rz(m.x + m.w, 0)
    if (!ms.some((q) => q !== m && q.y >= m.y + m.h - 1 && q.y < m.y + m.h + 120 && q.x < m.x + m.w && m.x < q.x + q.w)) wymiar(g, a, b - 14, c, b - 14, String(m.w), GRAFIT, p.kolorSciany)
  }

  for (const e of p.elementy) if (e.sciana === sciana && e.id === n.stan.element) {
    const [a, b] = rz(e.x, e.y + e.h), [c, d] = rz(e.x + e.w, e.y)
    if (e.x > 30) wymiar(g, x0, (b + d) / 2, a, (b + d) / 2, String(Math.round(e.x)), CZERWONY, p.kolorSciany)
    if (W - e.x - e.w > 30) wymiar(g, c, (b + d) / 2, x1, (b + d) / 2, String(Math.round(W - e.x - e.w)), CZERWONY, p.kolorSciany)
    if (e.y > 30) wymiar(g, (a + c) / 2, y0, (a + c) / 2, d, String(Math.round(e.y)), CZERWONY, p.kolorSciany)
  }
  // skos: wysokość przy ścianie i długość w poziomie
  for (const s of p.skosy) if (s.sciana === sciana) {
    const l = s.strona === 'lewy', x = (d: number) => (l ? d : W - d)
    const [ex, ey] = rz(x(0), s.h), [ax, ay] = rz(x(s.od), s.h), [bx, by] = rz(x(s.od + s.w), H)
    g.strokeStyle = CZERWONY; g.lineWidth = 2; g.beginPath(); g.moveTo(ex, ey); g.lineTo(ax, ay); g.lineTo(bx, by); g.stroke()
    const sx = rz(l ? 26 : W - 26, 0)[0]
    wymiar(g, sx, y0, sx, ey, String(s.h), CZERWONY, p.kolorSciany)
    wymiar(g, Math.min(ax, bx), yg - 14, Math.max(ax, bx), yg - 14, String(s.w), CZERWONY)
    if (s.od > 0) wymiar(g, Math.min(ex, ax), yg - 14, Math.max(ex, ax), yg - 14, String(s.od), CZERWONY)
  }
  if (sciana === WYSPA) { g.strokeStyle = 'rgba(35,40,43,.3)'; g.setLineDash([6, 5]); g.lineWidth = 1.5; g.strokeRect(x0, yg, x1 - x0, y0 - yg); g.setLineDash([]) }
  // komin za szafkami: przerywany obrys, żeby było wiadomo, gdzie jest
  for (const e of p.elementy) if (e.typ === 'komin' && e.sciana === sciana) {
    const [a, b] = rz(e.x, Math.min(H, sufit(p, sciana, e.x), sufit(p, sciana, e.x + e.w))), [c, d] = rz(e.x + e.w, 0)
    g.strokeStyle = 'rgba(35,40,43,.75)'; g.lineWidth = 1.5; g.setLineDash([5, 4]); g.strokeRect(a, b, c - a, d - b); g.setLineDash([])
    if (c - a > 34) napis(g, 'komin', (a + c) / 2, b + 15, { tlo: p.kolorSciany, rozm: 12 })
  }
  // uchwyty ściany
  if (n.stan.narzedzie === 'szafka') {
    const [hx, hy] = rz(sciana === 1 ? 0 : W, H / 2), [gx, gy] = rz(W / 2, H)
    for (const [x, y, pion, i] of [[hx, hy, true, sciana], [gx, gy, false, WYSOKOSC]] as const) {
      if (sciana === WYSPA && !pion) continue
      const akt = n.ciagnieSciane === i
      g.fillStyle = akt ? ZOLTY : '#fff'; g.strokeStyle = GRAFIT; g.lineWidth = 1.5
      const [a, b] = pion ? [10, 30] : [30, 10]
      g.beginPath(); g.roundRect(x - a / 2, y - b / 2, a, b, 3); g.fill(); g.stroke()
      if (akt) napis(g, String(i === WYSOKOSC ? H : W), pion ? x + (sciana === 1 ? 34 : -34) : x, pion ? y : y + 22, { tlo: ZOLTY, rozm: 15 })
    }
  }

  // strefa rogu zajęta przez sąsiednią ścianę
  for (const o of przeszkody(p, sciana)) {
    if (!o.rog) continue
    const [ax, ay] = rz(o.x, o.y + o.h), [bx, by] = rz(o.x + o.w, o.y)
    g.save()
    g.beginPath(); g.rect(ax, ay, bx - ax, by - ay); g.clip()
    g.fillStyle = 'rgba(214,219,219,.82)'; g.fillRect(ax, ay, bx - ax, by - ay)
    g.strokeStyle = 'rgba(35,40,43,.28)'; g.lineWidth = 1; g.beginPath()
    for (let k = -(by - ay); k < bx - ax; k += 9) { g.moveTo(ax + k, by); g.lineTo(ax + k + (by - ay), ay) }
    g.stroke(); g.restore()
  }

  if (n.rysowany) {
    const r = n.rysowany
    const [ax, ay] = rz(r.x, r.y + r.h), [bx, by] = rz(r.x + r.w, r.y)
    g.fillStyle = 'rgba(255,203,31,.22)'; g.fillRect(ax, ay, bx - ax, by - ay)
    g.strokeStyle = CZERWONY; g.lineWidth = 2; g.strokeRect(ax, ay, bx - ax, by - ay)
    if (bx - ax > 50) napis(g, String(Math.round(r.w)), (ax + bx) / 2, ay + 14, { kolor: CZERWONY, rozm: 15 })
    if (by - ay > 50) napis(g, String(Math.round(r.h)), ax + 14, (ay + by) / 2, { kolor: CZERWONY, rozm: 15, obrot: -Math.PI / 2 })
  }
  if (n.ciecie) {
    const [ax, ay] = rz(n.ciecie.a[0], n.ciecie.a[1]), [bx, by] = rz(n.ciecie.a[2], n.ciecie.a[3])
    g.strokeStyle = CZERWONY; g.lineWidth = 2; g.setLineDash([7, 4])
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); g.setLineDash([])
    const [l, d] = n.ciecie.wym, mx = (ax + bx) / 2, my = (ay + by) / 2
    if (n.ciecie.pion) { napis(g, String(l), ax - 24, my, { tlo: '#fff', kolor: CZERWONY }); napis(g, String(d), ax + 24, my, { tlo: '#fff', kolor: CZERWONY }) }
    else { napis(g, String(l), mx, ay + 15, { tlo: '#fff', kolor: CZERWONY }); napis(g, String(d), mx, ay - 15, { tlo: '#fff', kolor: CZERWONY }) }
  }
}

function zaznaczenie(g: CanvasRenderingContext2D, n: Nakladka) {
  const s = n.stan, p = s.projekt!
  const plaski = s.widok === 'rysunek'
  const el = p.elementy.find((q) => q.id === s.element)
  const m0 = p.moduly.find((q) => q.id === s.modul)
  if (!m0 && !el) return
  if (m0?.rog && !plaski) { zaznaczenieRogu(g, n); return }
  const ob = m0 && obszar(p, m0, plaski ? s.sciana : m0.sciana)
  if (m0 && !ob) return
  const m = m0 ? { ...m0, x: ob!.x, w: ob!.w, sciana: plaski ? s.sciana : m0.sciana } : { ...el!, blat: false, rog: undefined }
  if (plaski && m.sciana !== s.sciana) return
  const z = plaski ? 0 : el && !m0 ? Math.max(15, m.d) : n.otwarcie > 0.1 ? m.d : m.d + 20
  const pk = (x: number, y: number, zz = z) => n.rzut(m.sciana, m.x + x, m.y + y, zz)
  const wielokat = (pts: [number, number][]) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath() }

  if (m0 && s.komora && (s.zakladka === 'wnetrze' || s.zakladka === 'dodatki')) {
    const q0 = polozenia(p, m0).find((a) => a.komora.id === s.komora)
    const q = q0 && (m0.rog ? { ...q0, x0: 18, x1: m.w - 18 } : q0)
    if (q) { wielokat([pk(q.x0, q.y0), pk(q.x1, q.y0), pk(q.x1, q.y1), pk(q.x0, q.y1)]); g.fillStyle = 'rgba(255,203,31,.2)'; g.fill(); g.strokeStyle = ZOLTY; g.lineWidth = 2; g.stroke() }
  }
  // pod skosem obrys idzie po górnej krawędzi szafki
  const pr = m0 && profil(p, m0)
  const rogi: [number, number][] = [pk(0, 0), pk(m.w, 0), ...(pr ? [...pr].reverse().map(([x, y]) => pk(x, y)) : [pk(m.w, m.h), pk(0, m.h)])]
  wielokat(rogi)
  g.strokeStyle = 'rgba(35,40,43,.55)'; g.lineWidth = 4.5; g.stroke()
  wielokat(rogi)
  g.strokeStyle = ZOLTY; g.lineWidth = n.podniesione ? 4 : 2.5; g.stroke()
  if (n.podniesione) { g.fillStyle = 'rgba(255,203,31,.16)'; g.fill() }

  if (plaski) {
    if (s.narzedzie === 'szafka') {
      // pod skosem uchwyt górny siedzi na najwyższym miejscu szafki
      const szczyt = pr ? pr.filter((q) => q[1] >= Math.max(...pr.map((a) => a[1])) - 1) : null
      const u: [number, number][] = [szczyt ? pk((szczyt[0][0] + szczyt[szczyt.length - 1][0]) / 2, szczyt[0][1]) : pk(m.w / 2, m.h)]
      if (!m.rog || m.x > 1) u.push(pk(0, m.h / 2))
      if (!m.rog || m.x < 1) u.push(pk(m.w, m.h / 2))
      if (m.y > 1) u.push(pk(m.w / 2, 0))
      for (const [x, y] of u) { g.fillStyle = ZOLTY; g.strokeStyle = GRAFIT; g.lineWidth = 1.5; g.fillRect(x - 5, y - 5, 10, 10); g.strokeRect(x - 5, y - 5, 10, 10) }
    }
    const [a, b] = pk(m.w, 0), [, d] = pk(0, m.h)
    wymiar(g, a + 16, b, a + 16, d, String(Math.round(m.h)), GRAFIT, '#fff')
  } else {
    const opis = (a: [number, number], b: [number, number], t: string) => { if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 40) napis(g, t, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { tlo: ZOLTY }) }
    opis(pk(0, 0), pk(m.w, 0), String(m.w)); opis(pk(m.w, 0), pk(m.w, m.h), String(m.h)); opis(pk(m.w, m.h), pk(m.w, m.h, 0), String(m.d))
  }
}

/** Narożna w 3D: obrys w planie na górze i dole szafki. */
function zaznaczenieRogu(g: CanvasRenderingContext2D, n: Nakladka) {
  const m = n.stan.projekt!.moduly.find((q) => q.id === n.stan.modul)!
  const { w, d, h } = m, w2 = m.rog!.w2, f = d + 20
  const lewy = m.rog!.strona === 'lewy'
  const plan: [number, number][] = m.rog!.front === 'ukosny' ? [[w, 0], [w, d], [d, w2], [0, w2]] : [[w, 0], [w, f], [f, f], [f, w2], [0, w2]]
  const pk = (i: number, y: number) => n.rzut(0, m.x + (lewy ? plan[i][0] : w - plan[i][0]), m.y + y, plan[i][1])
  const linie = () => {
    g.beginPath()
    for (const y of [0, h]) plan.forEach((_, i) => { const [a, b] = pk(i, y); i ? g.lineTo(a, b) : g.moveTo(a, b) })
    plan.forEach((_, i) => { const [a, b] = pk(i, 0), [c, e] = pk(i, h); g.moveTo(a, b); g.lineTo(c, e) })
    g.stroke()
  }
  g.lineJoin = 'round'
  g.strokeStyle = 'rgba(35,40,43,.5)'; g.lineWidth = 4; linie()
  g.strokeStyle = ZOLTY; g.lineWidth = 2.2; linie()
  const opis = (a: [number, number], b: [number, number], t: number) => napis(g, String(Math.round(t)), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { tlo: ZOLTY })
  const o = plan.length - 1
  opis(n.rzut(0, m.x + (lewy ? 0 : w), m.y + h, 0), pk(0, h), w); opis(n.rzut(0, m.x + (lewy ? 0 : w), m.y + h, 0), pk(o, h), w2); opis(pk(1, 0), pk(1, h), h)
}
