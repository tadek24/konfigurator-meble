import { elem, wyp } from '../model/katalog'
import type { Modul, Projekt } from '../model/typy'
import { BLAT, drzwiPodSkosem, grubKorpusu, obszar, polozenia, profil, sufit, wysokoscSciany, zalamania, wlasnyFront, type PolozenieKomory } from '../model/uklad'

/** Rysunek wnętrza komory, uproszczony jak na szkicu. Współrzędne w mm, y w dół. */
function Wnetrze({ q, t, Y }: { q: PolozenieKomory; t: number; Y: (y: number) => number }) {
  const { komora: k, x0, x1, y0, y1 } = q
  const w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2
  const L = (a: number, b: number, c: number, d: number, key?: string | number) => <line key={key} x1={a} y1={Y(b)} x2={c} y2={Y(d)} />
  const R = (x: number, y: number, rw: number, rh: number, key?: string | number) => <rect key={key} x={x} y={Y(y + rh)} width={Math.max(1, rw)} height={Math.max(1, rh)} />
  const ile = Array.from({ length: k.n }, (_, i) => i)
  switch (k.typ) {
    case 'polki': return <>{ile.map((i) => R(x0, y0 + (h + t) * ((i + 1) / (k.n + 1)) - t, w, t, i))}</>
    case 'szuflady': case 'kosze': {
      const niska = k.niska && k.n > 1 ? Math.min(150, h / k.n) : h / k.n
      const inne = k.n > 1 ? (h - niska) / (k.n - 1) : h
      return <>{ile.map((i) => {
        const y = y0 + i * inne, hh = i === k.n - 1 ? (k.n > 1 ? niska : h) : inne
        return <g key={i}>{R(x0 + 8, y + 6, w - 16, hh - 12)}{k.typ === 'szuflady' ? L(cx - Math.min(60, w / 4), y + hh - 40, cx + Math.min(60, w / 4), y + hh - 40) : [0.25, 0.5, 0.75].map((f) => L(x0 + 8, y + 6 + (hh - 12) * f, x1 - 8, y + 6 + (hh - 12) * f, f))}</g>
      })}</>
    }
    case 'cargo': return <>{L(cx, y0 + 20, cx, y1 - 20)}{ile.map((i) => R(x0 + 14, y0 + 40 + ((h - 80) * i) / k.n, w - 28, 70, i))}</>
    case 'sortownik': return <>{ile.map((i) => R(x0 + 20 + ((w - 40) * i) / k.n + 5, y0 + 40, (w - 40) / k.n - 10, Math.min(h - 120, 420), i))}</>
    case 'buty': return <>{ile.map((i) => { const y = y0 + 30 + ((h - 20) * i) / k.n; return <g key={i}>{L(x0, y, x1, y)}{L(x0, y + 34, x1, y + 34)}</g> })}</>
    case 'drazek': return <>{L(x0, y1 - 60, x1, y1 - 60)}{Array.from({ length: Math.floor(w / 110) }, (_, i) => { const x = x0 + 60 + i * 110; return <path key={i} d={`M${x - 34} ${Y(y1 - 130)}L${x} ${Y(y1 - 85)}L${x + 34} ${Y(y1 - 130)}Z`} /> })}</>
    case 'pantograf': return <>{L(x0 + 40, y1 - 130, x1 - 40, y1 - 130)}{L(x0 + 40, y1 - 130, x0 + 40, y1 - 520)}{L(x1 - 40, y1 - 130, x1 - 40, y1 - 520)}{L(cx, y1 - 130, cx, y1 - 520)}</>
    case 'spodnie': return <>{L(x0, y1 - 60, x1, y1 - 60)}{Array.from({ length: Math.floor(w / 90) }, (_, i) => R(x0 + 40 + i * 90, y1 - 520, 30, 450, i))}</>
    case 'nerka': return <>{[0.12, 0.6].map((f) => <ellipse key={f} cx={cx} cy={Y(y0 + h * f)} rx={w * 0.44} ry={24} />)}</>
    case 'ociekarka': return <>{[0.12, 0.55].map((f) => <g key={f}>{L(x0, y0 + h * f, x1, y0 + h * f)}{Array.from({ length: Math.floor(w / 45) }, (_, i) => L(x0 + 25 + i * 45, y0 + h * f, x0 + 25 + i * 45, y0 + h * f + h * 0.28, i))}</g>)}</>
    case 'wino': { const nx = Math.max(1, Math.round(w / 105)), ny = Math.max(1, Math.round(h / 105)); return <>{Array.from({ length: nx * ny }, (_, i) => <circle key={i} cx={x0 + (w * ((i % nx) + 0.5)) / nx} cy={Y(y0 + (h * (Math.floor(i / nx) + 0.5)) / ny)} r={36} />)}</> }
    case 'wieszaki': return <>{Array.from({ length: Math.max(2, Math.round(w / 170)) }, (_, i, ) => { const n = Math.max(2, Math.round(w / 170)); const x = x0 + (w * (i + 0.5)) / n; return <path key={i} d={`M${x} ${Y(y1 - 110)}v60q0 25 25 25`} fill="none" /> })}</>
    case 'pralka': return <><circle cx={cx} cy={Y(y0 + h * 0.45)} r={Math.min(w, h) * 0.28} />{L(x0, y1 - 110, x1, y1 - 110)}</>
    case 'puste': return null
    default: return <text className="schemat-napis" x={cx} y={Y((y0 + y1) / 2)} fontSize={Math.min(78, (w / wyp(k.typ).nazwa.length) * 1.9)}>{wyp(k.typ).nazwa.replace('Wnęka na ', '')}</text>
  }
}

