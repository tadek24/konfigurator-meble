import { useEffect, useRef, useState, type FormEvent } from 'react'
import { FIRMA } from '../firma'
import { nazwaKategorii } from '../model/katalog'
import type { Projekt } from '../model/typy'
import { linkDoProjektu, zmien } from '../store'

const BLEDY: Record<string, string> = {
  niegotowe: 'Wysyłka nie jest jeszcze włączona na tej stronie. Zapisz projekt jako PDF albo skopiuj link i prześlij go stolarzowi.',
  kontakt: 'Podaj imię oraz telefon albo e-mail.',
  email: 'Ten adres e-mail wygląda na niepełny. Sprawdź go.',
}
const naB64 = (t: string) => btoa(Array.from(new TextEncoder().encode(t), (c) => String.fromCharCode(c)).join(''))

/** Formularz wysyłający projekt do stolarza. */
export function Zapytanie({ p, opis, csv, obraz, zamknij }: { p: Projekt; opis: string; csv: string; obraz?: string; zamknij: () => void }) {
  const [stan, setStan] = useState<'pisze' | 'wysyla' | 'wyslane'>('pisze')
  const [blad, setBlad] = useState('')
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])

  const wyslij = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    if (!d.imie.trim() || !(d.telefon.trim() || d.email.trim())) { setBlad(BLEDY.kontakt); return }
    setBlad(''); setStan('wysyla')
    let kod = 'wysylka'
    try {
      const r = await fetch('/api/zapytanie', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...d, mebel: nazwaKategorii(p.kategoria), opis, link: await linkDoProjektu(p), obraz: obraz?.split(',')[1], csv: naB64(csv) }),
      })
      const o = await r.json().catch(() => ({})) as { ok?: boolean; blad?: string }
      if (r.ok && o.ok) { setStan('wyslane'); return }
      kod = r.status === 404 || r.status === 405 ? 'niegotowe' : o.blad ?? 'wysylka'
    } catch { /* brak sieci albo serwera */ }
    setBlad(BLEDY[kod] ?? 'Nie udało się wysłać. Spróbuj ponownie za chwilę albo skopiuj link do projektu i prześlij go samodzielnie.')
    setStan('pisze')
  }

  return (
    <dialog ref={ref} className="okno" onClose={zamknij} onClick={(e) => { if (e.target === ref.current) ref.current?.close() }}>
      {stan === 'wyslane' ? (
        <div className="okno-tresc">
          <h2>Wysłane</h2>
          <p>Stolarz dostał projekt razem z wymiarami i Twoim kontaktem. Odezwie się, żeby umówić pomiar.</p>
          <button className="przycisk glowny" onClick={() => ref.current?.close()}>Zamknij</button>
        </div>
      ) : (
        <form className="okno-tresc" onSubmit={wyslij} noValidate>
          <h2>Wyślij projekt do stolarza</h2>
          <label>Imię i nazwisko<input name="imie" autoComplete="name" maxLength={120} autoFocus /></label>
          <div className="okno-para">
            <label>Telefon<input name="telefon" type="tel" autoComplete="tel" maxLength={40} /></label>
            <label>E-mail<input name="email" type="email" autoComplete="email" maxLength={160} /></label>
          </div>
          <label>Uwagi<textarea name="uwagi" rows={4} maxLength={4000} defaultValue={p.uwagi} placeholder="Na przykład: rura gazowa w lewym rogu, termin do świąt." onBlur={(e) => { const v = e.target.value; if (v !== p.uwagi) zmien((q) => { q.uwagi = v }, true) }} /></label>
          <input className="ukryte" name="strona" tabIndex={-1} autoComplete="off" aria-hidden />
          {blad && <p className="uwaga" role="alert">{blad}</p>}
          <p className="dopisek">Wystarczy telefon albo e-mail. Dane trafią tylko do stolarza{FIRMA.telefon && `, tel. ${FIRMA.telefon}`} i posłużą do odpowiedzi na to zapytanie.</p>
          <div className="akcje">
            <button type="button" className="przycisk" onClick={() => ref.current?.close()}>Anuluj</button>
            <button className="przycisk glowny" disabled={stan === 'wysyla'}>{stan === 'wysyla' ? 'Wysyłam…' : 'Wyślij projekt'}</button>
          </div>
        </form>
      )}
    </dialog>
  )
}
