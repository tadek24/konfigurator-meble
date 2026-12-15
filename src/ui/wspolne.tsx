import { useEffect, useRef, useState, type ReactNode } from 'react'
import { dekor, zdjecieDekoru } from '../model/dekory'
import { probka } from '../scena/tekstury'

/** Pole liczbowe: zatwierdza po Enter lub opuszczeniu pola. */
export function Pole({ nazwa, wartosc, onZmiana, jm = 'mm', min = 0, max = 99999, krok = 10 }: {
  nazwa: string; wartosc: number; onZmiana: (v: number) => void; jm?: string; min?: number; max?: number; krok?: number
}) {
  const [t, setT] = useState(String(wartosc))
  const [nr, setNr] = useState(0)
  useEffect(() => setT(String(wartosc)), [wartosc, nr])
  const zatwierdz = (v: number) => {
    const q = Math.round(Math.min(max, Math.max(min, v)))
    if (Number.isFinite(q) && q !== wartosc) onZmiana(q)
    setNr((n) => n + 1)
  }
  return (
    <label className="pole">
      <span>{nazwa}</span>
      <span className="pole-ramka">
        <input inputMode="numeric" value={t} onChange={(e) => setT(e.target.value)} onFocus={(e) => e.target.select()}
          onBlur={() => zatwierdz(parseFloat(t.replace(',', '.')))}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); zatwierdz(wartosc + (e.key === 'ArrowUp' ? krok : -krok)) }
          }} />
        <i>{jm}</i>
      </span>
    </label>
  )
}

export function Licznik({ nazwa, wartosc, min, max, onZmiana }: { nazwa: string; wartosc: number; min: number; max: number; onZmiana: (v: number) => void }) {
  return (
    <div className="licznik">
      <span>{nazwa}</span>
      <div>
        <button aria-label="Mniej" disabled={wartosc <= min} onClick={() => onZmiana(wartosc - 1)}>−</button>
        <b>{wartosc}</b>
        <button aria-label="Więcej" disabled={wartosc >= max} onClick={() => onZmiana(wartosc + 1)}>+</button>
      </div>
    </div>
  )
}

export function Przelacznik({ nazwa, wl, onZmiana }: { nazwa: string; wl: boolean; onZmiana: (v: boolean) => void }) {
  return (
    <label className="przelacznik">
      <span>{nazwa}</span>
      <input type="checkbox" checked={wl} onChange={(e) => onZmiana(e.target.checked)} />
    </label>
  )
}

export function Wybor<T extends string | number>({ opcje, wartosc, onZmiana, nazwa }: { opcje: { id: T; nazwa: ReactNode }[]; wartosc: T; onZmiana: (v: T) => void; nazwa: string }) {
  return (
    <div className="wybor" role="group" aria-label={nazwa}>
      {opcje.map((o) => <button key={o.id} aria-pressed={o.id === wartosc} onClick={() => onZmiana(o.id)}>{o.nazwa}</button>)}
    </div>
  )
}

/** Próbka dekoru, rysowana dopiero, gdy pojawi się na ekranie. */
export function Probka({ id, className = '' }: { id: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const d = dekor(id)
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    setUrl(undefined)
    if (d.rysunek === 'J' && !zdjecieDekoru(d)) return
    const o = new IntersectionObserver((e) => {
      if (!e.some((q) => q.isIntersecting)) return
      o.disconnect()
      setUrl(zdjecieDekoru(d) ?? probka(d))
    }, { rootMargin: '150px' })
    o.observe(ref.current!)
    return () => o.disconnect()
  }, [id])
  return <span ref={ref} className={`probka ${d.polysk ? 'polysk' : ''} ${className}`} style={{ backgroundColor: d.sredni, backgroundImage: url ? `url("${url}")` : undefined }} />
}

export const metry = (mm: number) => (mm / 1000).toLocaleString('pl', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' m'
