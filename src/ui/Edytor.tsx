import { useEffect, useRef } from 'react'
import { FIRMA } from '../firma'
import { KATEGORIE } from '../model/katalog'
import { nazwySciany, scianyProjektu } from '../model/uklad'
import { Scena } from '../scena/Scena'
import { cofnij, ponow, powiedz, useStan, ustaw, zmien, type Narzedzie, type Zakladka } from '../store'
import { MenuElementow, Uwagi } from './Menu'
import { Panel } from './Panel'

export const scena: { akt: Scena | null } = { akt: null }

const NARZEDZIA: { id: Narzedzie; nazwa: string; opis: string; ikona: string }[] = [
  { id: 'szafka', nazwa: 'Szafka', opis: 'Rysuj, zaznaczaj i przesuwaj szafki', ikona: 'M3.5 3.5h13v13h-13z' },
  { id: 'rog', nazwa: 'Narożna', opis: 'Wstaw szafkę narożną', ikona: 'M3.5 3.5h13v6h-7v7h-6z' },
  { id: 'pion', nazwa: 'Ścianka', opis: 'Podziel szafkę w pionie', ikona: 'M3.5 3.5h13v13h-13zM10 3.5v13' },
  { id: 'poziom', nazwa: 'Półka stała', opis: 'Podziel szafkę w poziomie', ikona: 'M3.5 3.5h13v13h-13zM3.5 10h13' },
]

