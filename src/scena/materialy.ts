import * as THREE from 'three'
import { dekor, zdjecieDekoru, type Dekor } from '../model/dekory'
import type { KolorOkuc } from '../model/typy'
import type { Mat } from '../model/czesci'
import { KOLORY_OKUC } from '../model/katalog'
import { narysujDekor } from './tekstury'

const cache = new Map<string, THREE.Material>()
let poZaladowaniu: () => void = () => {}
export const poZdjeciu = (f: () => void) => { poZaladowaniu = f }

function tekstura(d: Dekor): THREE.Texture | null {
  const url = zdjecieDekoru(d)
  let t: THREE.Texture
  if (url) t = new THREE.TextureLoader().load(url, () => poZaladowaniu())
  else if (d.rysunek === 'J') return null
  else t = new THREE.CanvasTexture(narysujDekor(d, 1024, 1024))
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

const duch = (m: THREE.Material) => {
  const c = m.clone()
  c.transparent = true; c.opacity = 0.14; c.depthWrite = false
  return c
}

export function matDekoru(id: string, przezroczysty = false): THREE.Material {
  const klucz = 'd:' + id + (przezroczysty ? ':duch' : '')
  let m = cache.get(klucz)
  if (m) return m
  if (przezroczysty) m = duch(matDekoru(id))
  else {
    const d = dekor(id)
    const map = tekstura(d)
    const color = map ? '#ffffff' : d.sredni
    if (d.polysk) m = new THREE.MeshPhysicalMaterial({ color, map, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.04 })
    else if (d.rysunek === 'M') m = new THREE.MeshStandardMaterial({ color, map, roughness: 0.36, metalness: 0.75 })
    else m = new THREE.MeshStandardMaterial({ color, map, roughness: /Matt|LUX/.test(d.kolekcja) ? 0.42 : d.rysunek === 'J' ? 0.55 : 0.62 })
  }
  cache.set(klucz, m)
  return m
}

export function matDetalu(mat: Mat, okucia: KolorOkuc, przezroczysty = false): THREE.Material {
  const klucz = `m:${mat}:${mat === 'okucie' ? okucia : ''}${przezroczysty ? ':duch' : ''}`
  let m = cache.get(klucz)
  if (m) return m
  const std = (color: string, roughness: number, metalness = 0, r: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...r })
  if (przezroczysty) m = duch(matDetalu(mat, okucia))
  else switch (mat) {
    case 'okucie': { const h = KOLORY_OKUC.find((k) => k.id === okucia)!.hex; m = okucia === 'czarny' || okucia === 'bialy' ? std(h, 0.45, 0.1) : std(h, 0.3, 0.9); break }
    case 'drut': m = std('#c9cdcf', 0.28, 0.9); break
    case 'stal': m = std('#c3c7c9', 0.34, 0.85); break
    case 'czarne': m = std('#232526', 0.6); break
    case 'ciemne': m = std('#3f4850', 0.85); break
    case 'szkloCzarne': m = new THREE.MeshPhysicalMaterial({ color: '#0c0e0f', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03 }); break
    case 'szklo': m = new THREE.MeshPhysicalMaterial({ color: '#cfdcdc', roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false }); break
    case 'lustro': m = std('#d3dfe2', 0.06, 0.45, { envMapIntensity: 1.5 }); break
    case 'biale': m = std('#f3f4f3', 0.35); break
    case 'szare': m = std('#9ea4a7', 0.6); break
    case 'hdf': m = std('#e6e4de', 0.8); break
    case 'led': m = new THREE.MeshBasicMaterial({ color: '#fff1d2', toneMapped: false }); break
    case 'tkanina': m = std('#a79c8b', 0.95); break
    case 'ekran': m = new THREE.MeshBasicMaterial({ color: '#8fb6bd' }); break
  }
  cache.set(klucz, m!)
  return m!
}
