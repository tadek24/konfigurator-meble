import { useRef, type PointerEvent } from 'react'
import type { Projekt } from '../model/typy'
import { WYSPA, punktWyspy, rzutWyspy, rzuty, scianyPokoju, type Plan } from '../model/uklad'

/** Plan pomieszczenia z góry. Gdy podano `onWyspa`, wyspę można przeciągać. */
export function Rzut({ p, numery, onWyspa }: { p: Projekt; numery?: Map<string, number>; onWyspa?: (x: number, z: number, koniec: boolean) => void }) {
  const svg = useRef<SVGSVGElement>(null)
  const ciag = useRef<{ dx: number; dz: number } | null>(null)
  const W = p.sciany[0], wys = rzutWyspy(p)
  const sc = scianyPokoju(p)
  const D = Math.max(1500, sc.includes(1) ? p.sciany[1] : 0, sc.includes(2) ? p.sciany[2] : 0, wys ? wys.z + wys.d + 500 : 0, ...p.moduly.flatMap((m) => rzuty(p, m).map((r) => r.z + r.d + 300)))
  const G = 110
  const pkt = (e: PointerEvent) => { const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse()); return [q.x, q.y] }
  const ruch = (e: PointerEvent, koniec: boolean) => {
    if (!ciag.current) return
    const [x, z] = pkt(e)
    onWyspa?.(Math.round((x - ciag.current.dx) / 10) * 10, Math.round((z - ciag.current.dz) / 10) * 10, koniec)
    if (koniec) ciag.current = null
  }
  const naPlanie = (s: number, x: number, w: number, d: number): Plan => s === 0 ? { x, z: 0, w, d } : s === 1 ? { x: 0, z: p.sciany[1] - x - w, w: d, d: w } : { x: W - d, z: x, w: d, d: w }
  const pr = (r: Plan, klasa: string, key: string) => <rect key={key} className={klasa} x={r.x} y={r.z} width={r.w} height={r.d} />
  const dolne = [...p.moduly].sort((a, b) => a.y - b.y)
  const wym = (a: [number, number], b: [number, number], t: number, key: string) => t > 60 && (
    <g key={key} className="wym"><path d={`M${a[0]} ${a[1]}L${b[0]} ${b[1]}`} /><text x={(a[0] + b[0]) / 2 + (a[0] === b[0] ? 130 : 0)} y={(a[1] + b[1]) / 2 + (a[0] === b[0] ? 24 : -26)}>{Math.round(t)}</text></g>
  )
  return (
    <svg ref={svg} className="rzut" viewBox={`${-G - 30} ${-G - 30} ${W + 2 * G + 60} ${D + G + 60}`} strokeWidth={6} role="img" aria-label="Rzut z góry">
      <rect className="podloga" x={0} y={0} width={W} height={D} />
      <rect className="mur" x={sc.includes(1) ? -G : 0} y={-G} width={W + (sc.includes(1) ? G : 0) + (sc.includes(2) ? G : 0)} height={G} />
      {sc.includes(1) && <rect className="mur" x={-G} y={0} width={G} height={p.sciany[1]} />}
      {sc.includes(2) && <rect className="mur" x={W} y={0} width={G} height={p.sciany[2]} />}
      {p.elementy.map((e) => {
        const r = naPlanie(e.sciana, e.x, e.w, e.d || 1)
        if (e.d > 0) return pr(r, 'mur', e.id)
        const o = e.sciana === 0 ? { ...r, z: -G, d: G } : e.sciana === 1 ? { ...r, x: -G, w: G } : { ...r, x: W, w: G }
        return <g key={e.id}>{pr(o, 'otwor', e.id)}{e.typ === 'okno' && (e.sciana === 0 ? <path d={`M${o.x} ${-G / 2}h${o.w}`} /> : <path d={`M${o.x + G / 2} ${o.z}v${o.d}`} />)}</g>
      })}
      {dolne.filter((m) => m.sciana !== WYSPA).map((m) => (
        <g key={m.id} className={m.y >= 900 ? 'gorna' : 'dolna'}>
          {rzuty(p, m).map((r, i) => pr(r, '', m.id + i))}
          {numery && m.y < 900 && (() => { const r = rzuty(p, m)[0]; return <text x={r.x + r.w / 2} y={r.z + r.d / 2 + 34}>{numery.get(m.id)}</text> })()}
        </g>
      ))}
      {wys && (
        <g className={`wyspa ${onWyspa ? 'ruchoma' : ''}`}
          onPointerDown={(e) => { if (!onWyspa) return; const [x, z] = pkt(e); ciag.current = { dx: x - p.wyspa!.x, dz: z - p.wyspa!.z }; e.currentTarget.setPointerCapture(e.pointerId) }}
          onPointerMove={(e) => ruch(e, false)} onPointerUp={(e) => ruch(e, true)} onPointerCancel={(e) => ruch(e, true)}>
          {pr(wys, '', 'wyspa')}
          {p.moduly.filter((m) => m.sciana === WYSPA).map((m) => { const r = rzuty(p, m)[0]; return <g key={m.id}>{pr(r, '', m.id)}{numery && <text x={r.x + r.w / 2} y={r.z + r.d / 2 + 34}>{numery.get(m.id)}</text>}</g> })}
          {(() => { const a = punktWyspy(p, p.sciany[WYSPA] / 2 - 110, 470), b = punktWyspy(p, p.sciany[WYSPA] / 2, 600), c = punktWyspy(p, p.sciany[WYSPA] / 2 + 110, 470); return <path className="przod" d={`M${a}L${b}L${c}Z`} /> })()}
        </g>
      )}
      {wys && wym([wys.x + wys.w / 2, 0], [wys.x + wys.w / 2, wys.z], wys.z, 'z')}
      {wys && wym([0, wys.z + wys.d / 2], [wys.x, wys.z + wys.d / 2], wys.x, 'x')}
      {wys && wym([wys.x + wys.w, wys.z + wys.d / 2], [W, wys.z + wys.d / 2], W - wys.x - wys.w, 'x2')}
    </svg>
  )
}
