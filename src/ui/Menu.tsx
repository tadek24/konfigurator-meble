import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ELEMENTY } from '../model/katalog'
import { kontrola, type Uwaga } from '../model/kontrola'
import type { Projekt, TypElementu } from '../model/typy'
import { dodajWyspe, nazwySciany, nowyElement, scianyPokoju, nazwaKonca, wolneKonce, WYSPA, type Blad } from '../model/uklad'
import { dodajSkos, usunSkos } from '../skosy'
import { pobierz, powiedz, ustaw, useStan, zmien } from '../store'

/** Przycisk z rozwijaną listą. Zamyka się po wyborze, kliknięciu obok i po Esc. */
function Rozwijane({ przycisk, klasa, tytul, children }: { przycisk: ReactNode; klasa: string; tytul: string; children: (zamknij: () => void) => ReactNode }) {
  const [otw, setOtw] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!otw) return
    const klik = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOtw(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOtw(false) }
    document.addEventListener('pointerdown', klik, true); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', klik, true); document.removeEventListener('keydown', esc) }
  }, [otw])
  return (
    <div className={`rozwijane ${klasa}`} ref={ref}>
      <button aria-expanded={otw} title={tytul} onClick={() => setOtw(!otw)}>{przycisk}</button>
      {otw && <div className="rozwijane-tresc">{children(() => setOtw(false))}</div>}
    </div>
  )
}

/** Wstawia okno, drzwi itd. na bieżącej ścianie, a gdy jest zajęta, na pierwszej wolnej. */
export function wstawElement(typ: TypElementu) {
  const s = pobierz(), p = s.projekt!
  let blad = ''
  for (const i of [...scianyPokoju(p)].sort((a, b) => Number(b === s.sciana) - Number(a === s.sciana))) {
    const e = nowyElement(p, i, typ)
    if ('tekst' in e) { blad ||= e.tekst; continue }
    zmien((q) => { q.elementy.push(e) }, false, { element: e.id, modul: null, komora: null, sciana: i, widok: 'rysunek', narzedzie: 'szafka', zakladka: 'uklad' })
    if (i !== s.sciana) powiedz(`Na wybranej ścianie nie było miejsca, więc wstawiłem to tutaj: ${nazwySciany[i].toLowerCase()}.`)
    return
  }
  powiedz(blad)
}

export function wstawWyspe() {
  if (pobierz().projekt!.wyspa) return ustaw({ sciana: WYSPA, widok: 'rysunek', zakladka: 'uklad', modul: null, element: null, komora: null })
  let b: Blad | null = null
  zmien((q) => { b = dodajWyspe(q); return b ? false : undefined }, false, { widok: '3d', narzedzie: 'szafka', zakladka: 'uklad', modul: null, element: null, komora: null })
  const c = b as Blad | null
  powiedz(c ? c.tekst : 'Wyspa dodana. Przesuniesz ją na planie w zakładce Układ.')
}

const IKONY: Record<TypElementu, string> = {
  okno: 'M3 4h18v16H3zM12 4v16M3 12h18', drzwi: 'M6 21V3h12v18M3 21h18M14.5 12v1.5', przejscie: 'M6 21V3h12v18M2 21h4M18 21h4', komin: 'M7 21V3h10v18M3 21h18M7 9h10M7 15h10M12 3v6M12 15v6', grzejnik: 'M3 7h18v11H3zM7.5 7v11M12 7v11M16.5 7v11',
}

/** Każdy koniec ściany ma własną pozycję: dodaje skos, a gdy już jest, usuwa go. */
function PozycjeSkosow({ zamknij }: { zamknij: () => void }) {
  const p = useStan().projekt!
  return wolneKonce(p).map((g) => {
    const jest = p.skosy.some((s) => s.sciana === g.sciana && s.strona === g.strona)
    return (
      <button key={g.sciana + g.strona} onClick={() => { zamknij(); jest ? usunSkos(g) : dodajSkos(g) }}>
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden><path d={g.strona === 'lewy' ? 'M21 21V4h-7L3 14v7z' : 'M3 21V4h7l11 10v7z'} />{jest && <path d="M2 2l20 20" />}</svg>
        {jest ? 'Usuń skos' : 'Skos'} {p.uklad === 'prosta' ? nazwaKonca(p, g) : `(${nazwaKonca(p, g)})`}
      </button>
    )
  })
}

export const MenuElementow = () => (
  <Rozwijane klasa="menu-elementow" tytul="Dodaj okno, drzwi, komin, grzejnik, skos albo wyspę" przycisk={<><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d={IKONY.okno} /></svg><span>Okno, drzwi, skos, wyspa</span></>}>
    {(zamknij) => <>{ELEMENTY.map((e) => (
      <button key={e.id} onClick={() => { zamknij(); wstawElement(e.id) }}>
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden><path d={IKONY[e.id]} /></svg>{e.nazwa}
      </button>
    ))}
      <PozycjeSkosow zamknij={zamknij} />
      <button onClick={() => { zamknij(); wstawWyspe() }}><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden><path d="M2 9h20v3H2zM4 12v8h16v-8M12 12v8" /></svg>Wyspa</button>
    </>}
  </Rozwijane>
)

export function Uwagi({ p }: { p: Projekt }) {
  const lista = kontrola(p)
  const pokaz = (u: Uwaga) => ustaw({ modul: u.modul ?? null, element: null, komora: null, ...(u.sciana !== undefined ? { sciana: u.sciana } : {}) })
  const popraw = (u: Uwaga) => {
    let ok = false
    zmien((q) => { ok = u.popraw!.f(q); return ok ? undefined : false })
    powiedz(ok ? 'Poprawione. Możesz to cofnąć strzałką u góry.' : 'Tego nie da się poprawić automatycznie, bo brakuje miejsca. Przesuń albo zwęź szafki obok.')
  }
  return (
    <Rozwijane klasa="menu-uwag" tytul="Automatyczna kontrola projektu" przycisk={<>Uwagi <b className={lista.length ? 'sa' : ''}>{lista.length}</b></>}>
      {() => lista.length ? (
        <ul>{lista.map((u, i) => (
          <li key={u.tekst + i}>
            <p>{u.tekst}</p>
            {u.modul && <button className="link" onClick={() => pokaz(u)}>Pokaż</button>}
            {u.popraw && <button className="link" onClick={() => popraw(u)}>{u.popraw.nazwa}</button>}
          </li>
        ))}</ul>
      ) : <p className="bez-uwag">Nic nie budzi zastrzeżeń. Sprawdzam rogi, szczeliny, wymiary wyposażenia{p.kategoria === 'kuchnia' ? ' i wygodę układu kuchni' : ''}.</p>}
    </Rozwijane>
  )
}
