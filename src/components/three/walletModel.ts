import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { buildCheck } from './sceneShared'

/** Rotation (rad, about Y) of the cover when the wallet is fully open. */
export const COVER_OPEN = -1.95

export interface WalletRig {
  group: THREE.Group
  /** Hinge on the left edge: rotate about Y to open the cover like a book */
  flapPivot: THREE.Group
  card: THREE.Mesh
  /** Where coins leave the wallet, in the wallet's local space */
  mouth: THREE.Vector3
}

/** Upright bifold wallet: leather shell, card slots, stitched cover with a clasp. */
export function buildWallet(): WalletRig {
  const group = new THREE.Group()
  const W = 1.55
  const H = 1.95
  const D = 0.34

  const leather = new THREE.MeshStandardMaterial({ color: '#3a2fbf', metalness: 0.1, roughness: 0.62 })
  const leatherLight = new THREE.MeshStandardMaterial({ color: '#5646e6', metalness: 0.12, roughness: 0.55 })
  const lining = new THREE.MeshStandardMaterial({ color: '#1b1460', metalness: 0.05, roughness: 0.8 })
  const slotMat = new THREE.MeshStandardMaterial({ color: '#2c2290', metalness: 0.1, roughness: 0.7 })
  const metal = new THREE.MeshStandardMaterial({ color: '#34e0c4', metalness: 0.7, roughness: 0.25, emissive: '#16b8a0', emissiveIntensity: 0.7 })

  // Shell and inner lining
  group.add(new THREE.Mesh(new RoundedBoxGeometry(W, H, D, 4, 0.09), leather))
  const inner = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.16, H - 0.16), lining)
  inner.position.z = D / 2 + 0.004
  group.add(inner)

  // Card slots on the inside
  for (const y of [0.52, 0.12, -0.28, -0.68]) {
    const slot = new THREE.Mesh(new RoundedBoxGeometry(W - 0.3, 0.3, 0.025, 2, 0.01), slotMat)
    slot.position.set(0, y, D / 2 + 0.014)
    group.add(slot)
  }

  // Card that slides up out of the top slot
  const card = new THREE.Mesh(
    new RoundedBoxGeometry(1.0, 0.62, 0.03, 3, 0.012),
    new THREE.MeshStandardMaterial({ color: '#34e0c4', metalness: 0.5, roughness: 0.3, emissive: '#16b8a0', emissiveIntensity: 0.5 }),
  )
  card.position.set(0, 0.58, D / 2 + 0.042)
  group.add(card)

  // Cover, hinged on the left edge
  const flapPivot = new THREE.Group()
  flapPivot.position.set(-W / 2, 0, D / 2 + 0.045)
  const cover = new THREE.Group()
  cover.position.x = W / 2
  flapPivot.add(cover)
  cover.add(new THREE.Mesh(new RoundedBoxGeometry(W, H, 0.07, 4, 0.03), leatherLight))

  // Stitching: dashed rectangle inset from the cover edge
  const sx = W / 2 - 0.1
  const sy = H / 2 - 0.1
  const stitchGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-sx, -sy, 0), new THREE.Vector3(sx, -sy, 0),
    new THREE.Vector3(sx, sy, 0), new THREE.Vector3(-sx, sy, 0), new THREE.Vector3(-sx, -sy, 0),
  ])
  const stitch = new THREE.Line(stitchGeo, new THREE.LineDashedMaterial({ color: '#c9c2ff', dashSize: 0.06, gapSize: 0.045 }))
  stitch.computeLineDistances()
  stitch.position.z = 0.037
  cover.add(stitch)

  // Embossed brand mark on the cover
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 12, 64), metal)
  ring.position.z = 0.04
  cover.add(ring)
  const check = buildCheck(metal, 0.62, 0.05)
  check.position.z = 0.045
  cover.add(check)

  // Clasp tab on the free edge
  const tab = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.46, 0.05, 3, 0.02), leather)
  tab.position.set(W / 2 - 0.02, 0, 0.05)
  cover.add(tab)
  const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 24), metal)
  stud.rotation.x = Math.PI / 2
  stud.position.set(W / 2 - 0.02, 0, 0.085)
  cover.add(stud)

  group.add(flapPivot)

  return { group, flapPivot, card, mouth: new THREE.Vector3(0.05, 0.12, D / 2 + 0.15) }
}

export interface CoinRig {
  coins: THREE.InstancedMesh
  rims: THREE.InstancedMesh
  count: number
}

export function buildCoins(count: number): CoinRig {
  const coinGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.05, 48)
  coinGeo.rotateX(Math.PI / 2)
  const rimGeo = new THREE.TorusGeometry(0.2, 0.017, 8, 48)
  const coins = new THREE.InstancedMesh(
    coinGeo,
    new THREE.MeshStandardMaterial({ color: '#2775ca', metalness: 0.7, roughness: 0.28, emissive: '#12408a', emissiveIntensity: 0.6 }),
    count,
  )
  const rims = new THREE.InstancedMesh(
    rimGeo,
    new THREE.MeshStandardMaterial({ color: '#cfe6ff', metalness: 0.8, roughness: 0.25, emissive: '#6aa8ff', emissiveIntensity: 0.7 }),
    count,
  )
  coins.frustumCulled = false
  rims.frustumCulled = false
  return { coins, rims, count }
}

export interface SparkRig {
  points: THREE.Points
  burst: (at: THREE.Vector3, power?: number) => void
  update: (dt: number) => void
}

/** Small additive spark pool, fades by darkening the vertex colour. */
export function buildSparks(size = 64): SparkRig {
  const pos = new Float32Array(size * 3)
  const col = new Float32Array(size * 3)
  const vel = new Float32Array(size * 3)
  const life = new Float32Array(size)
  const hue = new Float32Array(size * 3)
  for (let i = 0; i < size; i++) pos[i * 3 + 1] = -999
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  const points = new THREE.Points(
    geo,
    new THREE.PointsMaterial({ size: 0.075, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  )
  points.frustumCulled = false
  let cursor = 0
  const tint = [new THREE.Color('#7ff3dd'), new THREE.Color('#9cc3ff'), new THREE.Color('#b69bff')]

  return {
    points,
    burst(at, power = 1) {
      for (let n = 0; n < 9; n++) {
        const i = cursor++ % size
        pos.set([at.x, at.y, at.z], i * 3)
        const a = Math.random() * Math.PI * 2
        const sp = (0.6 + Math.random() * 1.6) * power
        vel.set([Math.cos(a) * sp, (Math.random() - 0.2) * sp, Math.sin(a) * sp * 0.6 + 0.6], i * 3)
        life[i] = 1
        const c = tint[Math.floor(Math.random() * tint.length)]
        hue.set([c.r, c.g, c.b], i * 3)
      }
    },
    update(dt) {
      for (let i = 0; i < size; i++) {
        if (life[i] <= 0) {
          col.set([0, 0, 0], i * 3)
          continue
        }
        life[i] = Math.max(0, life[i] - dt * 1.5)
        vel[i * 3 + 1] -= dt * 1.6
        pos[i * 3] += vel[i * 3] * dt
        pos[i * 3 + 1] += vel[i * 3 + 1] * dt
        pos[i * 3 + 2] += vel[i * 3 + 2] * dt
        const k = life[i] * life[i]
        col.set([hue[i * 3] * k, hue[i * 3 + 1] * k, hue[i * 3 + 2] * k], i * 3)
      }
      geo.attributes.position.needsUpdate = true
      geo.attributes.color.needsUpdate = true
    },
  }
}
