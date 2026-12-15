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
  grupa: string
}

const jasnosc = (hex: string) => {
  const n = parseInt(hex, 16)
  return (0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)) / 255
}

/** Kolejność i kolor kafelka w wyborze płyt. */
export const GRUPY: { id: string; kolor: string }[] = [
  { id: 'Biele i kremy', kolor: '#faf8f0' }, { id: 'Beże', kolor: '#d6c9b1' }, { id: 'Szarości', kolor: '#a9adac' }, { id: 'Czerń i grafit', kolor: '#2b2d2e' }, { id: 'Brązy', kolor: '#73675b' },
  { id: 'Zielenie', kolor: '#6a7966' }, { id: 'Błękity', kolor: '#5b7d9c' }, { id: 'Czerwienie i róże', kolor: '#ac4a45' }, { id: 'Żółcie', kolor: '#edbe3c' },
  { id: 'Drewno bielone', kolor: 'K001 PW' }, { id: 'Drewno jasne', kolor: 'K543 SN' }, { id: 'Drewno średnie', kolor: 'K003 PW' }, { id: 'Drewno ciemne', kolor: 'K547 RW' }, { id: 'Drewno szare', kolor: 'K079 PW' },
  { id: 'Beton i kamień', kolor: 'K350 RT' }, { id: 'Tkanina', kolor: 'K541 PN' }, { id: 'Metal', kolor: 'AL05' },
]
function grupaKoloru(nazwa: string, hex: string, rys: Rysunek): string {
  if (rys === 'M') return 'Metal'
  if (rys === 'K') return 'Beton i kamień'
  if (rys === 'T') return 'Tkanina'
  const n = parseInt(hex, 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255
  const max = Math.max(r, g, b), c = max - Math.min(r, g, b), s = max ? c / max : 0, l = jasnosc(hex)
  if (rys !== 'J') return l > 0.8 ? 'Drewno bielone' : l < 0.36 ? 'Drewno ciemne' : s < 0.2 ? 'Drewno szare' : l > 0.6 ? 'Drewno jasne' : 'Drewno średnie'
  // odcienie złamane, których sama barwa nie rozstrzyga
  if (/Kaszmir|Beż/.test(nazwa)) return 'Beże'
  if (/Róż|Cajun/.test(nazwa)) return 'Czerwienie i róże'
  if (/Ziel|Las$/.test(nazwa)) return 'Zielenie'
  if (/Trufla/.test(nazwa)) return 'Brązy'
  if (l > 0.9) return 'Biele i kremy'
  if ((l < 0.2 && c < 0.09) || ((c < 0.055 || s < 0.09) && l < 0.36)) return 'Czerń i grafit'
  if (c < 0.055 || s < 0.09) return 'Szarości'
  const h = (((max === r ? (g - b) / c : max === g ? (b - r) / c + 2 : (r - g) / c + 4) * 60) + 360) % 360
  if (h >= 75 && h < 185) return 'Zielenie'
  if (h >= 185 && h < 260) return 'Błękity'
  if (h < 12 || h >= 300) return 'Czerwienie i róże'
  return s > 0.5 && l > 0.5 ? 'Żółcie' : l > 0.55 ? 'Beże' : 'Brązy'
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
    grupa: grupaKoloru(nazwa, sredni, (rys as Rysunek) ?? 'J'),
  })
}

/** Ten sam dekor w kilku wykończeniach i grubościach to jeden kafelek we wzorniku. */
export interface Wzor { nazwa: string; grupa: string; warianty: Dekor[] }
const waga = (d: Dekor) => (/Mirror|Acrylic|LUX|MDF/.test(d.kolekcja) ? 2 : 0) + (d.grubosc === 16 ? 1 : 0)
export const WZORY: Wzor[] = [...DEKORY.reduce((m, d) => m.set(d.nazwa, [...(m.get(d.nazwa) ?? []), d]), new Map<string, Dekor[]>())]
  .map(([nazwa, w]) => ({ nazwa, grupa: w[0].grupa, warianty: w.sort((a, b) => waga(a) - waga(b)) }))
  .sort((a, b) => b.warianty[0].jasnosc - a.warianty[0].jasnosc)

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
