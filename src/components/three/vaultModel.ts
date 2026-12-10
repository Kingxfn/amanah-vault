import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { buildCheck, glowTexture } from './sceneShared'

/** Door swing when fully open (radians, negative = towards the viewer). */
export const DOOR_OPEN = -1.75

export interface VaultRig {
  group: THREE.Group
  doorPivot: THREE.Group
  wheel: THREE.Group
  emblemMat: THREE.MeshStandardMaterial
  rimMat: THREE.MeshStandardMaterial
  cavityLight: THREE.PointLight
  cavityGlow: THREE.Mesh
  shockwave: THREE.Mesh
  /** Door opening centre in the vault's local space (coins fly here) */
  entry: THREE.Vector3
}

const CY = 0.15 // door / cavity centre height
const FRONT = 1.15 // front face of the body

export function buildVault(): VaultRig {
  const group = new THREE.Group()

  const steel = new THREE.MeshStandardMaterial({ color: '#223056', metalness: 0.85, roughness: 0.34 })
  const steelBright = new THREE.MeshStandardMaterial({ color: '#34477c', metalness: 0.9, roughness: 0.28 })
  const dark = new THREE.MeshStandardMaterial({ color: '#0e1630', metalness: 0.7, roughness: 0.5 })
  const accent = new THREE.MeshStandardMaterial({ color: '#34e0c4', metalness: 0.3, roughness: 0.3, emissive: '#16b8a0', emissiveIntensity: 0.9 })
  const rimMat = new THREE.MeshStandardMaterial({ color: '#4f8cff', metalness: 0.5, roughness: 0.3, emissive: '#2b55d9', emissiveIntensity: 0.8 })
  const emblemMat = new THREE.MeshStandardMaterial({ color: '#34e0c4', metalness: 0.3, roughness: 0.25, emissive: '#16b8a0', emissiveIntensity: 0.9 })

  // Body, front panel, accents, feet, vents
  group.add(new THREE.Mesh(new RoundedBoxGeometry(3.3, 3.7, 2.3, 6, 0.22), steel))
  const panel = new THREE.Mesh(new RoundedBoxGeometry(3.0, 3.4, 0.06, 4, 0.1), dark)
  panel.position.z = FRONT + 0.02
  group.add(panel)
  for (const y of [1.55, -1.4]) {
    const bar = new THREE.Mesh(new RoundedBoxGeometry(1.3, 0.05, 0.03, 2, 0.012), accent)
    bar.position.set(0, y, FRONT + 0.06)
    group.add(bar)
  }
  for (const x of [-1.05, 1.05]) {
    const foot = new THREE.Mesh(new RoundedBoxGeometry(0.55, 0.2, 0.7, 3, 0.05), dark)
    foot.position.set(x, -1.95, 0.4)
    group.add(foot)
  }
  for (let i = 0; i < 4; i++) {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.02, 0.07), dark)
    vent.position.set(0, 1.855, -0.5 + i * 0.28)
    group.add(vent)
  }

  // Cavity behind the door + frame ring + glow + light
  const cavity = new THREE.Mesh(new THREE.CircleGeometry(1.12, 64), new THREE.MeshBasicMaterial({ color: '#020a14' }))
  cavity.position.set(0, CY, FRONT + 0.06)
  group.add(cavity)
  const frame = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.07, 14, 96), steelBright)
  frame.position.set(0, CY, FRONT + 0.06)
  group.add(frame)
  const cavityGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.3, 2.3),
    new THREE.MeshBasicMaterial({
      map: glowTexture('rgba(52,224,196,0.95)', 'rgba(59,130,246,0.35)'),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0,
    }),
  )
  cavityGlow.position.set(0, CY, FRONT + 0.075)
  group.add(cavityGlow)
  // inner bezel rings give the opening some depth
  for (const [r, z] of [[0.92, 0.07], [0.62, 0.072]] as const) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(r, 0.012, 8, 96),
      new THREE.MeshBasicMaterial({ color: '#2b6f9e', transparent: true, opacity: 0.55 }),
    )
    ring.position.set(0, CY, FRONT + z)
    group.add(ring)
  }
  const cavityLight = new THREE.PointLight(0x34e0c4, 0, 7, 2)
  cavityLight.position.set(0, CY, FRONT + 0.5)
  group.add(cavityLight)

  // Door, hinged on its left edge
  const doorPivot = new THREE.Group()
  doorPivot.position.set(-1.2, CY, FRONT + 0.09)
  const door = new THREE.Group()
  door.position.x = 1.2
  doorPivot.add(door)

  const discGeo = new THREE.CylinderGeometry(1.2, 1.2, 0.26, 72)
  discGeo.rotateX(Math.PI / 2)
  const disc = new THREE.Mesh(discGeo, steelBright)
  disc.position.z = 0.13
  door.add(disc)

  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.05, 12, 96), rimMat)
  rim.position.z = 0.265
  door.add(rim)
  const inner = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.03, 10, 96), steel)
  inner.position.z = 0.27
  door.add(inner)

  const boltGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.09, 16)
  boltGeo.rotateX(Math.PI / 2)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    const bolt = new THREE.Mesh(boltGeo, dark)
    bolt.position.set(Math.cos(a) * 1.07, Math.sin(a) * 1.07, 0.27)
    door.add(bolt)
  }

  // Ship's-wheel handle (rotates to unlock / lock)
  const wheel = new THREE.Group()
  wheel.position.z = 0.29
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.055, 14, 64), rimMat))
  const hubGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.14, 40)
  hubGeo.rotateX(Math.PI / 2)
  const hub = new THREE.Mesh(hubGeo, steel)
  hub.position.z = 0.04
  wheel.add(hub)
  const spokeGeo = new THREE.CapsuleGeometry(0.045, 0.6, 6, 12)
  const knobGeo = new THREE.SphereGeometry(0.08, 18, 14)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    const spoke = new THREE.Mesh(spokeGeo, rimMat)
    spoke.position.set(Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0)
    spoke.rotation.z = a - Math.PI / 2
    wheel.add(spoke)
    const knob = new THREE.Mesh(knobGeo, accent)
    knob.position.set(Math.cos(a) * 0.92, Math.sin(a) * 0.92, 0)
    wheel.add(knob)
  }
  door.add(wheel)

  // Emblem stays upright on the hub
  const emblem = buildCheck(emblemMat, 0.62, 0.095)
  emblem.position.z = 0.44
  door.add(emblem)

  group.add(doorPivot)

  // Lock shockwave ring
  const shockwave = new THREE.Mesh(
    new THREE.TorusGeometry(1.5, 0.025, 8, 120),
    new THREE.MeshBasicMaterial({ color: '#34e0c4', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
  )
  shockwave.position.set(0, CY, FRONT + 0.4)
  group.add(shockwave)

  return {
    group, doorPivot, wheel, emblemMat, rimMat, cavityLight, cavityGlow, shockwave,
    entry: new THREE.Vector3(0, CY, FRONT + 0.2),
  }
}