/** Górna krawędź szafki podniesiona o blat tam, gdzie szafka ma pełną wysokość. */
const krawedz = (m: Modul, pr: [number, number][]): [number, number][] => pr.map(([x, y]) => [x, m.h - y - (m.blat && y >= m.h - 0.5 ? BLAT : 0)])

export function Schemat({ p, m, zazn, onKomora }: { p: Projekt; m: Modul; zazn?: string | null; onKomora?: (id: string) => void }) {
  const t = grubKorpusu(p, m)
  const Y = (y: number) => m.h - y
  const ks = polozenia(p, m)
  const g = Math.max(m.w, m.h) / 170
  const pr = profil(p, m)
  return (
    <svg className="schemat" viewBox={`${-g * 2} ${-(m.blat ? BLAT : 0) - g * 2} ${m.w + g * 4} ${m.h + (m.blat ? BLAT : 0) + g * 4}`} strokeWidth={g * 0.55} role="group" aria-label="Schemat wnętrza szafki">
      {m.blat && <rect className="plyta" x={0} y={-BLAT} width={m.w} height={BLAT} />}
      <rect className="plyta" x={0} y={0} width={m.w} height={m.h - m.cokol} />
      {m.cokol > 0 && <rect x={t} y={m.h - m.cokol} width={m.w - 2 * t} height={m.cokol} className="cokol" />}
      {ks.map((q) => (
        <g key={q.komora.id} className="komora" role={onKomora && 'button'} tabIndex={onKomora && 0} aria-pressed={zazn === q.komora.id} aria-label={`Komora ${q.si + 1}.${q.ki + 1}: ${wyp(q.komora.typ).nazwa}`}
          onClick={() => onKomora?.(q.komora.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onKomora?.(q.komora.id) } }}>
          <rect className="tlo" x={q.x0} y={Y(q.y1)} width={q.x1 - q.x0} height={q.y1 - q.y0} />
          <g className="srodek"><Wnetrze q={q} t={t} Y={Y} /></g>
        </g>
      ))}
      {pr && (
        // to, co wystaje ponad skos, jest zasłonięte, a krawędź skosu narysowana na wierzchu
        <g style={{ pointerEvents: 'none' }}>
          <path stroke="none" style={{ fill: 'var(--papier)' }} d={`M${-g * 2} ${-g * 2}L${m.w + g * 2} ${-g * 2}L${m.w + g * 2} ${m.h - pr[pr.length - 1][1]}L${krawedz(m, pr).reverse().map(([x, y]) => `${x} ${y}`).join('L')}L${-g * 2} ${m.h - pr[0][1]}Z`} />
          <path d={`M${pr.map(([x, y]) => `${x} ${m.h - y}`).join('L')}`} strokeWidth={g} />
        </g>
      )}
    </svg>
  )
}


