import * as THREE from 'three'

export const TEAL = new THREE.Color('#34e0c4')
export const BLUE = new THREE.Color('#3b82f6')
export const VIOLET = new THREE.Color('#6d45f2')

/** t = 0 violet, 0.5 blue, 1 teal */
export function gradient(t: number, out: THREE.Color): THREE.Color {
  const k = Math.min(1, Math.max(0, t))
  return k < 0.5 ? out.copy(VIOLET).lerp(BLUE, k * 2) : out.copy(BLUE).lerp(TEAL, (k - 0.5) * 2)
}

export const clamp01 = (v: number): number => Math.min(1, Math.max(0, v))
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t

/** Progress of `t` inside [a, b], clamped to 0..1 */
export const seg = (t: number, a: number, b: number): number => clamp01((t - a) / (b - a))

export const easeInOut = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
export const easeOutCubic = (t: number): number => 1 - Math.pow(1 - t, 3)
export const easeOutBack = (t: number): number => {
  const c1 = 1.5
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2)
}

function shieldShape(s: number): THREE.Shape {
  const p = new THREE.Shape()
  p.moveTo(0, 1.9 * s)
  p.bezierCurveTo(-0.55 * s, 1.5 * s, -1.2 * s, 1.35 * s, -1.7 * s, 1.35 * s)
  p.lineTo(-1.7 * s, -0.1 * s)
  p.bezierCurveTo(-1.7 * s, -1.2 * s, -0.9 * s, -1.85 * s, 0, -2.2 * s)
  p.bezierCurveTo(0.9 * s, -1.85 * s, 1.7 * s, -1.2 * s, 1.7 * s, -0.1 * s)
  p.lineTo(1.7 * s, 1.35 * s)
  p.bezierCurveTo(1.2 * s, 1.35 * s, 0.55 * s, 1.5 * s, 0, 1.9 * s)
  return p
}

/** Brand shield outline (matches the logo), gradient teal to violet. */
export function buildShield(opacity = 1): THREE.Mesh {
  const outer = shieldShape(1)
  outer.holes.push(shieldShape(0.88))
  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: 0.4,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.05,
    bevelSegments: 4,
    curveSegments: 32,
  })
  geo.translate(0, 0.15, -0.2)
  const pos = geo.attributes.position
  const colors = new Float32Array(pos.count * 3)
  const c = new THREE.Color()
  for (let i = 0; i < pos.count; i++) {
    const t = (pos.getX(i) / 1.7) * 0.5 + (pos.getY(i) / 2.1) * 0.5
    gradient(t * 0.55 + 0.5, c)
    colors.set([c.r, c.g, c.b], i * 3)
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.6,
    roughness: 0.3,
    emissive: new THREE.Color('#1a2a8a'),
    emissiveIntensity: 0.45,
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity >= 1,
  })
  return new THREE.Mesh(geo, mat)
}

/** Soft radial glow texture (additive sprites). */
export function glowTexture(inner = 'rgba(80,140,255,0.55)', mid = 'rgba(110,70,240,0.20)'): THREE.CanvasTexture {
  const cv = document.createElement('canvas')
  cv.width = cv.height = 256
  const g = cv.getContext('2d')
  if (g) {
    const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128)
    grd.addColorStop(0, inner)
    grd.addColorStop(0.45, mid)
    grd.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = grd
    g.fillRect(0, 0, 256, 256)
  }
  return new THREE.CanvasTexture(cv)
}

/** Slow ambient particle field around the scene. */
export function buildParticles(count: number): THREE.Points {
  const pos = new Float32Array(count * 3)
  const col = new Float32Array(count * 3)
  const tmp = new THREE.Color()
  for (let i = 0; i < count; i++) {
    const r = 4.5 + Math.random() * 6
    const th = Math.random() * Math.PI * 2
    const ph = Math.acos(2 * Math.random() - 1)
    pos.set([r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph) * 0.65, r * Math.sin(ph) * Math.sin(th) - 1], i * 3)
    gradient(Math.random(), tmp)
    col.set([tmp.r, tmp.g, tmp.b], i * 3)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  return new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      size: 0.04,
      vertexColors: true,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  )
}

/** Thick rounded check mark (tube + round caps), used as the vault emblem. */
export function buildCheck(mat: THREE.Material, scale = 1, radius = 0.085): THREE.Group {
  const g = new THREE.Group()
  const pts = [new THREE.Vector3(-0.22, -0.02, 0), new THREE.Vector3(-0.05, -0.2, 0), new THREE.Vector3(0.3, 0.25, 0)]
  const path = new THREE.CurvePath<THREE.Vector3>()
  path.add(new THREE.LineCurve3(pts[0], pts[1]))
  path.add(new THREE.LineCurve3(pts[1], pts[2]))
  g.add(new THREE.Mesh(new THREE.TubeGeometry(path, 24, radius, 14, false), mat))
  const cap = new THREE.SphereGeometry(radius, 16, 12)
  for (const p of pts) {
    const m = new THREE.Mesh(cap, mat)
    m.position.copy(p)
    g.add(m)
  }
  g.scale.setScalar(scale)
  return g
}
