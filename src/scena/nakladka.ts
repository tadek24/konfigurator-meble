import type { Prost } from '../model/uklad'
import { BLAT, polozenia, przeszkody } from '../model/uklad'
import type { Stan } from '../store'

export interface Nakladka {
  w: number; h: number; stan: Stan
  rzut: (sciana: number, x: number, y: number, z?: number) => [number, number]
  widoczna: boolean
  rysowany: Prost | null
  kursor: { x: number; y: number } | null
  ciecie: { sciana: number; modul: string; sekcja: string; komora: string; x: number; y: number; a: [number, number, number, number]; wym: [number, number]; pion: boolean } | null
  otwarcie: number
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
  const W = p.sciany[sciana], H = p.wysokosc
  const rz = (x: number, y: number) => n.rzut(sciana, x, y)
  const [x0, y0] = rz(0, 0), [x1, yg] = rz(W, H)
  const yMiarki = Math.min(n.h - 30, y0 + 44)
  const xMiarki = Math.max(2, x0 - 46)
  miarka(g, [x0, yMiarki], [x1, yMiarki], W, false, n.kursor?.x ?? null)
  miarka(g, [xMiarki, y0], [xMiarki, yg], H, true, n.kursor?.y ?? null)

  const ms = p.moduly.filter((m) => m.sciana === sciana)
  // łańcuch wymiarów stojących szafek pod podłogą
  const stoja = ms.filter((m) => m.y < 1).sort((a, b) => a.x - b.x)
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
  const m = p.moduly.find((q) => q.id === s.modul)
  if (!m || (s.widok === 'rysunek' && m.sciana !== s.sciana)) return
  const plaski = s.widok === 'rysunek'
  const z = plaski ? 0 : n.otwarcie > 0.1 ? m.d : m.d + 20
  const pk = (x: number, y: number, zz = z) => n.rzut(m.sciana, m.x + x, m.y + y, zz)
  const wielokat = (pts: [number, number][]) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath() }

  if (s.komora && (s.zakladka === 'wnetrze' || s.zakladka === 'dodatki')) {
    const q = polozenia(p, m).find((a) => a.komora.id === s.komora)
    if (q) { wielokat([pk(q.x0, q.y0), pk(q.x1, q.y0), pk(q.x1, q.y1), pk(q.x0, q.y1)]); g.fillStyle = 'rgba(255,203,31,.2)'; g.fill(); g.strokeStyle = ZOLTY; g.lineWidth = 2; g.stroke() }
  }
  const rogi: [number, number][] = [pk(0, 0), pk(m.w, 0), pk(m.w, m.h), pk(0, m.h)]
  wielokat(rogi)
  g.strokeStyle = 'rgba(35,40,43,.55)'; g.lineWidth = 4.5; g.stroke()
  wielokat(rogi)
  g.strokeStyle = ZOLTY; g.lineWidth = 2.5; g.stroke()

  if (plaski) {
    if (s.narzedzie === 'szafka') {
      const u: [number, number][] = [pk(0, m.h / 2), pk(m.w, m.h / 2), pk(m.w / 2, m.h)]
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
