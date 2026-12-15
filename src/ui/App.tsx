import { useEffect } from 'react'
import { useStan, ustaw } from '../store'
import { Start } from './Start'
import { Edytor } from './Edytor'
import { Podsumowanie } from './Podsumowanie'

export function App() {
  const s = useStan()
  return (
    <>
      {s.ekran === 'start' || !s.projekt ? <Start /> : <Edytor ukryty={s.ekran === 'podsumowanie'} />}
      {s.ekran === 'podsumowanie' && s.projekt && <Podsumowanie />}
      <Komunikat />
    </>
  )
}

function Komunikat() {
  const { komunikat: k } = useStan()
  useEffect(() => {
    if (!k) return
    const t = setTimeout(() => ustaw({ komunikat: null }), k.akcja ? 9000 : 5500)
    return () => clearTimeout(t)
  }, [k])
  return (
    <div className="komunikat-miejsce" role="status" aria-live="polite">
      {k && (
        <div className="komunikat" key={k.nr}>
          <span>{k.tekst}</span>
          {k.akcja && <button onClick={() => { const f = k.akcja!.f; ustaw({ komunikat: null }); f() }}>{k.akcja.nazwa}</button>}
        </div>
      )}
    </div>
  )
}
