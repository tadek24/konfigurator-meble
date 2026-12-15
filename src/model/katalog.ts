import type { KategoriaId, KolorOkuc, TypElementu, TypNaWierzchu, TypUchwytu, TypWnetrza } from './typy'

export const KATEGORIE: { id: KategoriaId; nazwa: string; biernik: string }[] = [
  { id: 'kuchnia', nazwa: 'Kuchnia', biernik: 'kuchnię' },
  { id: 'szafa', nazwa: 'Szafa i garderoba', biernik: 'szafę' },
  { id: 'lazienka', nazwa: 'Łazienka', biernik: 'łazienkę' },
  { id: 'salon', nazwa: 'Salon', biernik: 'salon' },
  { id: 'przedpokoj', nazwa: 'Przedpokój', biernik: 'przedpokój' },
]
export const nazwaKategorii = (id: KategoriaId) => KATEGORIE.find((k) => k.id === id)!.nazwa

export interface Wyposazenie {
  id: TypWnetrza
  nazwa: string
  opis: string
  kat: KategoriaId[]
  /** szerokość w świetle komory: min, max */
  w: [number, number]
  /** wysokość w świetle: min, max */
  h: [number, number]
  /** minimalna głębokość korpusu */
  d: number
  /** stała wysokość komory */
  stala?: number
  /** ma własny front zamiast drzwi sekcji */
  wlasnyFront?: boolean
  /** zawsze bez frontu */
  bezFrontu?: boolean
  /** stoi na podłodze, potrzebuje dolnej komory */
  dolna?: boolean
  /** pasuje do szafki narożnej */
  narozna?: boolean
  /** ile sztuk: min, max */
  n?: [number, number]
  jednostka?: [string, string, string]
  akcesorium: boolean
}

const WSZYSTKIE: KategoriaId[] = ['kuchnia', 'szafa', 'lazienka', 'salon', 'przedpokoj']
const X = 99999

