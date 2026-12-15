import { useEffect, useMemo, useState } from 'react'
import { FIRMA } from '../firma'
import { blaty, dlugoscBlatu, formatki, okuciaProjektu, ponumerowane } from '../model/czesci'
import { dekor } from '../model/dekory'
import { naW, nazwaKategorii, odmien, wyp } from '../model/katalog'
import type { Modul } from '../model/typy'
import { BLAT, nazwaPlyty, nazwySciany, obszar, plytaModulu, scianyProjektu } from '../model/uklad'
import { linkDoProjektu, powiedz, useStan, ustaw, zmien } from '../store'
import { scena } from './Edytor'
import { rozkroj } from '../model/rozkroj'
import { Arkusze } from './Arkusze'
import { Rzut } from './Rzut'
import { Elewacja } from './Schemat'
import { Zapytanie } from './Zapytanie'
import { Probka } from './wspolne'

const opisWnetrza = (m: Modul) => {
  const cz: string[] = []
  for (const s of m.sekcje) {
    for (const k of s.komory) {
      const w = wyp(k.typ)
      if (k.typ === 'puste' || (k.typ === 'polki' && !k.n)) continue
      cz.push(k.typ === 'polki' || k.typ === 'szuflady' ? `${k.n} ${odmien(k.n, w.jednostka!)}` : w.nazwa.toLowerCase())
    }
    if (s.naWierzchu) cz.push(naW(s.naWierzchu).nazwa.toLowerCase())
  }
  if (m.rog) cz.unshift(`narożna, ${m.rog.front === 'ukosny' ? 'front ukośny' : 'drzwi łamane'}`)
  if (m.przesuwne) cz.push('drzwi przesuwne')
  if (m.led) cz.push('oświetlenie LED')
  const ile = new Map<string, number>()
  cz.forEach((t) => ile.set(t, (ile.get(t) ?? 0) + 1))
  return [...ile].map(([t, n]) => (n > 1 ? `${n} × ${t}` : t)).join(', ') || 'puste'
}
/** Podgląd w jednym pliku działa w ramce, która blokuje druk i pobieranie. */
const PODGLAD = import.meta.env.MODE === 'jeden-plik'
const lp = (v: number, n = 2) => v.toLocaleString('pl', { minimumFractionDigits: n, maximumFractionDigits: n })

