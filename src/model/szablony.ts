import type { KategoriaId, Modul, Projekt, Sekcja } from './typy'
import { dodajWyspe, dosunRogi, komora as k, nowyElement, nowyId, przelicz, sekcja as s } from './uklad'

const PLYTY: Record<KategoriaId, Projekt['plyty']> = {
  kuchnia: { korpus: 'K680_PD/18', front: 'K521_SU/18', blat: 'K544_RW/18' },
  szafa: { korpus: 'K527_HU/18', front: 'K547_RW/18', blat: 'K527_HU/18' },
  lazienka: { korpus: '0191_SU/18', front: 'K689_PW/18', blat: 'K349_RT/18' },
  salon: { korpus: 'K003_PW/18', front: '0164_PD/18', blat: 'K003_PW/18' },
  przedpokoj: { korpus: '5994_SU/18', front: '5994_SU/18', blat: 'K543_SN/18' },
}
const SCIANA: Record<KategoriaId, number> = { kuchnia: 3600, szafa: 3200, lazienka: 2400, salon: 3600, przedpokoj: 2600 }

export function nowyProjekt(kategoria: KategoriaId): Projekt {
  return {
    wersja: 1, kategoria, uklad: 'prosta', sciany: [SCIANA[kategoria], 2600, 2600, 1800], wysokosc: 2600, kolorSciany: '#eceeec',
    plyty: { ...PLYTY[kategoria] }, uslojenie: 'pion', uchwyt: kategoria === 'lazienka' ? 'brak' : kategoria === 'przedpokoj' ? 'galka' : 'krawedz',
    okucia: kategoria === 'szafa' || kategoria === 'przedpokoj' ? 'mosiadz' : 'czarny', moduly: [], elementy: [], skosy: [], uwagi: '',
  }
}

type Opis = Partial<Modul> & { x: number; w: number; h: number; d: number; sekcje: Sekcja[] }
const dodaj = (p: Projekt, o: Opis) => {
  const m: Modul = { id: nowyId(), sciana: 0, y: 0, cokol: 0, blat: false, led: false, przesuwne: 0, przesuwneLustro: false, plyty: {}, ...o }
  przelicz(p, m)
  p.moduly.push(m)
}

/* kuchenne klocki */
const dolna = (p: Projekt, sciana: number, x: number, w: number, sekcje: Sekcja[]) => dodaj(p, { sciana, x, w, h: 820, d: 560, cokol: 100, blat: true, sekcje })
const gorna = (p: Projekt, sciana: number, x: number, w: number, sekcje: Sekcja[], led = true) => dodaj(p, { sciana, x, y: 1440, w, h: 720, d: 320, led, sekcje })
const slupek = (p: Projekt, x: number, sekcje: Sekcja[]) => dodaj(p, { x, w: 600, h: 2160, d: 580, cokol: 100, sekcje })

/** Szafka narożna o równych ramionach. */
const rog = (p: Projekt, strona: 'lewy' | 'prawy', ramie: number, o: Partial<Modul> & { h: number; d: number }, komory: Sekcja['komory'], front: 'lamany' | 'ukosny' = 'lamany') => {
  dodaj(p, { x: 0, w: ramie, ...o, rog: { strona, w2: ramie, front }, sekcje: [s(ramie, komory, { front: o.led && o.d > 400 ? 'brak' : 'prawe' })] })
  dosunRogi(p)
}
const rogDolny = (p: Projekt, strona: 'lewy' | 'prawy') => rog(p, strona, 900, { h: 820, d: 560, cokol: 100, blat: true }, [k('karuzela', 600, 2)])
const rogGorny = (p: Projekt, strona: 'lewy' | 'prawy') => rog(p, strona, 600, { y: 1440, h: 720, d: 320 }, [k('polki', 600, 2)], 'ukosny')

export interface Szablon { nazwa: string; opis: string; f: (p: Projekt) => void }