export const WYPOSAZENIE: Wyposazenie[] = [
  { id: 'polki', nazwa: 'Półki', opis: 'Przestawne, na podpórkach', kat: WSZYSTKIE, w: [80, X], h: [60, X], d: 0, n: [1, 10], jednostka: ['półka', 'półki', 'półek'], akcesorium: false, narozna: true },
  { id: 'szuflady', nazwa: 'Szuflady', opis: 'Pełny wysuw, cichy domyk', kat: WSZYSTKIE, w: [180, 1200], h: [90, 1400], d: 280, wlasnyFront: true, n: [1, 8], jednostka: ['szuflada', 'szuflady', 'szuflad'], akcesorium: false },
  { id: 'puste', nazwa: 'Puste', opis: 'Bez wyposażenia', kat: WSZYSTKIE, w: [0, X], h: [0, X], d: 0, akcesorium: false, narozna: true },

  { id: 'cargo', nazwa: 'Kosz cargo', opis: 'Wąskie w szafce dolnej, jako spiżarnia w słupku', kat: ['kuchnia', 'lazienka'], w: [110, 570], h: [450, 2300], d: 450, wlasnyFront: true, n: [2, 6], jednostka: ['kosz', 'kosze', 'koszy'], akcesorium: true },
  { id: 'sortownik', nazwa: 'Kosze na odpady', opis: 'Segregacja, wysuwane z frontem', kat: ['kuchnia'], w: [260, 870], h: [350, 800], d: 420, wlasnyFront: true, n: [2, 4], jednostka: ['pojemnik', 'pojemniki', 'pojemników'], akcesorium: true },
  { id: 'karuzela', nazwa: 'Półki obrotowe', opis: 'Karuzela do szafki narożnej', kat: ['kuchnia'], w: [500, 1300], h: [400, 1000], d: 280, n: [2, 3], jednostka: ['półka', 'półki', 'półek'], akcesorium: true, narozna: true },
  { id: 'nerka', nazwa: 'Półki wychylne', opis: '„Nerki” do prostej szafki dosuniętej do rogu', kat: ['kuchnia'], w: [400, 1250], h: [450, 900], d: 480, n: [2, 2], akcesorium: true },
  { id: 'ociekarka', nazwa: 'Ociekarka', opis: 'Do szafki wiszącej nad zlewem', kat: ['kuchnia'], w: [360, 870], h: [300, 900], d: 260, akcesorium: true },
  { id: 'wino', nazwa: 'Półka na wino', opis: 'Kratownica na butelki', kat: ['kuchnia', 'salon'], w: [110, 900], h: [200, 1400], d: 260, bezFrontu: true, akcesorium: true },
  { id: 'piekarnik', nazwa: 'Wnęka na piekarnik', opis: 'Do zabudowy, 60 cm', kat: ['kuchnia'], w: [555, 620], h: [590, 620], d: 540, stala: 595, bezFrontu: true, akcesorium: true },
  { id: 'mikrofala', nazwa: 'Wnęka na mikrofalę', opis: 'Do zabudowy, 60 cm', kat: ['kuchnia'], w: [555, 620], h: [370, 400], d: 320, stala: 380, bezFrontu: true, akcesorium: true },
  { id: 'zmywarka', nazwa: 'Zmywarka', opis: 'Pod zabudowę, szafka 45 lub 60 cm', kat: ['kuchnia'], w: [440, 620], h: [660, 900], d: 520, wlasnyFront: true, dolna: true, akcesorium: true },
  { id: 'lodowka', nazwa: 'Lodówka', opis: 'Do zabudowy w słupku', kat: ['kuchnia'], w: [550, 620], h: [1200, 2100], d: 540, akcesorium: true },
  { id: 'okap', nazwa: 'Okap podszafkowy', opis: 'Chowany w szafce wiszącej', kat: ['kuchnia'], w: [490, 900], h: [120, 260], d: 280, stala: 160, akcesorium: true },

  { id: 'drazek', nazwa: 'Drążek', opis: 'Na ubrania na wieszakach', kat: ['szafa', 'przedpokoj'], w: [250, 1500], h: [700, X], d: 350, akcesorium: true, narozna: true },
  { id: 'pantograf', nazwa: 'Pantograf', opis: 'Drążek opuszczany z góry na dół', kat: ['szafa'], w: [450, 1200], h: [850, X], d: 480, akcesorium: true },
  { id: 'spodnie', nazwa: 'Wieszak na spodnie', opis: 'Wysuwany, z prętami', kat: ['szafa'], w: [400, 1000], h: [600, 1300], d: 450, akcesorium: true },
  { id: 'kosze', nazwa: 'Kosze druciane', opis: 'Na prowadnicach, za drzwiami', kat: ['szafa', 'przedpokoj'], w: [350, 1000], h: [180, 1400], d: 400, n: [1, 6], jednostka: ['kosz', 'kosze', 'koszy'], akcesorium: true },
  { id: 'buty', nazwa: 'Półki na buty', opis: 'Pochylone, z ogranicznikiem', kat: ['szafa', 'przedpokoj'], w: [300, 1200], h: [160, 1600], d: 260, n: [1, 8], jednostka: ['półka', 'półki', 'półek'], akcesorium: true },
  { id: 'wieszaki', nazwa: 'Panel z wieszakami', opis: 'Plecy z płyty i haczyki', kat: ['przedpokoj'], w: [250, 2400], h: [500, X], d: 0, bezFrontu: true, akcesorium: true },

  { id: 'pranie', nazwa: 'Kosz na pranie', opis: 'Wysuwany razem z frontem', kat: ['lazienka', 'szafa'], w: [260, 700], h: [450, 900], d: 280, wlasnyFront: true, akcesorium: true },
  { id: 'pralka', nazwa: 'Wnęka na pralkę', opis: 'Otwarta, bez dna, min. 60 cm', kat: ['lazienka'], w: [600, 720], h: [775, 1000], d: 500, dolna: true, bezFrontu: true, akcesorium: true },
]
export const wyp = (id: TypWnetrza) => WYPOSAZENIE.find((w) => w.id === id)!