/** Widok ściany od przodu do podsumowania: fronty z kierunkiem otwierania, numery i wymiary. */
export function Elewacja({ p, sciana, numery }: { p: Projekt; sciana: number; numery: Map<string, number> }) {
  const W = p.sciany[sciana], H = wysokoscSciany(p, sciana)
  const strop = [0, ...zalamania(p, sciana), W].sort((a, b) => a - b).map((x) => `${x} ${H - sufit(p, sciana, x)}`)
  const el = p.elementy.filter((e) => e.sciana === sciana)
  // narożna pojawia się na rysunku obu ścian, na każdej swoim ramieniem
  const ms = p.moduly.flatMap((m) => { const o = obszar(p, m, sciana); return o ? [{ ...m, x: o.x, w: o.w, zRogu: !!m.rog, lewaZakryta: o.x < 1 }] : [] })
  const Y = (y: number) => H - y
  const stoja = ms.filter((m) => m.y < 1).sort((a, b) => a.x - b.x)
  const wisza = ms.filter((m) => m.y >= 1).sort((a, b) => a.x - b.x)
  const wym = (a: number, b: number, y: number, key: string) => (
    <g key={key} className="wym"><path d={`M${a} ${y}H${b}M${a - 22} ${y + 22}l44 -44M${b - 22} ${y + 22}l44 -44`} /><text x={(a + b) / 2} y={y - 26}>{Math.round(b - a)}</text></g>
  )
  const wymV = (a: number, b: number, x: number, key: string) => (
    <g key={key} className="wym"><path d={`M${x} ${Y(a)}V${Y(b)}M${x - 22} ${Y(a) + 22}l44 -44M${x - 22} ${Y(b) + 22}l44 -44`} /><text transform={`translate(${x - 26} ${Y((a + b) / 2)}) rotate(-90)`}>{Math.round(b - a)}</text></g>
  )
  const poziomy = [...new Set([0, ...el.filter((e) => e.typ !== 'komin').flatMap((e) => [e.y, e.y + e.h]), ...ms.flatMap((m) => [m.y, m.y + m.h + (m.blat ? BLAT : 0)]), H].map(Math.round))].sort((a, b) => a - b)
  return (
    <svg className="elewacja" viewBox={`-330 -60 ${W + 400} ${H + 430}`} strokeWidth={5}>
      <path d={`M0 ${H}L${strop.join('L')}L${W} ${H}Z`} className="sciana" />
      <path d={`M-40 ${H}H${W + 40}`} strokeWidth={12} />
      {el.map((e) => (
        <g key={e.id} transform={`translate(${e.x} ${Y(e.y + e.h)})`}>
          <rect width={e.w} height={e.h} className={e.typ === 'komin' ? 'wneka' : 'otwor'} />
          {e.typ === 'okno' && <path className="otw" d={`M0 0L${e.w} ${e.h}M${e.w} 0L0 ${e.h}`} />}
          <text x={e.w / 2} y={e.h / 2 + 20}>{elem(e.typ).nazwa}</text>
          {e.y > 60 && <text x={e.w / 2} y={e.h - 24}>{Math.round(e.w)} × {Math.round(e.h)}</text>}
        </g>
      ))}
      {ms.map((m) => {
        const t = grubKorpusu(p, m)
        const ks = polozenia(p, m).map((q) => (m.zRogu ? { ...q, x0: m.lewaZakryta ? m.d : t, x1: m.lewaZakryta ? m.w - t : m.w - m.d, fx0: m.lewaZakryta ? m.d : 0, fx1: m.lewaZakryta ? m.w : m.w - m.d } : q))
        const pr = profil(p, m), obrys = pr && `M0 ${m.h}L${krawedz(m, pr).map(([x, y]) => `${x} ${y}`).join('L')}L${m.w} ${m.h}Z`
        const fronty: { x: number; y: number; w: number; h: number; otw?: string }[] = []
        if (m.przesuwne) for (let i = 0; i < m.przesuwne; i++) fronty.push({ x: t + ((m.w - 2 * t) * i) / m.przesuwne, y: m.cokol + t, w: (m.w - 2 * t) / m.przesuwne, h: m.h - m.cokol - 2 * t, otw: 'przes' })
        else for (const q of ks) {
          const w = q.fx1 - q.fx0, h = q.fy1 - q.fy0
          if (wlasnyFront(m, q.komora)) {
            const n = q.komora.typ === 'szuflady' ? q.komora.n : 1
            const niska = q.komora.niska && n > 1 ? Math.min(150, h / n) : h / n, inne = n > 1 ? (h - niska) / (n - 1) : h
            for (let i = 0; i < n; i++) fronty.push({ x: q.fx0, y: q.fy0 + i * inne, w, h: i === n - 1 ? (n > 1 ? niska : h) : inne, otw: 'wys' })
          } else if (q.komora.otwarta || wyp(q.komora.typ).bezFrontu || q.sekcja.front === 'brak') fronty.push({ x: q.x0, y: q.y0, w: q.x1 - q.x0, h: q.y1 - q.y0, otw: q.komora.typ === 'piekarnik' || q.komora.typ === 'mikrofala' ? 'agd' : 'wneka' })
          else {
            const o = fronty.at(-1) as (typeof fronty)[0] & { sek?: string } | undefined
            const f = q.sekcja.front
            if (o && o.sek === q.sekcja.id && Math.abs(o.y + o.h - q.fy0) < 1) o.h += h
            else fronty.push({ x: q.fx0, y: q.fy0, w, h, otw: m.zRogu ? 'rog' : f, sek: q.sekcja.id } as (typeof fronty)[0])
          }
        }
        // kierunek otwierania taki, jaki wyjdzie pod skosem, a nie taki, jaki wybrano
        if (pr) for (const f of fronty) if (f.otw === 'lewe' || f.otw === 'prawe' || f.otw === 'para' || f.otw === 'klapa') f.otw = drzwiPodSkosem(pr, f.otw, f.x, f.x + f.w, f.y + f.h).typ
        return (
          <g key={m.id} transform={`translate(${m.x} ${Y(m.y + m.h)})`}>
            {obrys && <clipPath id={`skos-${m.id}`}><path d={obrys} /></clipPath>}
            <g clipPath={obrys ? `url(#skos-${m.id})` : undefined}>
            <rect width={m.w} height={m.h} className="korpus" />
            {m.blat && <rect y={-BLAT} width={m.w} height={BLAT} className="blat" />}
            {fronty.map((f, i) => {
              const y = m.h - f.y - f.h, sr = f.x + f.w / 2
              return (
                <g key={i}>
                  <rect x={f.x} y={y} width={f.w} height={f.h} className={f.otw === 'wneka' ? 'wneka' : f.otw === 'agd' ? 'agd' : 'front'} />
                  {(f.otw === 'lewe' || f.otw === 'lamaneLewe') && <path className="otw" d={`M${f.x + f.w} ${y}L${f.x} ${y + f.h / 2}L${f.x + f.w} ${y + f.h}`} />}
                  {(f.otw === 'prawe' || f.otw === 'lamanePrawe') && <path className="otw" d={`M${f.x} ${y}L${f.x + f.w} ${y + f.h / 2}L${f.x} ${y + f.h}`} />}
                  {f.otw === 'para' && <path className="otw" d={`M${sr} ${y}L${f.x} ${y + f.h / 2}L${sr} ${y + f.h}L${f.x + f.w} ${y + f.h / 2}Z`} />}
                  {(f.otw === 'para' || f.otw?.startsWith('lamane')) && <path d={`M${sr} ${y}V${y + f.h}`} />}
                  {f.otw === 'klapa' && <path className="otw" d={`M${f.x} ${y + f.h}L${sr} ${y}L${f.x + f.w} ${y + f.h}`} />}
                  {f.otw === 'przes' && <path className="otw" d={`M${sr - 120} ${y + f.h / 2}h240m-50 -50l50 50l-50 50`} />}
                </g>
              )
            })}
            </g>
            {obrys && <path d={obrys} />}
            <circle cx={m.w / 2} cy={m.h / 2} r={62} className="numer" /><text x={m.w / 2} y={m.h / 2 + 30} className="numer-t">{numery.get(m.id)}</text>
          </g>
        )
      })}
      {el.filter((e) => e.y < 1 && !stoja.some((m) => m.x < e.x + e.w - 1 && e.x < m.x + m.w - 1)).map((e) => wym(e.x, e.x + e.w, H + 120, 'e' + e.id))}
      {stoja.map((m) => wym(m.x, m.x + m.w, H + 120, 's' + m.id))}
      {wisza.map((m) => wym(m.x, m.x + m.w, H + 230, 'w' + m.id))}
      {wym(0, W, H + 340, 'calosc')}
      {poziomy.slice(1).map((v, i) => v - poziomy[i] > 60 && wymV(poziomy[i], v, -90, 'p' + v))}
      {wymV(0, H, -230, 'wys')}
    </svg>
  )
}
