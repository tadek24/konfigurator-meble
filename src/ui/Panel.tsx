import { useEffect, useMemo, useRef, useState } from 'react'
import { DEKORY, GRUPY, KOLEKCJE, WZORY, dekor, type Dekor } from '../model/dekory'
import { ELEMENTY, KOLORY_OKUC, KOLORY_SCIAN, NA_WIERZCHU, UCHWYTY, WYPOSAZENIE, elem, naW, odmien, wyp } from '../model/katalog'
import { SZABLONY, zSzablonu, nowyProjekt, zastosujSzablon } from '../model/szablony'
import type { StronaSkosu, WymiarySkosu, ElementSciany, Komora, Modul, Projekt, Rola, Sekcja, TypFrontu, TypNaWierzchu, TypWnetrza, Uklad, Wykonczenie } from '../model/typy'
import {
  BLAT, NAZWY_WARIANTU, WYSOKOSC, WYSPA, dodajNarozna, nazwaKonca, wolneKonce, wysokoscSciany, wyspaPasuje, dosunRogi, drzwiZeSkosem, elementPasuje, granice, kolidujeModul, komora, minRamie, rogSzafki, rogiProjektu, szafkaZProstokata, wariantyRogu, wszystkoSieMiesci, zamienNaNarozna, zmienSciane, nazwySciany, nowyId, ostrzezenia, plytaModulu, podzielKomore, podzielSekcje, przelicz, scianyProjektu, sekcja, sprawdz,
  sprawdzWierzch, wlasnyFront, wolneMiejsce, wstaw, type Blad,
} from '../model/uklad'
import { miniatura, obrazAkcesorium } from '../scena/miniatury'
import { pobierz, powiedz, punktHistorii, useStan, ustaw, zmien, zmienModul } from '../store'
import { dodajSkos, pokazSkos, usunSkos, zastosujSkos } from '../skosy'
import { wstawElement, wstawWyspe } from './Menu'
import { Rzut } from './Rzut'
import { Schemat } from './Schemat'
import { Licznik, Pole, Probka, Przelacznik, Wybor } from './wspolne'

export function Panel() {
  const s = useStan()
  const p = s.projekt!
  const m = p.moduly.find((q) => q.id === s.modul)
  const el = p.elementy.find((q) => q.id === s.element)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { ref.current?.scrollTo(0, 0) }, [s.zakladka, s.element, !s.modul])
  return (
    <div className={`panel-tresc panel-${s.zakladka}`} ref={ref} role="tabpanel">
      {s.zakladka === 'uklad' && (m ? <Wymiary p={p} m={m} /> : el ? <PanelElementu p={p} e={el} /> : <UkladPomieszczenia p={p} />)}
      {s.zakladka === 'wnetrze' && (m ? <WnetrzePanel p={p} m={m} komoraId={s.komora} /> : <Wskaz p={p} co="zobaczyć jej wnętrze" />)}
      {s.zakladka === 'plyty' && <Plyty p={p} m={m} />}
      {s.zakladka === 'dodatki' && <Dodatki p={p} m={m} komoraId={s.komora} />}
    </div>
  )
}

const Wskaz = ({ p, co }: { p: Projekt; co: string }) => (
  <p className="pusto">{p.moduly.length ? `Kliknij szafkę w projekcie, żeby ${co}.` : 'Najpierw narysuj szafkę na ścianie albo weź gotowy układ z zakładki Układ.'}</p>
)

/* ---------- układ pomieszczenia ---------- */

const IKONY_UKLADU: Record<Uklad, string> = { prosta: 'M3 6h26', L: 'M6 24V6h23', U: 'M4 24V6h24v18' }