export const NA_WIERZCHU: { id: TypNaWierzchu; nazwa: string; opis: string; kat: KategoriaId[]; w: number; d: number }[] = [
  { id: 'zlew', nazwa: 'Zlewozmywak z baterią', opis: 'Wpuszczany w blat', kat: ['kuchnia'], w: 440, d: 500 },
  { id: 'plyta', nazwa: 'Płyta indukcyjna', opis: 'Wpuszczana w blat, 60 cm', kat: ['kuchnia'], w: 560, d: 500 },
  { id: 'umywalka', nazwa: 'Umywalka z baterią', opis: 'Nablatowa', kat: ['lazienka'], w: 380, d: 380 },
  { id: 'siedzisko', nazwa: 'Siedzisko', opis: 'Tapicerowana poduszka na szafce', kat: ['przedpokoj'], w: 300, d: 280 },
  { id: 'tv', nazwa: 'Telewizor', opis: 'Dla skali, 55 cali', kat: ['salon'], w: 300, d: 250 },
]
export const naW = (id: TypNaWierzchu) => NA_WIERZCHU.find((w) => w.id === id)!

export const ELEMENTY: { id: TypElementu; nazwa: string; biernik: string; w: number; h: number; y: number; d: number }[] = [
  { id: 'okno', nazwa: 'Okno', biernik: 'okno', w: 1200, h: 1200, y: 900, d: 0 },
  { id: 'drzwi', nazwa: 'Drzwi', biernik: 'drzwi', w: 900, h: 2050, y: 0, d: 0 },
  { id: 'przejscie', nazwa: 'Przejście', biernik: 'przejście', w: 900, h: 2100, y: 0, d: 0 },
  { id: 'komin', nazwa: 'Komin lub pion', biernik: 'komin', w: 400, h: 0, y: 0, d: 250 },
  { id: 'grzejnik', nazwa: 'Grzejnik', biernik: 'grzejnik', w: 1000, h: 600, y: 120, d: 100 },
]
export const elem = (id: TypElementu) => ELEMENTY.find((e) => e.id === id)!

export const UCHWYTY: { id: TypUchwytu; nazwa: string }[] = [
  { id: 'krawedz', nazwa: 'Krawędziowy' },
  { id: 'reling', nazwa: 'Reling' },
  { id: 'listwa', nazwa: 'Płaski' },
  { id: 'galka', nazwa: 'Gałka' },
  { id: 'brak', nazwa: 'Bez uchwytów' },
]
export const KOLORY_OKUC: { id: KolorOkuc; nazwa: string; hex: string }[] = [
  { id: 'czarny', nazwa: 'Czarny', hex: '#1d1e1f' },
  { id: 'stal', nazwa: 'Stal', hex: '#b4b8ba' },
  { id: 'mosiadz', nazwa: 'Mosiądz', hex: '#b8955a' },
  { id: 'bialy', nazwa: 'Biały', hex: '#f2f2f0' },
]
export const KOLORY_SCIAN = [
  { nazwa: 'Biel', hex: '#eceeec' },
  { nazwa: 'Szary', hex: '#d3d6d6' },
  { nazwa: 'Piaskowy', hex: '#ddd5c6' },
  { nazwa: 'Szałwia', hex: '#b9c3b5' },
  { nazwa: 'Gołębi', hex: '#aab8c2' },
  { nazwa: 'Grafit', hex: '#5d6468' },
]

/** polska odmiana: 1 półka, 2 półki, 5 półek */
export function odmien(n: number, [j, k, w]: [string, string, string]) {
  if (n === 1) return j
  const d = n % 10, s = n % 100
  return d >= 2 && d <= 4 && (s < 12 || s > 14) ? k : w
}
