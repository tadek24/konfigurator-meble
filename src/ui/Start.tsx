import { useEffect, useState } from 'react'
import { FIRMA } from '../firma'
import { KATEGORIE } from '../model/katalog'
import { zSzablonu } from '../model/szablony'
import type { KategoriaId } from '../model/typy'
import { miniatura } from '../scena/miniatury'
import { wczytaj, zacznij, zapisany } from '../store'

// który gotowy układ stoi na wystawie i ile ma metrów szerokości
const WYSTAWA: Record<KategoriaId, [number, number, number]> = {
  kuchnia: [4, 2.4, 2.16], szafa: [0, 2.4, 2.4], lazienka: [0, 1.55, 1.95], salon: [1, 2.5, 2.0], przedpokoj: [0, 1.9, 2.16],
}

export function Start() {
  const [obrazy, setObrazy] = useState<Partial<Record<KategoriaId, string>>>({})
  const [poprzedni] = useState(zapisany)
  useEffect(() => {
    let zyje = true
    ;(async () => {
      for (const k of KATEGORIE) {
        await new Promise((r) => setTimeout(r, 20))
        if (!zyje) return
        const { url } = miniatura(zSzablonu(k.id, WYSTAWA[k.id][0]), 130, Math.min(2, devicePixelRatio) * 1.2)
        setObrazy((o) => ({ ...o, [k.id]: url }))
      }
    })()
    return () => { zyje = false }
  }, [])

  return (
    <main className="start">
      <header className="start-glowa">
        <p className="start-nazwa">{FIRMA.nazwa}</p>
        {poprzedni && <button className="przycisk" onClick={() => wczytaj(poprzedni)}>Wróć do ostatniego projektu</button>}
      </header>
      <div className="start-tekst">
        <h1>Co robimy?</h1>
        <p>Wybierz mebel i narysuj go na swojej ścianie. Potem dobierzesz płyty, wnętrze i dodatki.</p>
      </div>
      <div className="wystawa">
        <div className="wystawa-rzad">
          {KATEGORIE.map((k) => (
            <button key={k.id} className="eksponat" style={{ flexGrow: WYSTAWA[k.id][1], ['--m' as string]: WYSTAWA[k.id][1] }} onClick={() => zacznij(k.id)}>
              <span className="eksponat-mebel" style={{ aspectRatio: `${WYSTAWA[k.id][1]} / ${WYSTAWA[k.id][2]}` }}>
                {obrazy[k.id] && <img src={obrazy[k.id]} alt="" />}
              </span>
              <span className="eksponat-nazwa">{k.nazwa}</span>
            </button>
          ))}
        </div>
      </div>
    </main>
  )
}
