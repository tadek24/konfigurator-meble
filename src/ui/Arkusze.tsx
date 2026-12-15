import { nazwaPlyty } from '../model/uklad'
import { OBRZYNKA, RZAZ, type Rozkroj } from '../model/rozkroj'
import { odmien } from '../model/katalog'

/** Rysunki arkuszy z rozmieszczonymi formatkami. */
export function Arkusze({ r }: { r: Rozkroj[] }) {
  return (
    <>
      {r.map((g) => (
        <div className="rozkroj" key={g.dekor + g.grubosc}>
          <h3>{nazwaPlyty(g.dekor)}, {String(g.grubosc).replace('.', ',')} mm<small>{g.arkusze.length} {odmien(g.arkusze.length, ['arkusz', 'arkusze', 'arkuszy'])} {g.format[0]} × {g.format[1]} mm</small></h3>
          {g.zaDuze.map((z) => <p className="uwaga" key={z.nazwa + z.dl}>{z.nazwa} {z.dl} × {z.szer} mm ({z.ile} szt.) nie mieści się na arkuszu. Trzeba podzielić szafkę albo łączyć płytę.</p>)}
          <div className="arkusze">
            {g.arkusze.map((a, i) => (
              <figure key={i}>
                <svg viewBox={`-6 -6 ${g.format[0] + 12} ${g.format[1] + 12}`} strokeWidth={5}>
                  <rect className="arkusz" width={g.format[0]} height={g.format[1]} />
                  <g transform={`translate(${OBRZYNKA} ${OBRZYNKA})`}>
                    {a.kawalki.map((k, j) => {
                      const pion = k.h > k.w, dl = Math.max(k.w, k.h), szer = Math.min(k.w, k.h), f = Math.min(78, szer * 0.62, dl / 5.4)
                      return (
                        <g key={j}>
                          <title>{`${k.nazwa}, ${k.dl} × ${k.szer} mm, szafka ${k.szafki}`}</title>
                          <rect className="formatka" x={k.x} y={k.y} width={k.w} height={k.h} />
                          {f > 26 && <text fontSize={f} transform={`translate(${k.x + k.w / 2} ${k.y + k.h / 2})${pion ? ' rotate(-90)' : ''}`} dy="0.34em">{Math.round(dl)} × {Math.round(szer)}</text>}
                        </g>
                      )
                    })}
                  </g>
                </svg>
                <figcaption>Arkusz {i + 1}, wykorzystany w {Math.round(a.wykorzystanie * 100)}%</figcaption>
              </figure>
            ))}
          </div>
        </div>
      ))}
      <p className="dopisek">Układ zakłada cięcie {RZAZ} mm i obcięty brzeg {OBRZYNKA} mm. Dekory z rysunkiem mają słoje wzdłuż arkusza, jednolite są obracane, żeby zmarnować mniej płyty. Blatów tu nie ma.</p>
    </>
  )
}
