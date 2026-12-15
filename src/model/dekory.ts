import surowe from '../data/plyty.txt?raw'

export type Rysunek = 'J' | 'D' | 'K' | 'T' | 'L' | 'M'

export interface Dekor {
  id: string
  nazwa: string
  kod: string
  kolekcja: string
  /** grubość w mm, 0 = producent nie podaje */
  grubosc: number
  rysunek: Rysunek
  sredni: string
  ciemny: string
  jasny: string
  polysk: boolean
  jasnosc: number
}

const jasnosc = (hex: string) => {
  const n = parseInt(hex, 16)
  return (0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)) / 255
}

// Kod dekoru to pierwszy wyraz z cyfrą i wszystko po nim, np. „Dąb Craft Złoty | K003 PW”.
function rozdziel(pelna: string): [string, string] {
  const wyrazy = pelna.split(' ')
  const i = wyrazy.findIndex((w) => /\d/.test(w))
  return i < 1 ? [pelna, ''] : [wyrazy.slice(0, i).join(' '), wyrazy.slice(i).join(' ')]
}

export const DEKORY: Dekor[] = []
let kolekcja = ''
let grubosc = 18
for (const wiersz of surowe.split('\n')) {
  if (!wiersz || wiersz.startsWith('# ')) continue
  if (wiersz.startsWith('@')) {
    const [k, g] = wiersz.slice(1).split('|')
    kolekcja = k
    grubosc = +g
    continue
  }
  const [pole, sredni, ciemny, jasny, rys] = wiersz.split('|')
  const [pelna, inna] = pole.split('#')
  const [nazwa, kod] = rozdziel(pelna)
  const g = inna ? +inna : grubosc
  DEKORY.push({
    id: `${kod}/${kolekcja === 'MDF LUX' ? 'lux' : g}${kolekcja === 'Laminowane MDF' ? 'mdf' : ''}`.replace(/\s/g, '_'),
    nazwa, kod, kolekcja, grubosc: g,
    rysunek: (rys as Rysunek) ?? 'J',
    sredni: '#' + sredni, ciemny: '#' + (ciemny ?? sredni), jasny: '#' + (jasny ?? sredni),
    polysk: /Gloss/.test(kolekcja) || / GL$/.test(kod),
    jasnosc: jasnosc(sredni),
  })
}

const mapa = new Map(DEKORY.map((d) => [d.id, d]))
export const dekor = (id: string): Dekor => mapa.get(id) ?? DEKORY[0]
export const KOLEKCJE = [...new Set(DEKORY.map((d) => d.kolekcja))].sort((a, b) => a.localeCompare(b, 'pl'))

/** Grubość do obliczeń konstrukcyjnych. */
export const gruboscPlyty = (id: string) => dekor(id).grubosc || 18

/*
 * Zdjęcia dekorów (opcjonalnie). Wrzuć plik nazwany kodem, np. src/dekory/K003.jpg,
 * a konfigurator użyje go zamiast wygenerowanego rysunku.
 */
const pliki = import.meta.glob('../dekory/*.{jpg,jpeg,png,webp}', { query: '?url', import: 'default', eager: true }) as Record<string, string>
const zdjecia = new Map(Object.entries(pliki).map(([p, url]) => [p.split('/').pop()!.replace(/\.\w+$/, '').toUpperCase(), url]))
export const zdjecieDekoru = (d: Dekor) => zdjecia.get(d.kod.split(' ')[0].toUpperCase())
