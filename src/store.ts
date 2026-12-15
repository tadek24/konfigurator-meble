import { useSyncExternalStore } from 'react'
import type { KategoriaId, Modul, Projekt } from './model/typy'
import { nowyProjekt } from './model/szablony'
import { dekor } from './model/dekory'

export type Widok = 'rysunek' | '3d'
export type Narzedzie = 'szafka' | 'rog' | 'pion' | 'poziom'
export type Zakladka = 'uklad' | 'wnetrze' | 'plyty' | 'dodatki'

export interface Stan {
  projekt: Projekt | null
  ekran: 'start' | 'edytor' | 'podsumowanie'
  widok: Widok
  narzedzie: Narzedzie
  zakladka: Zakladka
  sciana: number
  /** zaznaczenie */
  modul: string | null
  element: string | null
  komora: string | null
  otwarte: boolean
  komunikat: { tekst: string; akcja?: { nazwa: string; f: () => void }; nr: number } | null
  cofnij: Projekt[]
  ponow: Projekt[]
}

let stan: Stan = {
  projekt: null, ekran: 'start', widok: 'rysunek', narzedzie: 'szafka', zakladka: 'uklad', sciana: 0,
  modul: null, element: null, komora: null, otwarte: false, komunikat: null, cofnij: [], ponow: [],
}
const sluchacze = new Set<() => void>()
export const pobierz = () => stan
export const subskrybuj = (f: () => void) => { sluchacze.add(f); return () => { sluchacze.delete(f) } }
export const ustaw = (z: Partial<Stan>) => { stan = { ...stan, ...z }; sluchacze.forEach((f) => f()); zapiszLokalnie() }
export const useStan = () => useSyncExternalStore(subskrybuj, pobierz)

/* ---------- zmiany w projekcie, z historią ---------- */

const zHistoria = () => ({ cofnij: [...stan.cofnij.slice(-60), stan.projekt!], ponow: [] })

/** Zmienia projekt. `cicho` pomija historię (w trakcie przeciągania). */
export function zmien(f: (p: Projekt) => void | false, cicho = false, reszta: Partial<Stan> = {}) {
  if (!stan.projekt) return
  const p = structuredClone(stan.projekt)
  if (f(p) === false) return
  ustaw({ projekt: p, ...(cicho ? {} : zHistoria()), ...reszta })
}
/** Zapamiętuje stan sprzed przeciągania. */
export const punktHistorii = (przed: Projekt) => ustaw({ cofnij: [...stan.cofnij.slice(-60), przed], ponow: [] })

export function zmienModul(id: string, f: (m: Modul, p: Projekt) => void | false, reszta: Partial<Stan> = {}) {
  zmien((p) => { const m = p.moduly.find((q) => q.id === id); return m ? f(m, p) : false }, false, reszta)
}

const poprawZaznaczenie = (p: Projekt) => {
  const m = p.moduly.find((q) => q.id === stan.modul)
  const k = m?.sekcje.some((s) => s.komory.some((q) => q.id === stan.komora))
  return { modul: m ? m.id : null, element: p.elementy.some((e) => e.id === stan.element) ? stan.element : null, komora: k ? stan.komora : null, sciana: Math.min(stan.sciana, p.uklad === 'prosta' ? 0 : p.uklad === 'L' ? 1 : 2) }
}
export function cofnij() {
  const p = stan.cofnij.at(-1)
  if (p) ustaw({ projekt: p, cofnij: stan.cofnij.slice(0, -1), ponow: [...stan.ponow, stan.projekt!], ...poprawZaznaczenie(p) })
}
export function ponow() {
  const p = stan.ponow.at(-1)
  if (p) ustaw({ projekt: p, ponow: stan.ponow.slice(0, -1), cofnij: [...stan.cofnij, stan.projekt!], ...poprawZaznaczenie(p) })
}

let nrKom = 0
export function powiedz(tekst: string, akcja?: { nazwa: string; f: () => void }) { ustaw({ komunikat: { tekst, akcja, nr: ++nrKom } }) }

export function wczytaj(p: Projekt, widok: Widok = '3d') {
  // projekty zapisane w starszych wersjach
  p.elementy ??= []
  p.skosy ??= []
  p.skosy.forEach((s) => { s.od ??= 0 })
  p.sciany[3] ??= 1800
  ustaw({ projekt: p, ekran: 'edytor', widok, narzedzie: 'szafka', zakladka: 'uklad', sciana: 0, modul: null, element: null, komora: null, otwarte: false, cofnij: [], ponow: [], komunikat: null })
}
export const zacznij = (k: KategoriaId) => wczytaj(nowyProjekt(k), 'rysunek')

/* ---------- zapis w przeglądarce i w linku ---------- */

const KLUCZ = 'konfigurator-mebli'
let zegar: ReturnType<typeof setTimeout> | undefined
function zapiszLokalnie() {
  clearTimeout(zegar)
  zegar = setTimeout(() => {
    try { if (stan.projekt?.moduly.length) localStorage.setItem(KLUCZ, JSON.stringify(stan.projekt)) } catch { /* prywatne okno */ }
  }, 400)
}

const poprawny = (p: unknown): p is Projekt => {
  const q = p as Projekt
  return !!q && q.wersja === 1 && Array.isArray(q.moduly) && Array.isArray(q.sciany) && !!q.plyty && q.moduly.every((m) => Array.isArray(m.sekcje) && m.sekcje.every((s) => s.komory.length > 0)) && !!dekor(q.plyty.front)
}
export function zapisany(): Projekt | null {
  try { const p = JSON.parse(localStorage.getItem(KLUCZ) ?? 'null'); return poprawny(p) ? p : null } catch { return null }
}

const b64 = (b: Uint8Array) => btoa(Array.from(b, (c) => String.fromCharCode(c)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
async function przez(b: Uint8Array, s: CompressionStream | DecompressionStream) {
  return new Uint8Array(await new Response(new Blob([b as BlobPart]).stream().pipeThrough(s as unknown as TransformStream<Uint8Array, Uint8Array>)).arrayBuffer())
}
export async function linkDoProjektu(p: Projekt) {
  const d = await przez(new TextEncoder().encode(JSON.stringify(p)), new CompressionStream('deflate-raw'))
  return `${location.origin}${location.pathname}#p=${b64(d)}`
}
export async function projektZLinku(): Promise<Projekt | null> {
  const h = location.hash.match(/^#p=([\w-]+)$/)
  if (!h) return null
  try {
    const bin = atob(h[1].replace(/-/g, '+').replace(/_/g, '/'))
    const d = await przez(Uint8Array.from(bin, (c) => c.charCodeAt(0)), new DecompressionStream('deflate-raw'))
    const p = JSON.parse(new TextDecoder().decode(d))
    return poprawny(p) ? p : null
  } catch { return null }
}
