import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type { Projekt } from '../model/typy'
import { blaty } from '../model/czesci'
import { bryla, calosc, otworz, siatkaBlatu, ustawDuchy, zwolnij } from './budowa'

let r: THREE.WebGLRenderer | null = null
let scena: THREE.Scene

function start() {
  if (r) return r
  r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  r.toneMapping = THREE.NeutralToneMapping
  r.shadowMap.enabled = true
  r.shadowMap.type = THREE.PCFShadowMap
  r.setClearColor(0, 0)
  r.setPixelRatio(1)
  scena = new THREE.Scene()
  scena.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture
  scena.environmentIntensity = 0.42
  const l = new THREE.DirectionalLight('#fff8f0', 1.45)
  l.position.set(-2, 5, 6); l.target.position.set(1.5, 1, 0)
  l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.0005; l.shadow.normalBias = 0.015
  Object.assign(l.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.1, far: 20 })
  scena.add(l, l.target)
  return r
}

/** Rysuje sam mebel, bez pokoju, na przezroczystym tle. Skala: piksele na metr. */
export function miniatura(p: Projekt, pxNaMetr: number, dpr = 1): { url: string; w: number; h: number } {
  const r = start()
  const g = calosc(p)
  scena.add(g)
  const b = new THREE.Box3().setFromObject(g)
  const x0 = b.min.x, x1 = b.max.x, w = x1 - x0, h = b.max.y
  r.setSize(Math.ceil(w * pxNaMetr * dpr), Math.ceil(h * pxNaMetr * dpr), false)
  const k = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 0.1, 20)
  k.position.set((x0 + x1) / 2, h / 2, 10)
  r.render(scena, k)
  const url = r.domElement.toDataURL('image/png')
  scena.remove(g); zwolnij(g)
  return { url, w: w * pxNaMetr, h: h * pxNaMetr }
}

/** Obrazek akcesorium: prawdziwa szafka z tym wyposażeniem, otwarta, widziana pod kątem. */
const gotowe = new Map<string, string>()
export function obrazAkcesorium(klucz: string, p: Projekt, przezFront: boolean): string {
  const jest = gotowe.get(klucz)
  if (jest) return jest
  const r = start()
  const b = bryla(p, p.moduly[0])
  otworz(b, 1)
  if (przezFront) ustawDuchy(b, true)
  scena.add(b.grupa)
  const bl = blaty(p).map(siatkaBlatu)
  bl.forEach((m) => scena.add(m))
  const box = new THREE.Box3().setFromObject(b.grupa)
  bl.forEach((m) => box.expandByObject(m))
  const c = box.getCenter(new THREE.Vector3()), R = box.getSize(new THREE.Vector3()).length() / 2
  r.setSize(264, 198, false)
  const k = new THREE.PerspectiveCamera(22, 4 / 3, 0.1, 40)
  k.position.copy(c).add(new THREE.Vector3(0.5, 0.34, 1).normalize().multiplyScalar(R / Math.sin(0.192) * 0.86))
  k.lookAt(c)
  r.render(scena, k)
  const url = r.domElement.toDataURL('image/png')
  scena.remove(b.grupa, ...bl); zwolnij(b.grupa); bl.forEach((m) => m.geometry.dispose())
  gotowe.set(klucz, url)
  return url
}
