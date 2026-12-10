import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { buildCheck, buildParticles, buildShield, glowTexture } from './sceneShared'
import type { HeroSceneHandle, HeroSceneOptions } from './types'

/**
 * Brand hero: the AmanahVault shield with its rotating dial and glowing check,
 * orbiting USDC coins, particles and pulse rings. Framework-free three.js.
 */
export function createLogoScene(container: HTMLElement, opts: HeroSceneOptions): HeroSceneHandle {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' })
  renderer.setClearColor(0x000000, 0)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.lowPower ? 1.25 : 1.75))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.1
  const canvas = renderer.domElement
  canvas.style.cssText = 'width:100%;height:100%;display:block;pointer-events:none'
  container.appendChild(canvas)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60)

  const room = new RoomEnvironment()
  const pmrem = new THREE.PMREMGenerator(renderer)
  const envTex = pmrem.fromScene(room, 0.04).texture
  scene.environment = envTex
  scene.environmentIntensity = 0.55
  pmrem.dispose()
  room.dispose()

  scene.add(new THREE.AmbientLight(0x8fa8ff, 0.4))
  const key = new THREE.DirectionalLight(0xcfeeff, 2.2)
  key.position.set(3, 4, 6)
  scene.add(key)
  const violet = new THREE.PointLight(0x7c4dff, 55, 16)
  violet.position.set(-4, -2, 3)
  scene.add(violet)
  const blue = new THREE.PointLight(0x3b82f6, 40, 16)
  blue.position.set(4, -3, 2)
  scene.add(blue)

  const root = new THREE.Group()
  scene.add(root)

  // Soft glow behind the shield (kept small so it never reaches the canvas edge)
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }),
  )
  glow.scale.set(8, 8, 1)
  glow.position.z = -1.6
  root.add(glow)

  root.add(buildShield())

  // Dial: dashed arcs, ticks, inner ring and the check mark
  const dial = new THREE.Group()
  dial.position.z = 0.05
  root.add(dial)
  const dialMat = new THREE.MeshStandardMaterial({
    color: '#4f8cff', metalness: 0.5, roughness: 0.3, emissive: '#2b55d9', emissiveIntensity: 0.55,
  })
  const arcs = new THREE.Group()
  const arcGeo = new THREE.TorusGeometry(1.05, 0.055, 12, 28, 0.62)
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(arcGeo, dialMat)
    m.rotation.z = (i * Math.PI) / 4 + 0.08
    arcs.add(m)
  }
  dial.add(arcs)
  const ticks = new THREE.Group()
  const tickGeo = new THREE.CapsuleGeometry(0.05, 0.3, 6, 12)
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    const m = new THREE.Mesh(tickGeo, dialMat)
    m.position.set(Math.cos(a) * 1.5, Math.sin(a) * 1.5, 0)
    m.rotation.z = a - Math.PI / 2
    ticks.add(m)
  }
  dial.add(ticks)
  dial.add(new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.1, 20, 56), dialMat))
  const checkMat = new THREE.MeshStandardMaterial({
    color: '#34e0c4', metalness: 0.3, roughness: 0.25, emissive: '#16b8a0', emissiveIntensity: 1.1,
  })
  const check = buildCheck(checkMat, 1)
  dial.add(check)

  // Orbiting USDC coins (tight orbit so nothing leaves the frame)
  const coinCount = opts.lowPower ? 6 : 12
  const coinGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.05, 48)
  coinGeo.rotateX(Math.PI / 2)
  const rimGeo = new THREE.TorusGeometry(0.21, 0.018, 8, 48)
  const coins = new THREE.InstancedMesh(
    coinGeo,
    new THREE.MeshStandardMaterial({ color: '#2775ca', metalness: 0.75, roughness: 0.28, emissive: '#12408a', emissiveIntensity: 0.5 }),
    coinCount,
  )
  const rims = new THREE.InstancedMesh(
    rimGeo,
    new THREE.MeshStandardMaterial({ color: '#bfe0ff', metalness: 0.8, roughness: 0.25, emissive: '#6aa8ff', emissiveIntensity: 0.6 }),
    coinCount,
  )
  root.add(coins, rims)
  const orbit = Array.from({ length: coinCount }, (_, i) => ({
    r: 2.45 + (i % 4) * 0.22,
    phase: (i / coinCount) * Math.PI * 2,
    speed: 0.16 + (i % 4) * 0.035,
    y: ((i % 6) - 2.5) * 0.4,
    spin: 0.6 + (i % 3) * 0.35,
    s: 0.75 + (i % 4) * 0.12,
  }))
  const dummy = new THREE.Object3D()

  const particles = buildParticles(opts.lowPower ? 200 : 520)
  scene.add(particles)

  // Pulse rings under the shield
  const ringGeo = new THREE.TorusGeometry(2.4, 0.012, 8, 160)
  const rings = [0, 1].map(() => {
    const m = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: '#34e0c4', transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }),
    )
    m.rotation.x = Math.PI / 2
    m.position.y = -2.5
    root.add(m)
    return m
  })

  const resize = (): void => {
    const w = container.clientWidth
    const h = container.clientHeight
    if (w === 0 || h === 0) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.position.set(0, 0.2, Math.max(11, 12.2 / camera.aspect))
    camera.updateProjectionMatrix()
    if (opts.reducedMotion) renderer.render(scene, camera)
  }
  const ro = new ResizeObserver(resize)
  ro.observe(container)
  resize()

  const target = { x: 0, y: 0 }
  const onMove = (e: PointerEvent): void => {
    target.x = (e.clientX / window.innerWidth) * 2 - 1
    target.y = (e.clientY / window.innerHeight) * 2 - 1
  }
  if (!opts.reducedMotion) window.addEventListener('pointermove', onMove, { passive: true })

  let time = 0
  let last = performance.now()
  let raf = 0
  let active = true

  const frame = (): void => {
    raf = requestAnimationFrame(frame)
    const now = performance.now()
    time += Math.min((now - last) / 1000, 0.05)
    last = now
    const t = time

    root.rotation.y += (target.x * 0.4 + Math.sin(t * 0.45) * 0.16 - root.rotation.y) * 0.05
    root.rotation.x += (target.y * 0.2 - root.rotation.x) * 0.05
    root.position.y = Math.sin(t * 0.9) * 0.12
    arcs.rotation.z = t * 0.28
    ticks.rotation.z = -t * 0.14
    check.scale.setScalar(1 + Math.sin(t * 2.2) * 0.04)
    checkMat.emissiveIntensity = 1.0 + Math.sin(t * 2.2) * 0.35
    glow.material.opacity = 0.75 + Math.sin(t * 1.4) * 0.2
    particles.rotation.y = t * 0.02

    for (let i = 0; i < coinCount; i++) {
      const o = orbit[i]
      const a = o.phase + t * o.speed
      dummy.position.set(Math.cos(a) * o.r, o.y + Math.sin(t * 0.8 + i) * 0.16, Math.sin(a) * o.r * 0.55)
      dummy.rotation.set(t * o.spin * 0.5, t * o.spin, 0.3)
      dummy.scale.setScalar(o.s)
      dummy.updateMatrix()
      coins.setMatrixAt(i, dummy.matrix)
      rims.setMatrixAt(i, dummy.matrix)
    }
    coins.instanceMatrix.needsUpdate = true
    rims.instanceMatrix.needsUpdate = true

    rings.forEach((r, i) => {
      const k = (t * 0.35 + i * 0.5) % 1
      r.scale.setScalar(0.6 + k * 0.85)
      ;(r.material).opacity = 0.45 * (1 - k)
    })
    renderer.render(scene, camera)
  }

  if (opts.reducedMotion) {
    root.rotation.y = 0.25
    renderer.render(scene, camera)
  } else {
    frame()
  }

  return {
    setActive(next: boolean) {
      if (opts.reducedMotion || next === active) return
      active = next
      if (next) {
        last = performance.now()
        frame()
      } else {
        cancelAnimationFrame(raf)
      }
    },
    dispose() {
      cancelAnimationFrame(raf)
      ro.disconnect()
      window.removeEventListener('pointermove', onMove)
      scene.traverse(obj => {
        const m = obj as THREE.Mesh
        m.geometry?.dispose()
        const mat = m.material as THREE.Material | THREE.Material[] | undefined
        if (Array.isArray(mat)) mat.forEach(x => x.dispose())
        else if (mat) {
          ;(mat as THREE.SpriteMaterial).map?.dispose()
          mat.dispose()
        }
      })
      envTex.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