export function Edytor({ ukryty }: { ukryty: boolean }) {
  const s = useStan()
  const p = s.projekt!
  const ref = useRef<HTMLDivElement>(null), plotno = useRef<HTMLCanvasElement>(null), nak = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    try { scena.akt = new Scena(ref.current!, plotno.current!, nak.current!) } catch {
      powiedz('Ta przeglądarka nie wyświetla grafiki 3D. Włącz akcelerację sprzętową albo otwórz stronę w Chrome, Edge lub Firefoksie.')
    }
    if (import.meta.env.DEV) (window as unknown as { __scena: Scena | null }).__scena = scena.akt
    return () => { scena.akt?.zniszcz(); scena.akt = null }
  }, [])
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || (e.target as HTMLElement).closest('input, textarea')) return
      const k = e.key.toLowerCase()
      if (k === 'z') { e.preventDefault(); e.shiftKey ? ponow() : cofnij() }
      if (k === 'y') { e.preventDefault(); ponow() }
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [])

  const rysunek = s.widok === 'rysunek'
  const pusto = p.moduly.length === 0
  const wybrany = p.moduly.find((m) => m.id === s.modul)
  const wybierz = (id: Narzedzie) => {
    if (id === 'rog' && p.uklad === 'prosta') {
      zmien((q) => { q.uklad = 'L' }, false, { narzedzie: 'rog' })
      powiedz('Szafka narożna potrzebuje dwóch ścian, więc dodałem lewą. Jej szerokość zmienisz w zakładce Układ.')
    } else ustaw({ narzedzie: id })
  }
  const zakladki: { id: Zakladka; nazwa: string }[] = [
    { id: 'uklad', nazwa: wybrany ? 'Wymiary' : s.element ? 'Element' : 'Układ' }, { id: 'wnetrze', nazwa: 'Wnętrze' }, { id: 'plyty', nazwa: 'Płyty' }, { id: 'dodatki', nazwa: 'Dodatki' },
  ]
  return (
    <div className="edytor" hidden={ukryty}>
      <header className="pasek">
        <button className="pasek-nazwa" onClick={() => ustaw({ ekran: 'start' })} title="Wróć do wyboru mebla">{FIRMA.nazwa}</button>
        <span className="pasek-kat">{KATEGORIE.find((k) => k.id === p.kategoria)!.nazwa}</span>
        <div className="pasek-srodek">
          <button className="ikona" onClick={cofnij} disabled={!s.cofnij.length} aria-label="Cofnij" title="Cofnij (Ctrl+Z)"><Ik d="M8 5L4 9l4 4M4 9h8a4 4 0 0 1 0 8h-2" /></button>
          <button className="ikona" onClick={ponow} disabled={!s.ponow.length} aria-label="Ponów" title="Ponów (Ctrl+Shift+Z)"><Ik d="M12 5l4 4-4 4M16 9H8a4 4 0 0 0 0 8h2" /></button>
        </div>
        <button className="przycisk glowny" disabled={pusto} onClick={() => ustaw({ ekran: 'podsumowanie' })}>Podsumowanie</button>
      </header>

      <section className="scena" aria-label="Widok projektu">
        <div className="scena-pole" ref={ref}>
          <canvas ref={plotno} /><canvas ref={nak} className="nakladka" />
        </div>
        <div className="scena-gora">
          <div className="widoki" role="group" aria-label="Widok">
            <button aria-pressed={rysunek} onClick={() => ustaw({ widok: 'rysunek' })}>Rysunek</button>
            <button aria-pressed={!rysunek} onClick={() => ustaw({ widok: '3d', narzedzie: 'szafka' })}>3D</button>
          </div>
          {rysunek && scianyProjektu(p).length > 1 && (
            <div className="widoki" role="group" aria-label="Ściana">
              {scianyProjektu(p).sort((a, b) => [1, 0, 2, 3].indexOf(a) - [1, 0, 2, 3].indexOf(b)).map((i) => (
                <button key={i} aria-pressed={s.sciana === i} onClick={() => ustaw({ sciana: i, modul: null, element: null, komora: null })}>{nazwySciany[i]}</button>
              ))}
            </div>
          )}
          <button className="wymiar-sciany" title="Zmień wymiary ściany, dodaj okno lub drzwi" onClick={() => ustaw({ zakladka: 'uklad', modul: null, element: null, komora: null })}>{rysunek && s.sciana === 3 ? `Wyspa ${p.sciany[3] / 10} cm` : `Ściana ${p.sciany[rysunek ? s.sciana : 0] / 10} × ${p.wysokosc / 10} cm`}</button>
          {!pusto && <Uwagi p={p} />}
          {!pusto && <button className="otworz" aria-pressed={s.otwarte} onClick={() => ustaw({ otwarte: !s.otwarte })}>{rysunek ? (s.otwarte ? 'Pokaż fronty' : 'Ukryj fronty') : s.otwarte ? 'Zamknij szafki' : 'Otwórz szafki'}</button>}
        </div>
        <div className="narzedzia" role="group" aria-label="Narzędzia rysowania">
            {rysunek && NARZEDZIA.map((n) => (
              <button key={n.id} aria-pressed={s.narzedzie === n.id} title={n.opis} disabled={pusto && (n.id === 'pion' || n.id === 'poziom')} onClick={() => wybierz(n.id)}><Ik d={n.ikona} />{n.nazwa}</button>
            ))}
            <MenuElementow />
        </div>
        {!rysunek && !pusto && <p className="podpis-3d">Przytrzymaj szafkę, żeby ją przesunąć</p>}
        <div className="lupa">
          <button className="ikona" aria-label="Przybliż" onClick={() => scena.akt?.zbliz(0.8)}><Ik d="M10 4v12M4 10h12" /></button>
          <button className="ikona" aria-label="Oddal" onClick={() => scena.akt?.zbliz(1.25)}><Ik d="M4 10h12" /></button>
          <button className="ikona" aria-label="Dopasuj do okna" title="Dopasuj do okna" onClick={() => scena.akt?.dopasuj()}><Ik d="M4 8V4h4M12 4h4v4M16 12v4h-4M8 16H4v-4" /></button>
        </div>
        {rysunek && pusto && s.narzedzie === 'szafka' && !p.elementy.length && (
          <div className="podpowiedz">
            <p><b>Narysuj pierwszą szafkę</b>Przytrzymaj i przeciągnij po ścianie. {p.kategoria === 'kuchnia' ? 'Od podłogi powstanie szafka stojąca, wyżej wisząca.' : 'Szafka dopasuje się do narysowanego prostokąta.'}</p>
            <p>Albo weź gotowy układ z panelu i zmień go po swojemu.</p>
          </div>
        )}
        {s.narzedzie !== 'szafka' && rysunek && <p className="wskazowka">{s.narzedzie === 'rog' ? (p.kategoria === 'szafa' ? 'Kliknij przy rogu pomieszczenia, żeby wstawić szafkę narożną.' : 'Kliknij przy rogu: nisko powstanie dolna szafka narożna, wysoko wisząca.') : `Kliknij w szafce miejsce, w którym ma stanąć ${s.narzedzie === 'pion' ? 'ścianka' : 'półka'}.`} Esc kończy.</p>}
      </section>

      <aside className="panel">
        <nav className="zakladki" role="tablist">
          {zakladki.map((z) => <button key={z.id} role="tab" aria-selected={s.zakladka === z.id} onClick={() => ustaw({ zakladka: z.id })}>{z.nazwa}</button>)}
        </nav>
        <Panel />
      </aside>
    </div>
  )
}

export const Ik = ({ d }: { d: string }) => <svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden><path d={d} /></svg>