function UkladPomieszczenia({ p }: { p: Projekt }) {
  const { sciana } = useStan()
  const [obrazy, setObrazy] = useState<string[]>([])
  useEffect(() => {
    let zyje = true
    ;(async () => {
      const w: string[] = []
      for (let i = 0; i < SZABLONY[p.kategoria].length; i++) {
        await new Promise((r) => setTimeout(r, 30))
        if (!zyje) return
        const q = zSzablonu(p.kategoria, i)
        q.moduly = q.moduly.filter((a) => a.sciana === 0)
        w.push(miniatura(q, 70, 2).url); setObrazy([...w])
      }
    })()
    return () => { zyje = false }
  }, [p.kategoria])

  const wstawSzablon = (i: number) => {
    const bylo = p.moduly.length > 0
    zmien((q) => {
      const n = nowyProjekt(q.kategoria)
      zastosujSzablon(n, i)
      n.plyty = q.plyty; n.uchwyt = q.uchwyt; n.okucia = q.okucia; n.uslojenie = q.uslojenie; n.kolorSciany = q.kolorSciany; n.uwagi = q.uwagi
      n.moduly.forEach((m) => przelicz(n, m))
      if (!n.wyspa) delete q.wyspa
      Object.assign(q, n)
    }, false, { modul: null, element: null, komora: null, sciana: 0, widok: '3d', narzedzie: 'szafka' })
    if (bylo) powiedz('Gotowy układ zastąpił poprzedni projekt. Możesz to cofnąć.')
  }
  const scianaNa = (i: number, v: number) => {
    let ok = true
    zmien((q) => { ok = zmienSciane(q, i, v); return ok ? undefined : false })
    if (!ok) powiedz('Meble, okna lub drzwi nie zmieszczą się przy takim wymiarze. Najpierw je przesuń, zwęź albo usuń.')
  }
  const zmienUklad = (u: Uklad) => {
    const n = { ...p, uklad: u }
    const zostaje = (s: number) => scianyProjektu(n).includes(s)
    const naRogu = (m: Modul) => !m.rog || rogiProjektu(n).includes(m.rog.strona)
    const znika = p.moduly.some((m) => !zostaje(m.sciana) || !naRogu(m)) || p.elementy.some((e) => !zostaje(e.sciana))
    zmien((q) => { q.uklad = u; q.moduly = q.moduly.filter((m) => zostaje(m.sciana) && naRogu(m)); q.elementy = q.elementy.filter((e) => zostaje(e.sciana)); const k = wolneKonce(q); q.skosy = q.skosy.filter((s) => k.some((a) => a.sciana === s.sciana && a.strona === s.strona)); if (q.skosy.length || p.skosy.length) q.moduly.forEach((m) => przelicz(q, m)) }, false, { sciana: 0, modul: null, element: null, komora: null })
    if (znika) powiedz('To, co stało przy usuniętej ścianie i w jej rogu, zniknęło razem z nią. Możesz to cofnąć.')
  }
  const wstawRog = (strona: 'lewy' | 'prawy', w: ReturnType<typeof wariantyRogu>[number]) => {
    let wynik: ReturnType<typeof dodajNarozna> | undefined
    zmien((q) => { wynik = dodajNarozna(q, strona, w); return 'id' in wynik ? undefined : false })
    const r = wynik as ReturnType<typeof dodajNarozna> | undefined
    if (r && 'tekst' in r) powiedz(r.tekst)
    else if (r) { ustaw({ modul: r.id, element: null, komora: null, widok: '3d' }); if (r.uwaga) powiedz(r.uwaga) }
  }
  return (
    <>
      <h2>Ściany</h2>
      <div className="uklady" role="group" aria-label="Kształt zabudowy">
        {(['prosta', 'L', 'U'] as Uklad[]).map((u) => (
          <button key={u} aria-pressed={p.uklad === u} onClick={() => zmienUklad(u)}>
            <svg viewBox="0 0 32 30" width="40" height="36" fill="none" stroke="currentColor" strokeWidth="4" aria-hidden><path d={IKONY_UKLADU[u]} /></svg>
            {u === 'prosta' ? 'Jedna ściana' : u === 'L' ? 'W literę L' : 'W literę U'}
          </button>
        ))}
      </div>
      <div className="pola">
        {scianyProjektu(p).map((i) => <Pole key={i} nazwa={i === WYSPA ? 'Długość wyspy' : p.uklad === 'prosta' ? 'Szerokość ściany' : nazwySciany[i]} wartosc={p.sciany[i]} min={i === WYSPA ? 600 : 800} max={i === WYSPA ? 4000 : 8000} onZmiana={(v) => scianaNa(i, v)} />)}
        <Pole nazwa="Wysokość" wartosc={p.wysokosc} min={1800} max={4000} onZmiana={(v) => scianaNa(WYSOKOSC, v)} />
      </div>
      <div className="kolory" role="group" aria-label="Kolor ściany">
        {KOLORY_SCIAN.map((k) => <button key={k.hex} style={{ background: k.hex }} title={k.nazwa} aria-label={`Kolor ściany: ${k.nazwa}`} aria-pressed={p.kolorSciany === k.hex} onClick={() => zmien((q) => { q.kolorSciany = k.hex })} />)}
      </div>
      <h2>Okna, drzwi i przeszkody{p.uklad !== 'prosta' && <small>{nazwySciany[sciana === WYSPA ? 0 : sciana].toLowerCase()}</small>}</h2>
      <div className="wybor">{ELEMENTY.map((e) => <button key={e.id} onClick={() => wstawElement(e.id)}>{e.nazwa}</button>)}</div>
      {p.elementy.length > 0 && <ul className="elementy">{p.elementy.map((e) => (
        <li key={e.id}><button className="link" onClick={() => ustaw({ element: e.id, modul: null, komora: null, sciana: e.sciana, widok: 'rysunek', narzedzie: 'szafka' })}>{elem(e.typ).nazwa}</button> {scianyProjektu(p).length > 1 && nazwySciany[e.sciana].toLowerCase() + ', '}{Math.round(e.x)} mm od lewej</li>
      ))}</ul>}
      <h2>Skosy</h2>
      {wolneKonce(p).map((g) => <PoleSkosu key={g.sciana + g.strona} p={p} g={g} />)}
      {p.skosy.length > 0 && <p className="dopisek">Na rysunku strzałka przesuwa skos w lewo i w prawo, żółte koła zmieniają jego wysokość i długość, a czerwony krzyżyk go usuwa.</p>}
      {(p.kategoria === 'kuchnia' || p.kategoria === 'szafa' || p.wyspa) && <PanelWyspy p={p} />}
      {rogiProjektu(p).length > 0 && (
        <>
          <h2>Szafki narożne</h2>
          {rogiProjektu(p).map((r) => (
            <div className="rog-wiersz" key={r}><span>{r === 'lewy' ? 'Lewy róg' : 'Prawy róg'}</span><div className="wybor">{wariantyRogu(p).map((w) => <button key={w} onClick={() => wstawRog(r, w)}>{NAZWY_WARIANTU[w]}</button>)}</div></div>
          ))}
        </>
      )}
      <h2>Gotowe układy</h2>
      <ul className="szablony">
        {SZABLONY[p.kategoria].map((z, i) => (
          <li key={z.nazwa}>
            <button onClick={() => wstawSzablon(i)}>
              <span className="szablon-obraz">{obrazy[i] && <img src={obrazy[i]} alt="" />}</span>
              <span><b>{z.nazwa}</b>{z.opis}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

function PoleSkosu({ p, g }: { p: Projekt; g: StronaSkosu }) {
  const s = p.skosy.find((q) => q.sciana === g.sciana && q.strona === g.strona)
  const W = p.sciany[g.sciana]
  const nazwa = p.uklad === 'prosta' ? `Skos ${nazwaKonca(p, g)}` : `Skos: ${nazwaKonca(p, g)}`
  if (!s) return <div className="skos"><div className="skos-glowa"><span>{nazwa}</span><button className="przycisk" onClick={() => dodajSkos(g)}>Dodaj</button></div></div>
  const zm = (z: Partial<WymiarySkosu>) => zastosujSkos(g, { ...s, ...z }, false)
  const druga = wolneKonce(p).find((k) => (k.sciana !== g.sciana || k.strona !== g.strona) && !p.skosy.some((q) => q.sciana === k.sciana && q.strona === k.strona))
  return (
    <div className="skos jest">
      <div className="skos-glowa"><b>{nazwa}</b><button className="przycisk grozny" onClick={() => usunSkos(g)}>Usuń</button></div>
      <div className="pola">
        <Pole nazwa="Wysokość" wartosc={s.h} min={300} max={p.wysokosc - 100} onZmiana={(h) => zm({ h })} />
        <Pole nazwa="Długość" wartosc={s.w} min={200} max={W - s.od} onZmiana={(w) => zm({ w })} />
        <Pole nazwa="Od ściany" wartosc={s.od} min={0} max={W - s.w} onZmiana={(od) => zm({ od })} />
      </div>
      <p className="dopisek">
        <button className="link" onClick={() => pokazSkos(g)}>Pokaż na rysunku</button>
        {druga && <button className="link" onClick={() => zastosujSkos(druga, { h: s.h, w: s.w, od: s.od }, true, g)}>Przenieś {p.uklad === 'prosta' ? `na ${druga.strona === 'lewy' ? 'lewą' : 'prawą'} stronę` : `(${nazwaKonca(p, druga)})`}</button>}
      </p>
    </div>
  )
}

function PanelWyspy({ p }: { p: Projekt }) {
  const przed = useRef<Projekt | null>(null)
  const w = p.wyspa
  if (!w) return (
    <>
      <h2>Wyspa</h2>
      <button className="przycisk" onClick={wstawWyspe}>Dodaj wyspę</button>
    </>
  )
  const zm = (z: Partial<typeof w>) => {
    let ok = true
    zmien((q) => { q.wyspa = { ...q.wyspa!, ...z }; ok = wyspaPasuje(q); return ok ? undefined : false })
    if (!ok) powiedz('Wyspa zaszłaby na szafki albo ścianę.')
  }
  return (
    <>
      <h2>Wyspa<small>przeciągnij ją na planie</small></h2>
      <Rzut p={p} onWyspa={(x, z, koniec) => {
        przed.current ??= p
        zmien((q) => { q.wyspa = { ...q.wyspa!, x, z }; return wyspaPasuje(q) ? undefined : false }, true)
        if (koniec) { if (pobierz().projekt !== przed.current) punktHistorii(przed.current); przed.current = null }
      }} />
      <div className="akcje">
        <button className="przycisk" onClick={() => zm({ obrot: ((w.obrot + 90) % 360) as typeof w.obrot })}>Obróć o 90°</button>
        <button className="przycisk" onClick={() => ustaw({ sciana: WYSPA, widok: 'rysunek', modul: null, element: null })}>Rysuj szafki</button>
        <button className="przycisk grozny" onClick={() => zmien((q) => { delete q.wyspa; q.moduly = q.moduly.filter((m) => m.sciana !== WYSPA) }, false, { modul: null, komora: null, sciana: 0 })}>Usuń</button>
      </div>
      <div className="pola dwa"><Pole nazwa="Blat wysunięty na hokery" wartosc={w.nawis} min={0} max={400} onZmiana={(nawis) => zm({ nawis })} /></div>
    </>
  )
}

/* ---------- wymiary szafki ---------- */

const nieMiesci = 'W tym miejscu się nie mieści: zachodzi na sąsiednią szafkę, wychodzi poza ścianę albo nie pasuje pod skos.'

function Wymiary({ p, m }: { p: Projekt; m: Modul }) {
  const g = granice(p, m)
  const ostrz = ostrzezenia(p, m)
  const zm = (z: Partial<Modul>) => {
    const n = { ...m, ...z }
    if (n.rog) dosunRogi({ ...p, moduly: [n] })
    if (n.rog && Math.min(n.w, n.rog.w2) < minRamie(n.d)) return powiedz(`Przy tej głębokości ramię szafki narożnej musi mieć co najmniej ${minRamie(n.d)} mm.`)
    if (kolidujeModul({ ...p, moduly: p.moduly.map((q) => (q.id === m.id ? n : q)) }, n)) return powiedz(nieMiesci)
    zmienModul(m.id, (q, pp) => { Object.assign(q, z); dosunRogi(pp); przelicz(pp, q) })
  }
  const duplikuj = () => {
    const x = wolneMiejsce(p, m.sciana, m.w, m.h, m.y)
    if (x === null) return powiedz('Na tej ścianie nie ma już miejsca na drugą taką szafkę.')
    const id = nowyId()
    zmien((q) => {
      const k = structuredClone(m)
      k.id = id; k.x = x
      k.sekcje.forEach((s) => { s.id = nowyId(); s.komory.forEach((a) => (a.id = nowyId())) })
      q.moduly.push(k)
    }, false, { modul: id, komora: null })
  }
  const rogObok = rogSzafki(p, m)
  const naNarozna = () => {
    let b: Blad | null = null
    zmien((q) => { b = zamienNaNarozna(q, q.moduly.find((a) => a.id === m.id)!, rogObok!); return b ? false : undefined }, false, { komora: null })
    const c = b as Blad | null
    if (c) powiedz(c.tekst)
  }
  const naProsta = () => zmien((q) => {
    const i = q.moduly.findIndex((a) => a.id === m.id)
    const n = szafkaZProstokata(q, 0, { x: m.x, y: m.y, w: m.w, h: m.h })
    q.moduly[i] = { ...n, id: m.id, d: m.d, cokol: m.cokol, blat: m.blat, plyty: m.plyty }
    przelicz(q, q.moduly[i])
    return wszystkoSieMiesci(q) ? undefined : false
  }, false, { komora: null })
  return (
    <>
      <h2>{m.rog ? 'Szafka narożna' : 'Wymiary korpusu'}</h2>
      <div className="pola">
        {m.rog && <Pole nazwa={m.rog.strona === 'lewy' ? 'Ściana lewa' : 'Ściana prawa'} wartosc={Math.round(m.rog.w2)} min={g.minW} max={1500} onZmiana={(w2) => zm({ rog: { ...m.rog!, w2 } })} />}
        <Pole nazwa={m.rog ? 'Ściana główna' : 'Szerokość'} wartosc={Math.round(m.w)} min={g.minW} max={m.rog ? 1500 : p.sciany[m.sciana]} onZmiana={(w) => zm({ w })} />
        <Pole nazwa="Wysokość" wartosc={Math.round(m.h)} min={g.minH} max={wysokoscSciany(p, m.sciana)} onZmiana={(h) => zm({ h })} />
        <Pole nazwa="Głębokość" wartosc={m.d} min={120} max={900} onZmiana={(d) => zm({ d })} />
      </div>
      <p className="dopisek">{m.blat ? `Z blatem ${m.h + BLAT} mm wysokości. ` : ''}Z frontem {m.d + 20} mm głębokości.</p>
      {m.rog && <Wybor nazwa="Front szafki narożnej" wartosc={m.rog.front} onZmiana={(front) => zm({ rog: { ...m.rog!, front } })} opcje={[{ id: 'lamany', nazwa: 'Drzwi łamane' }, { id: 'ukosny', nazwa: 'Front ukośny' }]} />}
      <h2>Położenie</h2>
      <div className="pola">
        {!m.rog && <Pole nazwa="Od lewej" wartosc={Math.round(m.x)} max={p.sciany[m.sciana]} onZmiana={(x) => zm({ x })} />}
        <Pole nazwa="Od podłogi" wartosc={Math.round(m.y)} max={p.wysokosc} onZmiana={(y) => zm({ y })} />
        <Pole nazwa="Cokół" wartosc={m.cokol} max={Math.min(200, m.h - 160)} onZmiana={(cokol) => zm({ cokol })} />
      </div>
      <div className="przelaczniki">
        {(p.kategoria !== 'szafa') && m.y + m.h < 1200 && <Przelacznik nazwa="Blat" wl={m.blat} onZmiana={(blat) => { zm({ blat }); }} />}
        <Przelacznik nazwa={m.y > 900 ? 'Oświetlenie pod szafką' : 'Oświetlenie wnętrza'} wl={m.led} onZmiana={(led) => zm({ led })} />
      </div>
      {!m.rog && m.h > 1500 && m.w >= 900 && m.d >= 450 && (
        <>
          <h2>Drzwi</h2>
          <Wybor nazwa="Rodzaj drzwi" wartosc={m.przesuwne} onZmiana={(n) => zm({ przesuwne: n })} opcje={[{ id: 0, nazwa: 'Uchylne' }, { id: 2, nazwa: 'Przesuwne 2' }, { id: 3, nazwa: 'Przesuwne 3' }]} />
          {m.przesuwne > 0 && <Przelacznik nazwa="Jedno skrzydło z lustrem" wl={m.przesuwneLustro} onZmiana={(v) => zm({ przesuwneLustro: v })} />}
        </>
      )}
      {ostrz.length > 0 && <div className="uwaga">{ostrz.map((o, i) => <p key={i}>{o.tekst}</p>)}</div>}
      <div className="akcje">
        {rogObok && <button className="przycisk" onClick={naNarozna}>Zamień na narożną</button>}
        {m.rog ? <button className="przycisk" onClick={naProsta}>Zamień na prostą</button> : <button className="przycisk" onClick={duplikuj}>Powiel szafkę</button>}
        <button className="przycisk grozny" onClick={() => zmien((q) => { q.moduly = q.moduly.filter((a) => a.id !== m.id) }, false, { modul: null, komora: null })}>Usuń szafkę</button>
      </div>
    </>
  )
}

/* ---------- okno, drzwi, komin ---------- */

function PanelElementu({ p, e }: { p: Projekt; e: ElementSciany }) {
  const zm = (z: Partial<ElementSciany>) => {
    const n = { ...e, ...z }
    if (!elementPasuje(p, n)) return powiedz(e.typ === 'komin' ? 'Tu się nie mieści. Szafka musi być głębsza od komina o co najmniej 6 cm, a narożnej nie da się na nim postawić.' : 'Tu się nie mieści: zachodzi na szafkę albo inny element, albo wychodzi poza ścianę.')
    zmien((q) => { Object.assign(q.elementy.find((a) => a.id === e.id)!, z) })
  }
  const W = p.sciany[e.sciana], stoi = e.typ === 'drzwi' || e.typ === 'przejscie' || e.typ === 'komin'
  return (
    <>
      <h2>{elem(e.typ).nazwa}<small>{nazwySciany[e.sciana].toLowerCase()}</small></h2>
      <div className="pola">
        <Pole nazwa="Szerokość" wartosc={Math.round(e.w)} min={100} max={W} onZmiana={(w) => zm({ w })} />
        {e.typ !== 'komin' && <Pole nazwa="Wysokość" wartosc={Math.round(e.h)} min={100} max={p.wysokosc} onZmiana={(h) => zm({ h })} />}
        {e.d > 0 && <Pole nazwa="Głębokość" wartosc={e.d} min={30} max={900} onZmiana={(d) => zm({ d })} />}
      </div>
      <div className="pola">
        <Pole nazwa="Od lewej" wartosc={Math.round(e.x)} max={W} onZmiana={(x) => zm({ x })} />
        <Pole nazwa="Od prawej" wartosc={Math.round(W - e.x - e.w)} max={W} onZmiana={(v) => zm({ x: W - e.w - v })} />
        {!stoi && <Pole nazwa="Od podłogi" wartosc={Math.round(e.y)} max={p.wysokosc} onZmiana={(y) => zm({ y })} />}
      </div>
      <p className="dopisek">{e.typ === 'komin' ? 'Przeciągnij go na rysunku albo w 3D, także za szafki. Szafka musi być głębsza od komina o co najmniej 6 cm, a półki, plecy i blat dostaną wycięcie.' : 'Możesz go też przeciągnąć na rysunku albo w 3D. Szafki nie wejdą na to miejsce.'}</p>
      {e.typ === 'komin' && <p className="dopisek">Jeśli to czynny komin dymowy albo spalinowy, przed zabudową zapytaj kominiarza o wymagany odstęp od płyt i dostęp do wyczystki.</p>}
      <div className="akcje">
        <button className="przycisk" onClick={() => ustaw({ element: null })}>Gotowe</button>
        <button className="przycisk grozny" onClick={() => zmien((q) => { q.elementy = q.elementy.filter((a) => a.id !== e.id) }, false, { element: null })}>Usuń</button>
      </div>
    </>
  )
}

/* ---------- wnętrze ---------- */

const znajdz = (m: Modul, id: string | null): [Sekcja, Komora] => {
  for (const s of m.sekcje) for (const k of s.komory) if (k.id === id) return [s, k]
  return [m.sekcje[0], m.sekcje[0].komory[0]]
}

const FRONTY: { id: TypFrontu; nazwa: string }[] = [
  { id: 'lewe', nazwa: 'Zawiasy z lewej' }, { id: 'prawe', nazwa: 'Zawiasy z prawej' }, { id: 'para', nazwa: 'Dwoje drzwi' },
  { id: 'klapa', nazwa: 'Klapa do góry' }, { id: 'zaslepka', nazwa: 'Zaślepka' }, { id: 'brak', nazwa: 'Bez drzwi' },
]

/** Wstawia wyposażenie albo mówi, czemu się nie da, i proponuje podział. */
function sprobuj(m: Modul, sek: string, kom: string, typ: TypWnetrza) {
  let blad: Blad | null = null
  zmienModul(m.id, (q, p) => {
    const s = q.sekcje.find((a) => a.id === sek)!
    blad = wstaw(p, q, s, s.komory.find((a) => a.id === kom)!, typ)
    return blad ? false : undefined
  }, { komora: kom, modul: m.id })
  const b = blad as Blad | null
  if (!b) return
  powiedz(b.tekst, b.podziel ? {
    nazwa: `Podziel na ${b.podziel} i wstaw`,
    f: () => zmienModul(m.id, (q, p) => {
      const s = q.sekcje.find((a) => a.id === sek)!
      if (!podzielSekcje(p, q, s, b.podziel)) return false
      const n = q.sekcje.find((a) => a.id === sek)!
      if (wstaw(p, q, n, n.komory.find((a) => a.id === kom)!, typ)) return false
    }, { komora: kom, modul: m.id }),
  } : undefined)
}

function WnetrzePanel({ p, m, komoraId }: { p: Projekt; m: Modul; komoraId: string | null }) {
  const [s, k] = znajdz(m, komoraId)
  const w = wyp(k.typ)
  const zmK = (f: (k: Komora, s: Sekcja, m: Modul, p: Projekt) => void | false) => zmienModul(m.id, (q, pp) => {
    const a = q.sekcje.find((b) => b.id === s.id)!
    return f(a.komory.find((b) => b.id === k.id)!, a, q, pp)
  }, { komora: k.id })
  const usunKomore = () => zmienModul(m.id, (q, pp) => {
    const a = q.sekcje.find((b) => b.id === s.id)!
    if (a.komory.length > 1) a.komory = a.komory.filter((b) => b.id !== k.id)
    else q.sekcje = q.sekcje.filter((b) => b.id !== s.id)
    przelicz(pp, q)
  }, { komora: null })
  const podSkosem = drzwiZeSkosem(p, m).find((q) => q.sekcja.id === s.id)?.d
  const maDrzwi = !m.przesuwne && s.komory.some((q) => !wlasnyFront(m, q) && !wyp(q.typ).bezFrontu)
  const typy: TypWnetrza[] = m.rog ? ['polki', 'puste', ...(p.kategoria === 'kuchnia' ? ['karuzela' as const] : p.kategoria === 'szafa' || p.kategoria === 'przedpokoj' ? ['drazek' as const] : [])] : ['polki', 'szuflady', 'puste']
  return (
    <>
      <Schemat p={p} m={m} zazn={k.id} onKomora={(id) => ustaw({ komora: id })} />
      <h2>{w.nazwa}<small>{m.rog ? `szafka narożna, wysokość ${k.h} mm` : `wnęka ${s.w} × ${k.h} mm`}</small></h2>
      <Wybor nazwa="Wyposażenie komory" wartosc={k.typ} onZmiana={(t) => sprobuj(m, s.id, k.id, t)} opcje={[...typy.map((t) => ({ id: t, nazwa: wyp(t).nazwa })), ...(typy.includes(k.typ) ? [] : [{ id: k.typ, nazwa: w.nazwa }])]} />
      {!m.rog && <p className="dopisek"><button className="link" onClick={() => ustaw({ zakladka: 'dodatki', komora: k.id })}>Wybierz z dodatków</button>: {p.kategoria === 'kuchnia' ? 'cargo, piekarnik, ociekarka i inne' : p.kategoria === 'lazienka' ? 'kosz na pranie, pralka i inne' : p.kategoria === 'salon' ? 'półka na wino' : 'drążki, kosze, półki na buty i inne'}.</p>}
      {w.n && w.n[0] !== w.n[1] && <Licznik nazwa={odmien(5, w.jednostka!).replace(/^./, (c) => 'Liczba ' + c)} wartosc={k.n} min={k.typ === 'polki' ? 0 : w.n[0]} max={Math.max(w.n[0], Math.min(w.n[1], Math.floor(k.h / (k.typ === 'polki' ? 70 : k.typ === 'buty' ? 110 : 95))))} onZmiana={(n) => zmK((q) => { q.n = n })} />}
      <div className="przelaczniki">
        {k.typ === 'szuflady' && k.n > 1 && <Przelacznik nazwa="Górna szuflada niższa" wl={!!k.niska} onZmiana={(v) => zmK((q) => { q.niska = v })} />}
        {k.typ === 'szuflady' && <Przelacznik nazwa={p.kategoria === 'kuchnia' ? 'Wkład na sztućce' : 'Organizer w górnej szufladzie'} wl={!!k.wklad} onZmiana={(v) => zmK((q) => { q.wklad = v })} />}
        {k.typ === 'szuflady' && !m.przesuwne && s.front !== 'brak' && <Przelacznik nazwa="Schowane za drzwiami" wl={!!k.wewn} onZmiana={(v) => zmK((q) => { q.wewn = v })} />}
        {!wlasnyFront(m, k) && !w.bezFrontu && s.front !== 'brak' && !m.przesuwne && <Przelacznik nazwa="Otwarta wnęka, bez drzwi" wl={!!k.otwarta} onZmiana={(v) => zmK((q) => { q.otwarta = v })} />}
      </div>
      <div className="pola dwa">
        {!m.rog && <Pole nazwa="Szerokość wnęki" wartosc={s.w} min={80} max={m.w} onZmiana={(v) => m.sekcje.length > 1 ? zmK((_, a, q, pp) => { a.w = v; przelicz(pp, q, a.id) }) : powiedz('To jedyna wnęka w szafce. Zmień szerokość całej szafki w zakładce Wymiary.')} />}
        <Pole nazwa="Wysokość komory" wartosc={k.h} min={60} max={m.h} onZmiana={(v) => w.stala ? powiedz(`Wysokość tej komory wynika ze sprzętu: ${w.stala} mm.`) : s.komory.length > 1 ? zmK((a, _, q, pp) => { a.h = v; przelicz(pp, q, undefined, a.id) }) : powiedz('To jedyna komora w tej wnęce. Zmień wysokość całej szafki w zakładce Wymiary.')} />
      </div>
      <div className="akcje">
        {!m.rog && <button className="przycisk" onClick={() => { let ok = false; zmK((_, a, q, pp) => { ok = podzielSekcje(pp, q, a); return ok ? undefined : false }); if (!ok) powiedz('Ta wnęka jest za wąska, żeby ją podzielić.') }}>Podziel pionowo</button>}
        <button className="przycisk" onClick={() => { let ok = false; zmK((a, b, q, pp) => { ok = podzielKomore(pp, q, b, a); return ok ? undefined : false }); if (!ok) powiedz(w.stala ? 'Wnęki na sprzęt nie można dzielić.' : 'Ta komora jest za niska, żeby ją podzielić.') }}>Podziel poziomo</button>
        {(m.sekcje.length > 1 || s.komory.length > 1) && <button className="przycisk grozny" onClick={usunKomore}>Usuń komorę</button>}
      </div>
      {maDrzwi && (
        <>
          <h2>Drzwi tej wnęki</h2>
          <Wybor nazwa="Drzwi" wartosc={s.front} onZmiana={(f) => zmK((_, a) => { a.front = f })} opcje={m.rog ? FRONTY.filter((f) => f.id === 'brak' || (m.rog!.front === 'ukosny' ? f.id === 'lewe' || f.id === 'prawe' : f.id === 'prawe')).map((f) => (m.rog!.front === 'lamany' && f.id === 'prawe' ? { ...f, nazwa: 'Drzwi łamane' } : f)) : FRONTY} />
          {podSkosem && <p className="dopisek">{podSkosem.zablokowane ? 'Pod tym skosem drzwi się nie otworzą. Podziel wnękę ścianką w najwyższym miejscu.'
            : podSkosem.typ.startsWith('lamane') ? `Pod skosem drzwi wiszą po wyższej stronie (${podSkosem.typ === 'lamaneLewe' ? 'lewej' : 'prawej'}) i składają się na pół, inaczej zahaczyłyby o sufit.`
              : `Pod skosem zawiasy są po wyższej stronie, czyli ${podSkosem.typ === 'lewe' ? 'z lewej' : 'z prawej'}. Z drugiej strony drzwi zahaczyłyby o sufit.`}</p>}
          {s.front !== 'brak' && s.front !== 'zaslepka' && <Wybor nazwa="Wykończenie drzwi" wartosc={s.wyk} onZmiana={(v: Wykonczenie) => zmK((_, a) => { a.wyk = v })} opcje={[{ id: 'plyta', nazwa: 'Płyta' }, { id: 'szklo', nazwa: 'Szkło w ramce' }, { id: 'lustro', nazwa: 'Lustro' }]} />}
        </>
      )}
      {m.przesuwne > 0 && <p className="dopisek">Szafka ma drzwi przesuwne. Zmienisz je w zakładce Wymiary.</p>}
    </>
  )
}

/* ---------- płyty ---------- */

const bezOgonkow = (t: string) => t.toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[̀-ͯ]/g, '')

const opisWariantu = (d: Dekor) => `${d.kod}, ${d.kolekcja}${d.grubosc ? `, ${String(d.grubosc).replace('.', ',')} mm` : ''}`

function Plyty({ p, m }: { p: Projekt; m?: Modul }) {
  const [rola, setRola] = useState<Rola>('front')
  const [tylko, setTylko] = useState(false)
  const [szukaj, setSzukaj] = useState('')
  const [kol, setKol] = useState('')
  const akt = m ? plytaModulu(p, m, rola) : p.plyty[rola]
  const d = dekor(akt)
  const [grupa, setGrupa] = useState(d.grupa)
  useEffect(() => setGrupa(d.grupa), [rola])
  const szuka = !!szukaj.trim() || !!kol
  const lista = useMemo(() => {
    const t = bezOgonkow(szukaj.trim())
    // jeden kafelek na dekor; kolekcja i wyszukiwanie zawężają też wykończenia
    return WZORY.filter((w) => szuka || w.grupa === grupa).map((w) => ({ ...w, warianty: w.warianty.filter((q) => (!kol || q.kolekcja === kol) && (!t || bezOgonkow(`${q.nazwa} ${q.kod} ${q.kolekcja}`).includes(t))) })).filter((w) => w.warianty.length)
  }, [szukaj, kol, grupa, szuka])
  const warianty = WZORY.find((w) => w.nazwa === d.nazwa)!.warianty
  const maBlat = p.moduly.some((q) => q.blat)
  const wybierz = (id: string) => zmien((q) => {
    const tu = tylko && m ? q.moduly.find((a) => a.id === m.id) : null
    if (tu) tu.plyty[rola] = id
    else { q.plyty[rola] = id; q.moduly.forEach((a) => delete a.plyty[rola]) }
    if (rola === 'korpus') q.moduly.forEach((a) => przelicz(q, a))
  })
  return (
    <>
      <div className="plyty-glowa">
        <Wybor nazwa="Część mebla" wartosc={rola} onZmiana={setRola} opcje={[{ id: 'front', nazwa: 'Fronty' }, { id: 'korpus', nazwa: 'Korpus' }, ...(maBlat ? [{ id: 'blat' as Rola, nazwa: 'Blat' }] : [])]} />
        <div className="plyta-akt">
          <Probka id={akt} />
          <p><b>{d.nazwa}</b>{d.kod}<br />{d.kolekcja}{d.grubosc ? `, ${rola === 'blat' ? `blat ${BLAT}` : String(d.grubosc).replace('.', ',')} mm` : ''}</p>
        </div>
        {warianty.length > 1 && (
          <label className="wykonczenie"><span>Wykończenie</span>
            <select value={akt} onChange={(e) => wybierz(e.target.value)}>{warianty.map((v) => <option key={v.id} value={v.id}>{opisWariantu(v)}</option>)}</select>
          </label>
        )}
        {m && <Przelacznik nazwa="Zmień tylko w zaznaczonej szafce" wl={tylko} onZmiana={setTylko} />}
        {rola === 'front' && d.rysunek !== 'J' && <Wybor nazwa="Kierunek usłojenia" wartosc={p.uslojenie} onZmiana={(u) => zmien((q) => { q.uslojenie = u })} opcje={[{ id: 'pion', nazwa: 'Słoje pionowo' }, { id: 'poziom', nazwa: 'Słoje poziomo' }]} />}
        <div className="szukaj">
          <input type="search" placeholder="Nazwa lub kod, np. K003" aria-label="Szukaj płyty" value={szukaj} onChange={(e) => setSzukaj(e.target.value)} />
          <select aria-label="Kolekcja" value={kol} onChange={(e) => setKol(e.target.value)}><option value="">Każda kolekcja</option>{KOLEKCJE.map((k) => <option key={k}>{k}</option>)}</select>
        </div>
        <div className="grupy" role="group" aria-label="Grupa kolorów">
          {GRUPY.map((g) => (
            <button key={g.id} aria-pressed={!szuka && grupa === g.id} onClick={() => { setGrupa(g.id); setSzukaj(''); setKol('') }}>
              {g.kolor.startsWith('#') ? <span className="probka" style={{ background: g.kolor }} /> : <Probka id={DEKORY.find((q) => q.kod === g.kolor)!.id} />}{g.id}
            </button>
          ))}
        </div>
      </div>
      <h2>{szuka ? 'Wyniki wyszukiwania' : grupa}<small>{lista.length} {odmien(lista.length, ['dekor', 'dekory', 'dekorów'])}</small></h2>
      <ul className="wzornik">
        {lista.map((w) => {
          const q = w.warianty.find((v) => v.id === akt) ?? w.warianty[0]
          return (
            <li key={w.nazwa}>
              <button aria-pressed={w.nazwa === d.nazwa} onClick={() => wybierz(q.id)} title={`${q.nazwa} ${q.kod}, ${q.kolekcja}`}>
                <Probka id={q.id} /><b>{q.nazwa}</b><span>{w.warianty.length > 1 ? `${w.warianty.length} ${odmien(w.warianty.length, ['wykończenie', 'wykończenia', 'wykończeń'])}` : q.kod}</span>
              </button>
            </li>
          )
        })}
      </ul>
      {!lista.length && <p className="pusto">Nie ma płyty pasującej do wyszukiwania. <button className="link" onClick={() => { setSzukaj(''); setKol('') }}>Wyczyść wyszukiwanie</button></p>}
      <p className="dopisek">Cała oferta to {DEKORY.length} płyty ze strefaplyt.pl. Kolory na ekranie są poglądowe, przed zamówieniem obejrzyj wzornik.</p>
    </>
  )
}

/* ---------- dodatki ---------- */

/** Szafka pokazowa do obrazka akcesorium. */
function pokaz(typ: TypWnetrza | TypNaWierzchu, p: Projekt): Projekt {
  const q = nowyProjekt(p.kategoria)
  q.plyty = { korpus: 'K680_PD/18', front: 'K003_PW/18', blat: 'K350_RT/18' }
  q.okucia = 'czarny'; q.uchwyt = 'brak'
  const baza: Modul = { id: 'pokaz', sciana: 0, x: 0, y: 0, w: 600, h: 820, d: 560, cokol: 0, blat: false, led: false, przesuwne: 0, przesuwneLustro: false, plyty: {}, sekcje: [] }
  const na = NA_WIERZCHU.find((n) => n.id === typ)
  if (na) {
    Object.assign(baza, typ === 'tv' ? { w: 1600, h: 420, d: 400 } : typ === 'siedzisko' ? { w: 900, h: 400, d: 400 } : typ === 'umywalka' ? { w: 800, h: 420, d: 460, blat: true } : { w: 800, h: 420, blat: true })
    baza.sekcje = [sekcja(700, [komora('puste', 300)], { front: 'zaslepka', naWierzchu: na.id })]
  } else {
    const w = wyp(typ as TypWnetrza)
    const rozm: Partial<Record<TypWnetrza, [number, number, number, number?]>> = {
      karuzela: [900, 820, 560, 2], cargo: [300, 820, 560, 2], sortownik: [600, 820, 560, 2], nerka: [900, 820, 560, 2], ociekarka: [800, 720, 320], wino: [450, 560, 320], piekarnik: [600, 631, 560], mikrofala: [600, 416, 400],
      lodowka: [600, 1900, 560], okap: [600, 420, 320], drazek: [900, 1200, 600], pantograf: [900, 1500, 600], spodnie: [800, 900, 600], kosze: [700, 800, 600, 3], buty: [800, 700, 400, 3],
      wieszaki: [900, 700, 250], pranie: [450, 700, 400], pralka: [660, 900, 600],
    }
    const [sw, h, gl, n] = rozm[typ as TypWnetrza] ?? [600, 820, 560]
    Object.assign(baza, { w: sw, h, d: gl, y: typ === 'ociekarka' || typ === 'okap' ? 0 : 0 })
    baza.sekcje = [sekcja(sw, [komora(w.id, h, n ?? w.n?.[0]), ...(typ === 'okap' ? [komora('polki', 200, 0)] : [])], { front: 'brak' })]
  }
  if (typ === 'karuzela') baza.rog = { strona: 'lewy', w2: 900, front: 'lamany' }
  q.moduly = [baza]
  przelicz(q, baza)
  return q
}

function Obraz({ typ, p }: { typ: TypWnetrza | TypNaWierzchu; p: Projekt }) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    let zyje = true
    const t = setTimeout(() => zyje && setUrl(obrazAkcesorium(typ, pokaz(typ, p), !NA_WIERZCHU.some((n) => n.id === typ))), 30)
    return () => { zyje = false; clearTimeout(t) }
  }, [typ])
  return <span className="dodatek-obraz">{url && <img src={url} alt="" />}</span>
}

function Dodatki({ p, m, komoraId }: { p: Projekt; m?: Modul; komoraId: string | null }) {
  const akc = WYPOSAZENIE.filter((w) => w.akcesorium && w.kat.includes(p.kategoria))
  const gorne = NA_WIERZCHU.filter((n) => n.kat.includes(p.kategoria))
  const brakSzafki = () => powiedz(p.moduly.length ? 'Kliknij najpierw szafkę, do której ma trafić ten dodatek.' : 'Najpierw narysuj szafkę na ścianie.')

  const dodaj = (typ: TypWnetrza) => {
    if (!m) return brakSzafki()
    const wszystkie = m.sekcje.flatMap((s) => s.komory.map((k) => [s, k] as const))
    // wskazana komora, a gdy żadna nie jest wskazana, pierwsza, w której się zmieści
    const cel = wszystkie.find(([, k]) => k.id === komoraId) ?? wszystkie.find(([s, k]) => !sprawdz(p, m, s, k, typ)) ?? wszystkie[0]
    sprobuj(m, cel[0].id, cel[1].id, typ)
  }
  const naGore = (typ: TypNaWierzchu) => {
    if (!m) return brakSzafki()
    const s0 = komoraId ? znajdz(m, komoraId)[0] : m.sekcje.find((s) => s.naWierzchu === typ) ?? m.sekcje.find((s) => !sprawdzWierzch(m, s, typ)) ?? m.sekcje[0]
    const jest = s0.naWierzchu === typ
    const b = jest ? null : sprawdzWierzch(m, s0, typ)
    if (b) return powiedz(b.tekst)
    zmienModul(m.id, (q) => { q.sekcje.find((s) => s.id === s0.id)!.naWierzchu = jest ? undefined : typ })
  }
  const uzyte = new Set(m?.sekcje.flatMap((s) => s.komory.map((k) => k.typ as string)).concat(m.sekcje.flatMap((s) => s.naWierzchu ?? [])))
  const cel = m && komoraId ? znajdz(m, komoraId) : null
  return (
    <>
      <p className="cel">{!m ? (p.moduly.length ? 'Kliknij szafkę w projekcie, a potem wybierz dodatek.' : 'Najpierw narysuj szafkę, potem dodasz do niej wyposażenie.') : cel ? <>Dodatek trafi do zaznaczonej komory <b>{cel[0].w} × {cel[1].h} mm</b>.</> : 'Dodatek trafi do pierwszej pasującej komory. Kliknij komorę, żeby wybrać inną.'}</p>
      {akc.length > 0 && (
        <>
          <h2>Do wnętrza szafki</h2>
          <ul className="dodatki">
            {akc.map((w) => (
              <li key={w.id}><button aria-pressed={uzyte.has(w.id)} onClick={() => dodaj(w.id)}><Obraz typ={w.id} p={p} /><b>{w.nazwa}</b><span>{w.opis}</span></button></li>
            ))}
          </ul>
        </>
      )}
      {gorne.length > 0 && (
        <>
          <h2>{p.kategoria === 'kuchnia' || p.kategoria === 'lazienka' ? 'Na blat' : 'Na szafkę'}</h2>
          <ul className="dodatki">
            {gorne.map((n) => (
              <li key={n.id}><button aria-pressed={uzyte.has(n.id)} onClick={() => naGore(n.id)}><Obraz typ={n.id} p={p} /><b>{naW(n.id).nazwa}</b><span>{uzyte.has(n.id) ? 'Kliknij, żeby usunąć' : n.opis}</span></button></li>
            ))}
          </ul>
        </>
      )}
      <h2>Uchwyty<small>w całym projekcie</small></h2>
      <Wybor nazwa="Uchwyty" wartosc={p.uchwyt} onZmiana={(u) => zmien((q) => { q.uchwyt = u })} opcje={UCHWYTY} />
      <h2>Kolor uchwytów i okuć</h2>
      <div className="kolory podpisane" role="group" aria-label="Kolor okuć">
        {KOLORY_OKUC.map((k) => <button key={k.id} aria-pressed={p.okucia === k.id} onClick={() => zmien((q) => { q.okucia = k.id })}><i style={{ background: k.hex }} />{k.nazwa}</button>)}
      </div>
    </>
  )
}
