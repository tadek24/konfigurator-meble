import type { Modul, Projekt, TypNaWierzchu, TypWnetrza } from './typy'
import { dodajNarozna, drzwiZeSkosem, profil, tnijPion, zakresGory, WYSPA, kolidujeModul, obszar, przejscie, ostrzezenia, polozenia, przelicz, rogiProjektu, scianyProjektu } from './uklad'
import { ponumerowane } from './czesci'

export interface Uwaga {
  tekst: string
  modul?: string
  sciana?: number
  /** zwraca false, gdy poprawka się nie powiodła */
  popraw?: { nazwa: string; f: (p: Projekt) => boolean }
}

const ODSTEP_ZLEW_PLYTA = 400
const MAX_POLKA = 900
/** w centymetrach */
const MIN_PRZEJSCIE = 90
/** większa przerwa wygląda na zamierzoną */
const MAX_SZCZELINA = 120

/** Szuka rzeczy, które stolarz i tak by poprawił: puste rogi, szczeliny, uginające się półki, niewygodny układ kuchni. */
export function kontrola(p: Projekt): Uwaga[] {
  const u: Uwaga[] = []
  const nr = new Map(ponumerowane(p).map(({ m, nr }) => [m.id, nr]))

  // puste rogi między szafkami na dwóch ścianach
  for (const strona of rogiProjektu(p)) {
    const boczna = strona === 'lewy' ? 1 : 2
    for (const w of ['dolna', 'gorna'] as const) {
      const pas = (m: Modul) => (w === 'gorna' ? m.y >= 900 : m.y < 1 && m.h < 1150)
      if (p.moduly.some((m) => m.rog?.strona === strona && (pas(m) || m.h >= 1150))) continue
      const odl = (m: Modul) => ((m.sciana === 0) === (strona === 'lewy') ? m.x : p.sciany[m.sciana] - m.x - m.w)
      const blisko = (s: number) => p.moduly.some((m) => !m.rog && m.sciana === s && pas(m) && odl(m) < 1000)
      if (blisko(0) && blisko(boczna)) u.push({
        tekst: `${strona === 'lewy' ? 'Lewy' : 'Prawy'} róg ${w === 'gorna' ? 'u góry' : 'na dole'} jest niewykorzystany.`, sciana: 0,
        popraw: { nazwa: 'Wstaw narożną', f: (q) => 'id' in dodajNarozna(q, strona, p.kategoria === 'szafa' ? 'wysoka' : w) },
      })
    }
  }

  // szczeliny między szafkami oraz przy ścianie
  for (const s of scianyProjektu(p)) {
    const ms = p.moduly.flatMap((m) => { const o = obszar(p, m, s); return o ? [{ m, x: o.x, k: o.x + o.w }] : [] })
    for (const a of ms) {
      const pion = (b: { m: Modul }) => a.m.y < b.m.y + b.m.h - 1 && b.m.y < a.m.y + a.m.h - 1
      const dalej = ms.filter((b) => b.m !== a.m && pion(b) && b.x >= a.k - 1).sort((b, c) => b.x - c.x)[0]
      const luz = dalej ? dalej.x - a.k : s === WYSPA ? 0 : s === 1 && p.uklad !== 'prosta' || (s === 0 && p.uklad === 'U') ? 0 : p.sciany[s] - a.k
      if (luz < 5 || luz > MAX_SZCZELINA) continue
      // poszerza się zwykła szafka, narożna zostaje
      const cel = !a.m.rog ? a.m : dalej && !dalej.m.rog ? dalej.m : null
      u.push({
        tekst: dalej ? `Między szafkami ${nr.get(a.m.id)} i ${nr.get(dalej.m.id)} jest szczelina ${Math.round(luz)} mm.` : `Między szafką ${nr.get(a.m.id)} a końcem ściany zostaje ${Math.round(luz)} mm.`,
        modul: a.m.id, sciana: s,
        popraw: cel ? {
          nazwa: `Poszerz szafkę ${nr.get(cel.id)}`, f: (q) => {
            const m = q.moduly.find((b) => b.id === cel.id)!
            const przed = ostrzezenia(q, m).length
            if (cel !== a.m) m.x -= luz
            m.w += luz
            przelicz(q, m)
            return !kolidujeModul(q, m) && ostrzezenia(q, m).length <= przed
          },
        } : undefined,
      })
    }
  }

  if (p.wyspa) {
    const v = Math.round(przejscie(p) / 10)
    if (v < 0) u.push({ tekst: 'Wyspa nachodzi na szafki albo ścianę. Przesuń ją na rzucie w zakładce Układ.' })
    else if (v < MIN_PRZEJSCIE) u.push({ tekst: `Przejście obok wyspy ma ${v} cm. Wygodnie jest od ${MIN_PRZEJSCIE} cm, a przy otwartej zmywarce lub piekarniku od 110 cm.` })
  }

  for (const m of p.moduly) {
    for (const o of ostrzezenia(p, m)) u.push({ tekst: `Szafka ${nr.get(m.id)}: ${o.tekst}`, modul: m.id, sciana: m.sciana })
    for (const { sekcja, x0, x1, d } of drzwiZeSkosem(p, m)) {
      const lamane = d.typ === 'lamaneLewe' || d.typ === 'lamanePrawe'
      if (!d.zablokowane && !lamane) continue
      // ścianka staje pod szczytem dachu, a gdy skos jest jeden, na środku
      const pr = profil(p, m)!, maks = zakresGory(pr, x0, x1)[1], szczyt = pr.filter(([x, y]) => x > x0 + 100 && x < x1 - 100 && y > maks - 2).map((q) => q[0])
      const x = d.zablokowane && szczyt.length ? szczyt[Math.floor(szczyt.length / 2)] : (x0 + x1) / 2
      u.push({
        tekst: d.zablokowane ? `Szafka ${nr.get(m.id)}: tych drzwi nie da się otworzyć, bo najwyższy punkt wypada w ich środku i zahaczą o skos. Dodaj ściankę, żeby miały na czym wisieć.`
          : `Szafka ${nr.get(m.id)}: drzwi pod skosem składają się na pół, bo tylko z wyższej strony mają na czym wisieć. Ze ścianką w środku będą to dwa osobne, mocniejsze skrzydła.`,
        modul: m.id, sciana: m.sciana,
        popraw: { nazwa: 'Dodaj ściankę', f: (q) => { const n = q.moduly.find((b) => b.id === m.id)!, s = n.sekcje.find((b) => b.id === sekcja.id)!; return tnijPion(q, n, s, x) && !kolidujeModul(q, n) } },
      })
    }
    if (!m.rog && m.sekcje.some((s) => s.w > MAX_POLKA && s.komory.some((k) => k.typ === 'polki' && k.n > 0))) u.push({
      tekst: `Szafka ${nr.get(m.id)}: półka szersza niż ${MAX_POLKA / 10} cm może się ugiąć pod ciężarem. Dodaj ściankę.`, modul: m.id, sciana: m.sciana,
    })
  }

  if (p.kategoria === 'kuchnia') kuchnia(p, u, nr)
  return u
}