const kuchniaProsta = (p: Projekt) => {
  slupek(p, 0, [s(564, [k('lodowka', 1700), k('polki', 300, 0)], { front: 'lewe' })])
  slupek(p, 600, [s(564, [k('szuflady', 500, 2), k('piekarnik', 595), k('mikrofala', 380), k('polki', 400, 1)], { front: 'prawe' })])
  dolna(p, 0, 1200, 300, [s(264, [k('cargo', 600, 2)])])
  dolna(p, 0, 1500, 900, [s(864, [k('szuflady', 600, 3, { niska: true, wklad: true })], { naWierzchu: 'plyta' })])
  dolna(p, 0, 2400, 600, [s(564, [k('zmywarka', 600)])])
  dolna(p, 0, 3000, 600, [s(564, [k('sortownik', 600, 2)], { naWierzchu: 'zlew' })])
  gorna(p, 0, 1200, 300, [s(264, [k('polki', 600, 2)], { front: 'lewe' })])
  gorna(p, 0, 1500, 900, [s(864, [k('okap', 160), k('polki', 500, 1)], { front: 'para' })])
  gorna(p, 0, 2400, 300, [s(264, [k('polki', 600, 2)], { front: 'brak' })])
  gorna(p, 0, 2700, 900, [s(864, [k('ociekarka', 600)], { front: 'para' })])
}