export function Podsumowanie() {
  const p = useStan().projekt!
  const [obrazy, setObrazy] = useState<string[]>([])
  const dane = useMemo(() => {
    const nr = ponumerowane(p), f = formatki(p), b = blaty(p), o = okuciaProjektu(p)
    const pow = new Map<string, number>()
    for (const q of f) if (q.dekor !== 'HDF') pow.set(q.dekor, (pow.get(q.dekor) ?? 0) + (q.dl * q.szer * q.ile) / 1e6)
    return { nr, f, b, o, pow: [...pow].sort((x, y) => y[1] - x[1]), rozk: rozkroj(p), numery: new Map(nr.map(({ m, nr }) => [m.id, nr])) }
  }, [p.moduly, p.plyty, p.uklad, p.sciany, p.uchwyt, p.uslojenie, p.elementy, p.skosy, p.wyspa])
  useEffect(() => {
    window.scrollTo(0, 0)
    const t = setTimeout(() => { const s = scena.akt; if (s) setObrazy([s.zrzut(1200, 760, false), s.zrzut(1200, 760, true)]) }, 30)
    return () => clearTimeout(t)
  }, [])

  const kopiuj = async () => {
    const l = await linkDoProjektu(p)
    try { await navigator.clipboard.writeText(l); powiedz('Link skopiowany. Kto go otworzy, zobaczy ten projekt i może go zmienić u siebie.') } catch { window.prompt('Skopiuj link do projektu:', l) }
  }
  const [formularz, setFormularz] = useState(false)
  const trescCsv = () => {
    const w = [['Płyta', 'Kod', 'Grubość', 'Długość (wzdłuż słojów)', 'Szerokość', 'Sztuk', 'Element', 'Okleina', 'Szafki'].join(';')]
    for (const q of dane.f) { const d = q.dekor === 'HDF' ? { nazwa: 'Płyta HDF', kod: '' } : dekor(q.dekor); w.push([d.nazwa, d.kod, lp(q.grubosc, q.grubosc % 1 ? 1 : 0), q.dl, q.szer, q.ile, q.nazwa, q.okl, q.szafki].join(';')) }
    for (const b of dane.b) { const d = dekor(b.dekor); w.push([d.nazwa, d.kod, BLAT, dlugoscBlatu(b), b.d - b.z0, 1, b.kliny.length ? 'Blat, koniec ściąć do skosu' : 'Blat', 'przód', b.moduly.map((i) => dane.numery.get(i)).join(', ')].join(';')) }
    return '\ufeff' + w.join('\r\n')
  }
  const csv = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([trescCsv()], { type: 'text/csv' }))
    a.download = `formatki-${p.kategoria}.csv`; a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }
  const ark = (id: string) => { const n = dane.rozk.filter((r) => r.dekor === id).reduce((a, r) => a + r.arkusze.length, 0); return `${n} ${odmien(n, ['arkusz', 'arkusze', 'arkuszy'])}` }
  const opisTekstowy = () => [
    `Ściany: ${scianyProjektu(p).map((i) => `${nazwySciany[i].toLowerCase()} ${p.sciany[i]} mm`).join(', ')}; wysokość ${p.wysokosc} mm`,
    ...p.skosy.map((s) => `Skos: ${nazwySciany[s.sciana].toLowerCase()} od ${s.strona === 'lewy' ? 'lewej' : 'prawej'}, ${s.h} mm przy ścianie, długość ${s.w} mm${s.od ? `, zaczyna się ${s.od} mm od ściany` : ''}`),
    '', 'Szafki:', ...dane.nr.map(({ m, nr }) => `${nr}. ${nazwySciany[m.sciana].toLowerCase()}, ${m.rog ? `${m.w} × ${m.rog.w2}` : m.w} × ${m.h} × ${m.d} mm, ${opisWnetrza(m)}`),
    '', 'Płyty:', ...dane.pow.map(([id, m2]) => `${nazwaPlyty(id)}: ${lp(m2)} m², ${ark(id)}`), ...dane.b.map((b) => `Blat ${nazwaPlyty(b.dekor)}: ${dlugoscBlatu(b)} × ${b.d - b.z0} × ${BLAT} mm`),
  ].join('\n')

  return (
    <main className="podsum">
      <header className="podsum-glowa">
        <button className="przycisk" onClick={() => ustaw({ ekran: 'edytor' })}>Wróć do projektu</button>
        {PODGLAD ? <p className="dopisek">Druk, plik do Excela, link i wysyłka do stolarza działają po wgraniu na serwer.</p> : <div>
          <button className="przycisk" onClick={csv}>Formatki do Excela</button>
          <button className="przycisk" onClick={kopiuj}>Kopiuj link</button>
          <button className="przycisk" onClick={() => window.print()}>Drukuj lub zapisz PDF</button>
          <button className="przycisk glowny" onClick={() => setFormularz(true)}>Wyślij do stolarza</button>
        </div>}
      </header>
      {formularz && <Zapytanie p={p} opis={opisTekstowy()} csv={trescCsv()} obraz={obrazy[0]} zamknij={() => setFormularz(false)} />}
      <article className="kartka">
        <div className="kartka-tytul">
          <h1>{nazwaKategorii(p.kategoria)}</h1>
          <p>{FIRMA.nazwa}{FIRMA.telefon && `, tel. ${FIRMA.telefon}`}<br />{new Date().toLocaleDateString('pl', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
        </div>
        <div className="zdjecia">{[0, 1].map((i) => <div key={i}>{obrazy[i] && <img src={obrazy[i]} alt={i ? 'Widok z otwartymi szafkami' : 'Widok projektu'} />}</div>)}</div>

        {scianyProjektu(p).filter((i) => p.moduly.some((m) => obszar(p, m, i))).map((i) => (
          <section key={i}><h2>{p.uklad === 'prosta' ? 'Rysunek z wymiarami' : nazwySciany[i]}</h2><Elewacja p={p} sciana={i} numery={dane.numery} /></section>
        ))}

        <section><h2>Rzut z góry</h2><Rzut p={p} numery={dane.numery} /></section>

        <section>
          <h2>Szafki</h2>
          <div className="tabela"><table>
            <thead><tr><th>Nr</th><th>Szer.</th><th>Wys.</th><th>Głęb.</th><th>Wyposażenie</th><th>Front</th></tr></thead>
            <tbody>{dane.nr.map(({ m, nr }) => <tr key={m.id}><td><b>{nr}</b></td><td>{m.rog ? `${m.w} × ${m.rog.w2}` : m.w}</td><td>{m.h}</td><td>{m.d}</td><td>{opisWnetrza(m)}</td><td>{nazwaPlyty(plytaModulu(p, m, 'front'))}</td></tr>)}</tbody>
          </table></div>
          <p className="dopisek">Wymiary korpusów w milimetrach, bez frontów i blatu.</p>
        </section>

        <section>
          <h2>Płyty</h2>
          <ul className="uzyte">
            {dane.pow.map(([id, m2]) => { const d = dekor(id); return <li key={id}><Probka id={id} /><p><b>{d.nazwa} {d.kod}</b>{d.kolekcja}{d.grubosc ? `, ${String(d.grubosc).replace('.', ',')} mm` : ''}<br />{lp(m2)} m² netto, {ark(id)}</p></li> })}
            {dane.b.map((b, i) => <li key={'b' + i}><Probka id={b.dekor} /><p><b>Blat {nazwaPlyty(b.dekor)}</b>{dlugoscBlatu(b)} × {b.d - b.z0} × {BLAT} mm{b.kliny.length > 0 && ', koniec ściąć do skosu'}</p></li>)}
          </ul>
        </section>

        <section>
          <h2>Okucia i wyposażenie</h2>
          <ul className="okucia">{dane.o.map((o) => <li key={o.nazwa}><span>{o.nazwa}</span><b>{String(o.ile).replace('.', ',')} {o.jm ?? 'szt.'}</b></li>)}</ul>
        </section>

        <section>
          <h2>Formatki</h2>
          <div className="tabela"><table>
            <thead><tr><th>Płyta</th><th>Gr.</th><th>Dł.</th><th>Szer.</th><th>Szt.</th><th>Element</th><th>Okleina</th><th>Szafki</th></tr></thead>
            <tbody>{dane.f.map((q, i) => <tr key={i}><td>{nazwaPlyty(q.dekor)}</td><td>{String(q.grubosc).replace('.', ',')}</td><td>{q.dl}</td><td>{q.szer}</td><td><b>{q.ile}</b></td><td>{q.nazwa}</td><td>{q.okl}</td><td>{q.szafki}</td></tr>)}</tbody>
          </table></div>
          <p className="dopisek">Długość liczona wzdłuż słojów, wymiary gotowe razem z okleiną. Lista jest wstępna, stolarz potwierdza ją po pomiarze.</p>
        </section>

        <section>
          <h2>Rozkrój płyt</h2>
          <Arkusze r={dane.rozk} />
        </section>

        <section className="uwagi">
          <h2><label htmlFor="uwagi">Uwagi dla stolarza</label></h2>
          <textarea id="uwagi" rows={4} value={p.uwagi} placeholder="Na przykład: rura gazowa w lewym rogu, sufit ze skosem, termin do świąt." onChange={(e) => { const v = e.target.value; zmien((q) => { q.uwagi = v }, true) }} />
        </section>
      </article>
    </main>
  )
}