function kuchnia(p: Projekt, u: Uwaga[], nr: Map<string, number>) {
  interface Punkt { m: Modul; x0: number; x1: number }
  const szukaj = (f: (q: ReturnType<typeof polozenia>[number]) => boolean): Punkt[] =>
    p.moduly.filter((m) => !m.rog).flatMap((m) => polozenia(p, m).filter(f).map((q) => ({ m, x0: m.x + q.x0, x1: m.x + q.x1 })))
  const gora = (t: TypNaWierzchu) => szukaj((q) => q.ki === 0 && q.sekcja.naWierzchu === t)
  const wn = (t: TypWnetrza) => szukaj((q) => q.komora.typ === t)
  const odstep = (a: Punkt, b: Punkt) => (a.m.sciana !== b.m.sciana ? Infinity : Math.max(0, b.x0 - a.x1, a.x0 - b.x1))
  const zlewy = gora('zlew'), plyty = gora('plyta'), okapy = wn('okap')

  for (const pl of plyty) {
    const gdzie = { modul: pl.m.id, sciana: pl.m.sciana }
    if (zlewy.some((z) => odstep(pl, z) < ODSTEP_ZLEW_PLYTA)) u.push({ tekst: `Między płytą a zlewem warto zostawić co najmniej ${ODSTEP_ZLEW_PLYTA / 10} cm blatu roboczego.`, ...gdzie })
    if (p.moduly.some((m) => m.sciana === pl.m.sciana && !m.rog && m.y < 1 && m.h > 1150 && Math.max(0, m.x - pl.x1, pl.x0 - m.x - m.w) < 150)) u.push({ tekst: 'Płyta stoi tuż przy wysokiej zabudowie. Odsuń ją, żeby zmieściły się uchwyty garnków i żeby para nie niszczyła boku.', ...gdzie })
    if (p.elementy.some((e) => e.typ === 'okno' && e.sciana === pl.m.sciana && e.x < pl.x1 && pl.x0 < e.x + e.w)) u.push({ tekst: 'Płyta jest pod oknem. Trudno będzie tam zamontować okap i otwierać okno.', ...gdzie })
    else if (pl.m.sciana !== WYSPA && !okapy.some((o) => o.m.sciana === pl.m.sciana && o.x0 < pl.x1 && pl.x0 < o.x1)) u.push({ tekst: 'Nad płytą nie ma okapu. Dodasz go do szafki wiszącej w zakładce Dodatki.', ...gdzie })
  }
  if (zlewy.length) for (const z of wn('zmywarka')) if (!zlewy.some((q) => odstep(q, z) < 1500)) u.push({ tekst: `Zmywarka w szafce ${nr.get(z.m.id)} stoi daleko od zlewu. Bliżej łatwiej podłączyć wodę i odpływ.`, modul: z.m.id, sciana: z.m.sciana })
}
