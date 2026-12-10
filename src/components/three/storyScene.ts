import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { buildCoins, buildSparks, buildWallet } from './walletModel'
import { DOOR_OPEN, buildVault } from './vaultModel'
import { COVER_OPEN } from './walletModel'
import type { HeroSceneHandle, HeroSceneOptions } from './types'
import { buildParticles, buildShield, clamp01, easeInOut, easeOutBack, glowTexture, lerp, seg } from './sceneShared'


/** Length of one story loop, seconds. */
const PERIOD = 9.5
const THIRD_TURN = (Math.PI * 2) / 3

export function createStoryScene(container: HTMLElement, opts: HeroSceneOptions): HeroSceneHandle {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' })
  renderer.setClearColor(0x000000, 0)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.lowPower ? 1.25 : 1.75))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.15
  const canvas = renderer.domElement
  canvas.style.cssText = 'width:100%;height:100%;display:block;pointer-events:none'
  container.appendChild(canvas)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80)

  // Image based lighting without any network fetch
  const room = new THREE.PMREMGenerator(renderer)
  const roomScene = new RoomEnvironment()
  const envTex = room.fromScene(roomScene, 0.04).texture
  scene.environment = envTex
  scene.environmentIntensity = 0.55
  roomScene.dispose()
  room.dispose()

  scene.add(new THREE.AmbientLight(0x8fa8ff, 0.35))
  const key = new THREE.DirectionalLight(0xcfe6ff, 2.2)
  key.position.set(3, 4, 6)
  scene.add(key)
  const violet = new THREE.PointLight(0x7c4dff, 45, 18)
  violet.position.set(-5, -1, 3)
  scene.add(violet)
  const blue = new THREE.PointLight(0x3b82f6, 35, 18)
  blue.position.set(5, -3, 3)
  scene.add(blue)
  const rim = new THREE.PointLight(0x34e0c4, 30, 18)
  rim.position.set(0, 3, -3)
  scene.add(rim)

  const root = new THREE.Group()
  scene.add(root)

  // Backdrop: brand glow + faint shield from the logo
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }),
  )
  glow.scale.set(13, 13, 1)
  glow.position.set(0.3, 0, -2.4)
  root.add(glow)
  const shield = buildShield(0.11)
  shield.scale.setScalar(1.75)
  shield.position.set(0.3, 0.1, -2.8)
  root.add(shield)

  // Stage with vault, wallet, coins and sparks
  const stage = new THREE.Group()
  stage.position.x = 0.35
  root.add(stage)

  // Platform the vault and wallet stand on
  const platform = new THREE.Mesh(
    new THREE.CylinderGeometry(4.1, 4.25, 0.18, 96),
    new THREE.MeshStandardMaterial({ color: '#0d1636', metalness: 0.85, roughness: 0.38 }),
  )
  platform.position.set(0.9, -2.24, 0.3)
  stage.add(platform)
  const rimGlow = new THREE.Mesh(
    new THREE.TorusGeometry(4.1, 0.025, 8, 160),
    new THREE.MeshBasicMaterial({ color: '#34e0c4', transparent: true, opacity: 0.75 }),
  )
  rimGlow.rotation.x = Math.PI / 2
  rimGlow.position.set(0.9, -2.15, 0.3)
  stage.add(rimGlow)
  for (const r of [3.2, 2.3]) {
    const groove = new THREE.Mesh(
      new THREE.TorusGeometry(r, 0.01, 6, 128),
      new THREE.MeshBasicMaterial({ color: '#3b6fd6', transparent: true, opacity: 0.35 }),
    )
    groove.rotation.x = Math.PI / 2
    groove.position.set(0.9, -2.145, 0.3)
    stage.add(groove)
  }

  const vault = buildVault()
  vault.group.position.set(1.15, -0.1, 0)
  stage.add(vault.group)

  const wallet = buildWallet()
  const walletBase = new THREE.Vector3(-2.55, -1.17, 1.0)
  wallet.group.position.copy(walletBase)
  wallet.group.rotation.set(-0.06, 0.42, 0)
  stage.add(wallet.group)

  const coinCount = opts.lowPower ? 5 : 8
  const coinRig = buildCoins(coinCount)
  stage.add(coinRig.coins, coinRig.rims)
  const sparks = buildSparks(opts.lowPower ? 40 : 72)
  stage.add(sparks.points)

  const particles = buildParticles(opts.lowPower ? 200 : 600)
  scene.add(particles)

  // Pulse rings under the stage
  const ringGeo = new THREE.TorusGeometry(3.0, 0.012, 8, 160)
  const rings = [0, 1].map(() => {
    const m = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: '#34e0c4', transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }),
    )
    m.rotation.x = Math.PI / 2
    m.position.set(0.9, -2.13, 0.3)
    stage.add(m)
    return m
  })

  // Sizing
  const resize = (): void => {
    const w = container.clientWidth
    const h = container.clientHeight
    if (w === 0 || h === 0) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.position.set(0.3, 0.8, Math.max(10.8, 15.8 / camera.aspect))
    camera.lookAt(0.3, -0.3, 0)
    camera.updateProjectionMatrix()
    if (opts.reducedMotion) renderer.render(scene, camera)
  }
  const ro = new ResizeObserver(resize)
  ro.observe(container)
  resize()

  // Pointer parallax (window listener so the canvas never blocks clicks)
  const target = { x: 0, y: 0 }
  const onMove = (e: PointerEvent): void => {
    target.x = (e.clientX / window.innerWidth) * 2 - 1
    target.y = (e.clientY / window.innerHeight) * 2 - 1
  }
  if (!opts.reducedMotion) window.addEventListener('pointermove', onMove, { passive: true })

  // Story state
  const dummy = new THREE.Object3D()
  const p0 = new THREE.Vector3()
  const p1 = new THREE.Vector3()
  const p2 = new THREE.Vector3()
  const pos = new THREE.Vector3()
  const arrived: boolean[] = Array.from({ length: coinCount }, () => false)
  let flash = 0
  let pulse = 0
  let locked = false
  let prevTm = 0

  const update = (tm: number, dt: number, t: number): void => {
    if (tm < prevTm) {
      arrived.fill(false)
      locked = false
    }
    prevTm = tm

    // Wallet flap + card
    const fo = easeInOut(seg(tm, 0.15, 0.85)) - easeInOut(seg(tm, 6.1, 6.9))
    wallet.flapPivot.rotation.y = COVER_OPEN * fo
    wallet.card.position.y = lerp(0.58, 0.9, clamp01(fo))
        wallet.group.rotation.y = 0.42 + Math.sin(t * 0.6) * 0.04

    // Vault door + wheel
    const door = clamp01(easeInOut(seg(tm, 0.7, 2.2)) - easeInOut(seg(tm, 5.9, 7.0)))
    vault.doorPivot.rotation.y = DOOR_OPEN * door
    vault.wheel.rotation.z =
      -easeInOut(seg(tm, 0.55, 2.0)) * THIRD_TURN + easeOutBack(seg(tm, 5.8, 7.1)) * THIRD_TURN

    // Coins fly wallet -> vault
    p0.copy(wallet.mouth).applyEuler(wallet.group.rotation).add(wallet.group.position)
    p2.copy(vault.entry).add(vault.group.position)
    p1.copy(p0).lerp(p2, 0.5).add(pos.set(0, 2.2, 1.7))
    for (let i = 0; i < coinCount; i++) {
      const start = 1.45 + i * 0.4
      const dur = 1.15
      const p = seg(tm, start, start + dur)
      if (p <= 0 || p >= 1) {
        dummy.scale.setScalar(0)
        dummy.position.set(0, -50, 0)
      } else {
        const u = easeInOut(p)
        const a = (1 - u) * (1 - u)
        const b = 2 * (1 - u) * u
        const c = u * u
        dummy.position.set(
          a * p0.x + b * p1.x + c * p2.x,
          a * p0.y + b * p1.y + c * p2.y,
          a * p0.z + b * p1.z + c * p2.z,
        )
        dummy.rotation.set(0.35, p * 13 + i, 0.2)
        dummy.scale.setScalar(Math.min(1, 0.3 + p * 6) * lerp(1, 0.3, seg(p, 0.72, 1)))
      }
      dummy.updateMatrix()
      coinRig.coins.setMatrixAt(i, dummy.matrix)
      coinRig.rims.setMatrixAt(i, dummy.matrix)
      if (tm >= start + dur && !arrived[i]) {
        arrived[i] = true
        flash = 1
        sparks.burst(p2, 1)
      }
    }
    coinRig.coins.instanceMatrix.needsUpdate = true
    coinRig.rims.instanceMatrix.needsUpdate = true

    // Light inside the vault
    flash = Math.max(0, flash - dt * 3.5)
    vault.cavityLight.intensity = door * 22 + flash * 30
    ;(vault.cavityGlow.material as THREE.MeshBasicMaterial).opacity = clamp01(door * 0.85 + flash * 0.6)

    // Lock moment: emblem pulse + shockwave
    if (tm >= 6.95 && !locked) {
      locked = true
      pulse = 1
    }
    pulse = Math.max(0, pulse - dt * 1.4)
    vault.emblemMat.emissiveIntensity = 0.9 + pulse * 2.4 + door * 0.5
    vault.rimMat.emissiveIntensity = 0.8 + pulse * 1.6
    const sw = seg(tm, 6.95, 7.95)
    vault.shockwave.scale.setScalar(0.7 + sw * 1.9)
    ;(vault.shockwave.material as THREE.MeshBasicMaterial).opacity = tm >= 6.95 ? (1 - sw) * 0.7 : 0

    // Ambient motion
    stage.position.y = Math.sin(t * 0.9) * 0.1
    shield.rotation.y = Math.sin(t * 0.35) * 0.35
    glow.material.opacity = 0.75 + Math.sin(t * 1.4) * 0.2
    particles.rotation.y = t * 0.02
    rings.forEach((r, i) => {
      const k = (t * 0.3 + i * 0.5) % 1
      r.scale.setScalar(0.55 + k * 0.95)
      ;(r.material).opacity = 0.4 * (1 - k)
    })
    sparks.update(dt)
  }

  const clock = new THREE.Clock()
  let time = 0
  let raf = 0
  let active = true

  const frame = (): void => {
    raf = requestAnimationFrame(frame)
    const dt = Math.min(clock.getDelta(), 0.05)
    time += dt
    update(time % PERIOD, dt, time)
    root.rotation.y += (target.x * 0.3 + Math.sin(time * 0.4) * 0.1 - root.rotation.y) * 0.05
    root.rotation.x += (target.y * 0.14 - root.rotation.x) * 0.05
    renderer.render(scene, camera)
  }

  if (opts.reducedMotion) {
    // One calm, locked pose
    update(7.9, 0, 7.9)
    vault.emblemMat.emissiveIntensity = 1.3
    root.rotation.y = 0.2
    renderer.render(scene, camera)
  } else {
    frame()
  }

  return {
    setActive(next: boolean) {
      if (opts.reducedMotion || next === active) return
      active = next
      if (next) {
        clock.getDelta()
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
