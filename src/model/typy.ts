/** Wszystkie wymiary w milimetrach. */
export type KategoriaId = 'kuchnia' | 'szafa' | 'lazienka' | 'salon' | 'przedpokoj'
export type Uklad = 'prosta' | 'L' | 'U'
export type Rola = 'korpus' | 'front' | 'blat'

export type TypWnetrza =
  | 'puste' | 'polki' | 'szuflady' | 'drazek' | 'pantograf' | 'spodnie' | 'kosze' | 'buty'
  | 'cargo' | 'sortownik' | 'nerka' | 'ociekarka' | 'wino'
  | 'piekarnik' | 'mikrofala' | 'zmywarka' | 'lodowka' | 'okap' | 'pralka'
  | 'pranie' | 'wieszaki' | 'karuzela'

export type TypNaWierzchu = 'zlew' | 'plyta' | 'umywalka' | 'siedzisko' | 'tv'

export type TypFrontu = 'lewe' | 'prawe' | 'para' | 'klapa' | 'brak' | 'zaslepka'
export type Wykonczenie = 'plyta' | 'szklo' | 'lustro'

export interface Komora {
  id: string
  typ: TypWnetrza
  /** wysokość w świetle */
  h: number
  /** liczba półek, szuflad, koszy */
  n: number
  /** szuflady i kosze schowane za drzwiami */
  wewn?: boolean
  /** górna szuflada niższa */
  niska?: boolean
  /** wkład na sztućce / organizer w górnej szufladzie */
  wklad?: boolean
  /** bez drzwi, wnęka otwarta */
  otwarta?: boolean
}

export interface Sekcja {
  id: string
  /** szerokość w świetle */
  w: number
  front: TypFrontu
  wyk: Wykonczenie
  naWierzchu?: TypNaWierzchu
  /** od dołu do góry */
  komory: Komora[]
}

export interface Modul {
  id: string
  sciana: number
  x: number
  y: number
  w: number
  h: number
  d: number
  cokol: number
  blat: boolean
  led: boolean
  /** liczba drzwi przesuwnych, 0 = zwykłe fronty */
  przesuwne: number
  przesuwneLustro: boolean
  plyty: Partial<Record<Rola, string>>
  /** szafka narożna na dwie ściany: w to ramię na ścianie głównej, w2 na bocznej */
  rog?: Rog
  sekcje: Sekcja[]
}

export interface Rog { strona: 'lewy' | 'prawy'; w2: number; front: 'lamany' | 'ukosny' }

export type TypElementu = 'okno' | 'drzwi' | 'przejscie' | 'komin' | 'grzejnik'
/** Okno, drzwi, komin… czyli to, co jest na ścianie, zanim staną meble. */
export interface ElementSciany {
  id: string
  typ: TypElementu
  sciana: number
  x: number
  y: number
  w: number
  h: number
  /** ile wystaje ze ściany */
  d: number
}

/** Skos na wolnym końcu ściany. Przez pierwsze `od` mm sufit jest na wysokości h, potem na długości w rośnie do pełnej. */
export interface Skos { sciana: number; strona: 'lewy' | 'prawy'; h: number; w: number; od: number }
export type StronaSkosu = Pick<Skos, 'sciana' | 'strona'>
export type WymiarySkosu = Pick<Skos, 'h' | 'w' | 'od'>
/** Środek wyspy w rzucie pomieszczenia (od lewego rogu i od ściany głównej). Jej długość to sciany[3]. */
export interface Wyspa { x: number; z: number; obrot: 0 | 90 | 180 | 270; /** wysunięcie blatu z tyłu, na hokery */ nawis: number }

export type TypUchwytu = 'reling' | 'krawedz' | 'galka' | 'listwa' | 'brak'
export type KolorOkuc = 'czarny' | 'stal' | 'mosiadz' | 'bialy'

export interface Projekt {
  wersja: 1
  kategoria: KategoriaId
  uklad: Uklad
  /** szerokości ścian: główna, lewa, prawa; czwarta liczba to długość wyspy */
  sciany: number[]
  wysokosc: number
  kolorSciany: string
  plyty: Record<Rola, string>
  uslojenie: 'pion' | 'poziom'
  uchwyt: TypUchwytu
  okucia: KolorOkuc
  moduly: Modul[]
  elementy: ElementSciany[]
  skosy: Skos[]
  wyspa?: Wyspa
  uwagi: string
}