export const SZABLONY: Record<KategoriaId, Szablon[]> = {
  kuchnia: [
    { nazwa: 'Przy jednej ścianie', opis: '3,6 m, słupek z lodówką i piekarnikiem', f: kuchniaProsta },
    { nazwa: 'Z wyspą', opis: 'Zabudowa 3,6 m i wyspa z miejscem na hokery', f: (p) => { kuchniaProsta(p); dodajWyspe(p) } },
    {
      nazwa: 'W literę L', opis: 'Szafki narożne, karuzela i cargo', f: (p) => {
        p.uklad = 'L'; p.sciany = [3300, 2600, 2600]
        rogDolny(p, 'lewy')
        dolna(p, 0, 900, 900, [s(864, [k('szuflady', 600, 3, { niska: true, wklad: true })], { naWierzchu: 'plyta' })])
        dolna(p, 0, 1800, 300, [s(264, [k('cargo', 600, 2)])])
        slupek(p, 2100, [s(564, [k('szuflady', 500, 2), k('piekarnik', 595), k('mikrofala', 380), k('polki', 400, 1)], { front: 'lewe' })])
        slupek(p, 2700, [s(564, [k('lodowka', 1700), k('polki', 300, 0)], { front: 'prawe' })])
        dolna(p, 1, 0, 500, [s(464, [k('polki', 600, 2)], { front: 'lewe' })])
        dolna(p, 1, 500, 600, [s(564, [k('sortownik', 600, 2)], { naWierzchu: 'zlew' })])
        dolna(p, 1, 1100, 600, [s(564, [k('zmywarka', 600)])])
        rogGorny(p, 'lewy')
        gorna(p, 0, 600, 300, [s(264, [k('polki', 600, 2)], { front: 'lewe' })])
        gorna(p, 0, 900, 900, [s(864, [k('okap', 160), k('polki', 500, 1)], { front: 'para' })])
        gorna(p, 1, 500, 800, [s(764, [k('ociekarka', 600)], { front: 'para' })])
        gorna(p, 1, 1300, 700, [s(664, [k('polki', 600, 2)], { front: 'para' })])
      },
    },
    {
      nazwa: 'W literę U', opis: 'Zlew pod oknem, dwa narożniki', f: (p) => {
        p.uklad = 'U'; p.sciany = [3000, 2400, 2400]
        rogDolny(p, 'lewy'); rogDolny(p, 'prawy')
        dolna(p, 0, 900, 600, [s(564, [k('zmywarka', 600)])])
        dolna(p, 0, 1500, 600, [s(564, [k('sortownik', 600, 2)], { naWierzchu: 'zlew' })])
        const okno = nowyElement({ ...p, moduly: [] }, 0, 'okno')
        if (!('tekst' in okno)) p.elementy.push({ ...okno, x: 900 })
        dolna(p, 1, 0, 600, [s(564, [k('szuflady', 600, 3, { niska: true })])])
        dolna(p, 1, 600, 900, [s(864, [k('szuflady', 600, 3, { niska: true, wklad: true })], { naWierzchu: 'plyta' })])
        rogGorny(p, 'lewy'); rogGorny(p, 'prawy')
        gorna(p, 1, 0, 600, [s(564, [k('polki', 600, 2)], { front: 'brak' })])
        gorna(p, 1, 600, 900, [s(864, [k('okap', 160), k('polki', 500, 1)], { front: 'para' })])
        gorna(p, 1, 1500, 300, [s(264, [k('polki', 600, 2)], { front: 'prawe' })])
        gorna(p, 2, 600, 300, [s(264, [k('polki', 600, 2)], { front: 'lewe' })])
        dodaj(p, { sciana: 2, x: 900, w: 600, h: 2160, d: 580, cokol: 100, sekcje: [s(564, [k('szuflady', 500, 2), k('piekarnik', 595), k('mikrofala', 380), k('polki', 400, 1)], { front: 'lewe' })] })
        dodaj(p, { sciana: 2, x: 1500, w: 600, h: 2160, d: 580, cokol: 100, sekcje: [s(564, [k('lodowka', 1700), k('polki', 300, 0)], { front: 'prawe' })] })
      },
    },
    {
      nazwa: 'Mała, 2,4 m', opis: 'Zlew, płyta i zmywarka 45 cm', f: (p) => {
        p.sciany = [2400, 2600, 2600]
        dolna(p, 0, 0, 300, [s(264, [k('cargo', 600, 2)])])
        dolna(p, 0, 300, 600, [s(564, [k('piekarnik', 595)], { naWierzchu: 'plyta' })])
        dolna(p, 0, 900, 450, [s(414, [k('szuflady', 600, 3, { niska: true, wklad: true })])])
        dolna(p, 0, 1350, 600, [s(564, [k('sortownik', 600, 2)], { naWierzchu: 'zlew' })])
        dolna(p, 0, 1950, 450, [s(414, [k('zmywarka', 600)])])
        gorna(p, 0, 0, 300, [s(264, [k('polki', 600, 2)])])
        gorna(p, 0, 300, 600, [s(564, [k('okap', 160), k('polki', 500, 1)], { front: 'prawe' })])
        gorna(p, 0, 900, 450, [s(414, [k('polki', 600, 2)])])
        gorna(p, 0, 1350, 600, [s(564, [k('ociekarka', 600)], { front: 'prawe' })])
        gorna(p, 0, 1950, 450, [s(414, [k('polki', 600, 2)], { front: 'prawe' })])
      },
    },
  ],
  szafa: [
    {
      nazwa: 'Drzwi uchylne', opis: '2,4 m, drążki, szuflady i półki', f: (p) => {
        dodaj(p, { x: 400, w: 2400, h: 2400, d: 600, cokol: 80, sekcje: [
          s(770, [k('kosze', 420, 2), k('drazek', 1400), k('polki', 350, 0)], { front: 'para' }),
          s(770, [k('szuflady', 660, 3, { wewn: true, wklad: true }), k('polki', 1500, 4)], { front: 'para' }),
          s(770, [k('buty', 400, 2), k('pantograf', 1500), k('polki', 300, 0)], { front: 'para' }),
        ] })
      },
    },
    {
      nazwa: 'Drzwi przesuwne', opis: '2,7 m, środkowe skrzydło z lustrem', f: (p) => {
        dodaj(p, { x: 250, w: 2700, h: 2450, d: 650, cokol: 60, przesuwne: 3, przesuwneLustro: true, sekcje: [
          s(870, [k('spodnie', 700), k('drazek', 1100), k('polki', 350, 0)]),
          s(870, [k('szuflady', 700, 3, { wewn: true }), k('polki', 1500, 4)]),
          s(870, [k('buty', 420, 2), k('drazek', 1450), k('polki', 350, 0)]),
        ] })
      },
    },
    {
      nazwa: 'Pod skosem', opis: 'Poddasze, drzwi docięte do skosu', f: (p) => {
        p.sciany = [3600, 2600, 2600, 1800]
        p.skosy = [{ sciana: 0, strona: 'prawy', h: 1000, w: 1800, od: 0 }]
        dodaj(p, { x: 0, w: 1800, h: 2400, d: 600, cokol: 80, sekcje: [
          s(870, [k('szuflady', 600, 3, { wewn: true }), k('drazek', 1250), k('polki', 350, 0)], { front: 'para' }),
          s(870, [k('buty', 400, 2), k('polki', 1800, 4)], { front: 'para' }),
        ] })
        dodaj(p, { x: 1800, w: 1500, h: 2400, d: 600, cokol: 80, sekcje: [
          s(474, [k('drazek', 1300), k('polki', 500, 1)], { front: 'lewe' }),
          s(474, [k('polki', 600, 1), k('polki', 900, 2)], { front: 'lewe' }),
          s(474, [k('polki', 1200, 2)], { front: 'lewe' }),
        ] })
      },
    },
    {
      nazwa: 'Garderoba otwarta', opis: 'W literę L, bez frontów, z oświetleniem', f: (p) => {
        p.uklad = 'L'; p.sciany = [3400, 2400, 2400]
        rog(p, 'lewy', 1000, { h: 2300, d: 500, cokol: 60, led: true }, [k('drazek', 1800), k('polki', 350, 0)], 'ukosny')
        dodaj(p, { x: 1000, w: 1200, h: 2300, d: 500, cokol: 60, led: true, sekcje: [s(560, [k('polki', 2000, 5)], { front: 'brak' }), s(590, [k('szuflady', 700, 3), k('drazek', 1400)], { front: 'brak' })] })
        dodaj(p, { x: 2200, w: 1200, h: 2300, d: 500, cokol: 60, led: true, sekcje: [s(690, [k('drazek', 1050), k('drazek', 1050)], { front: 'brak' }), s(690, [k('buty', 900, 5), k('polki', 1200, 2)], { front: 'brak' })] })
        dodaj(p, { sciana: 1, x: 0, w: 1400, h: 2300, d: 500, cokol: 60, led: true, sekcje: [s(720, [k('spodnie', 700), k('drazek', 1300)], { front: 'brak' }), s(720, [k('kosze', 800, 3), k('polki', 1300, 3)], { front: 'brak' })] })
      },
    },
  ],
  lazienka: [
    {
      nazwa: 'Umywalka i szafka z lustrem', opis: 'Szafka wisząca 100 cm', f: (p) => {
        dodaj(p, { x: 300, y: 300, w: 1000, h: 500, d: 460, blat: true, sekcje: [s(964, [k('szuflady', 440, 2)], { naWierzchu: 'umywalka' })] })
        dodaj(p, { x: 300, y: 1250, w: 1000, h: 700, d: 160, led: false, sekcje: [s(470, [k('polki', 600, 2)], { front: 'lewe', wyk: 'lustro' }), s(470, [k('polki', 600, 2)], { front: 'prawe', wyk: 'lustro' })] })
        dodaj(p, { x: 1450, y: 300, w: 400, h: 1650, d: 320, sekcje: [s(364, [k('pranie', 560), k('polki', 1000, 3)], { front: 'prawe' })] })
      },
    },
    {
      nazwa: 'Zabudowa pralki', opis: 'Pralka pod blatem, słupek z koszem', f: (p) => {
        dodaj(p, { x: 0, w: 680, h: 900, d: 600, cokol: 60, blat: true, sekcje: [s(644, [k('pralka', 800)])] })
        dodaj(p, { x: 680, w: 900, h: 900, d: 600, cokol: 60, blat: true, sekcje: [s(864, [k('szuflady', 800, 3)], { naWierzchu: 'umywalka' })] })
        dodaj(p, { x: 1580, w: 500, h: 2100, d: 600, cokol: 60, sekcje: [s(464, [k('pranie', 650), k('polki', 1300, 3)], { front: 'prawe' })] })
        dodaj(p, { x: 0, y: 1400, w: 680, h: 700, d: 300, sekcje: [s(644, [k('polki', 600, 1)], { front: 'para' })] })
      },
    },
  ],
  salon: [
    {
      nazwa: 'Szafka RTV z regałem', opis: '3 m, niska szafka i półki na książki', f: (p) => {
        dodaj(p, { x: 300, w: 2000, h: 460, d: 420, cokol: 60, sekcje: [s(640, [k('szuflady', 360, 1)]), s(640, [k('polki', 360, 1, { otwarta: true })], { naWierzchu: 'tv' }), s(640, [k('szuflady', 360, 1)])] })
        dodaj(p, { x: 2300, w: 1000, h: 2100, d: 360, cokol: 60, led: true, sekcje: [s(473, [k('polki', 620, 1), k('polki', 1300, 3, { otwarta: true })], { front: 'lewe' }), s(473, [k('polki', 620, 1), k('polki', 1300, 2, { otwarta: true })], { front: 'prawe' })] })
      },
    },
    {
      nazwa: 'Komoda z witryną', opis: 'Szkło, szuflady i półka na wino', f: (p) => {
        dodaj(p, { x: 500, w: 1600, h: 850, d: 420, cokol: 60, sekcje: [s(500, [k('polki', 700, 1)], { front: 'lewe' }), s(500, [k('szuflady', 700, 3)]), s(500, [k('polki', 700, 1)], { front: 'prawe' })] })
        dodaj(p, { x: 2100, w: 900, h: 2000, d: 380, cokol: 60, led: true, sekcje: [s(864, [k('szuflady', 400, 1), k('wino', 420), k('polki', 1000, 2)], { front: 'para', wyk: 'szklo' })] })
      },
    },
  ],
  przedpokoj: [
    {
      nazwa: 'Z siedziskiem', opis: 'Wieszaki, buty pod siedziskiem, szafa', f: (p) => {
        dodaj(p, { x: 200, w: 900, h: 440, d: 400, cokol: 60, sekcje: [s(864, [k('buty', 340, 2)], { front: 'brak', naWierzchu: 'siedzisko' })] })
        dodaj(p, { x: 200, y: 500, w: 900, h: 1660, d: 300, sekcje: [s(864, [k('wieszaki', 1250), k('polki', 340, 0)], { front: 'para' })] })
        dodaj(p, { x: 1100, w: 1000, h: 2160, d: 400, cokol: 60, sekcje: [s(470, [k('szuflady', 420, 2), k('drazek', 1500)], { front: 'lewe' }), s(470, [k('buty', 800, 4), k('polki', 1100, 2)], { front: 'prawe', wyk: 'plyta' })] })
      },
    },
    {
      nazwa: 'Szafa z lustrem', opis: 'Drzwi przesuwne, 1,8 m', f: (p) => {
        dodaj(p, { x: 400, w: 1800, h: 2400, d: 600, cokol: 60, przesuwne: 2, przesuwneLustro: true, sekcje: [s(870, [k('buty', 550, 3), k('drazek', 1300), k('polki', 320, 0)]), s(870, [k('kosze', 650, 3), k('polki', 1500, 4)])] })
      },
    },
  ],
}

/** Wstawia gotowy układ do pustego projektu. */
export function zastosujSzablon(p: Projekt, i: number) {
  SZABLONY[p.kategoria][i].f(p)
  p.sciany[3] ??= 1800
}

export function zSzablonu(kat: KategoriaId, i = 0): Projekt {
  const p = nowyProjekt(kat)
  zastosujSzablon(p, i)
  return p
}
