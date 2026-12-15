import type { StronaSkosu, WymiarySkosu } from './model/typy'
import { domyslnySkos, nazwaKonca, opisDopasowania, skosZDopasowaniem, ustawSkos } from './model/uklad'
import { cofnij, pobierz, powiedz, ustaw, zmien } from './store'

const ten = (g: StronaSkosu) => (s: StronaSkosu) => s.sciana === g.sciana && s.strona === g.strona

/** Ustawia skos i dopasowuje do niego meble. `zamiast` to strona, z której skos znika. */
export function zastosujSkos(gdzie: StronaSkosu, z: WymiarySkosu, pokaz: boolean, zamiast?: StronaSkosu): void {
  let zmiany: string[] | null = null
  zmien((q) => {
    if (zamiast) q.skosy = q.skosy.filter((s) => !ten(zamiast)(s))
    zmiany = skosZDopasowaniem(q, gdzie, z)
    return zmiany ? undefined : false
  }, false, pokaz ? { sciana: gdzie.sciana, widok: 'rysunek', narzedzie: 'szafka', zakladka: 'uklad', modul: null, element: null, komora: null } : {})
  const w = zmiany as string[] | null
  if (!w) powiedz('Przy takim skosie coś się nie mieści: szafka narożna, okno albo drzwi. Odsuń to i spróbuj ponownie.')
  else if (w.length || pokaz) powiedz(opisDopasowania(w) || (zamiast ? 'Skos przeniesiony, szafki docięte do nowej strony.' : 'Skos dodany. Strzałką na jego środku przesuniesz go w lewo i w prawo.'))
}
export const dodajSkos = (g: StronaSkosu) => zastosujSkos(g, domyslnySkos(pobierz().projekt!, g), true)

export function usunSkos(g: StronaSkosu) {
  const p = pobierz().projekt!
  const { sciana, strona } = g
  if (!p.skosy.some(ten(g))) return
  zmien((q) => { ustawSkos(q, { sciana, strona }, null) })
  powiedz(`Skos ${p.uklad === 'prosta' ? nazwaKonca(p, g) : `(${nazwaKonca(p, g)})`} usunięty.`, { nazwa: 'Cofnij', f: cofnij })
}

/** Przełącza widok na skos, który już jest. */
export const pokazSkos = (g: StronaSkosu) => ustaw({ sciana: g.sciana, widok: 'rysunek', narzedzie: 'szafka', zakladka: 'uklad', modul: null, element: null, komora: null })
