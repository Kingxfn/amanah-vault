import { useEffect, useRef, useState } from 'react'
import { BrandMark } from '../brand/Logo'
import type { HeroSceneHandle, HeroSceneOptions } from './types'

type Status = 'loading' | 'ready' | 'failed'
type Variant = 'logo' | 'story'

type Factory = (container: HTMLElement, opts: HeroSceneOptions) => HeroSceneHandle

const load = (variant: Variant): Promise<Factory> =>
  variant === 'logo'
    ? import('./logoScene').then(m => m.createLogoScene)
    : import('./storyScene').then(m => m.createStoryScene)

/**
 * 3D hero. three.js is loaded on demand (separate chunk) the first time the
 * canvas scrolls into view. Falls back to the animated SVG mark when WebGL is
 * not available. The canvas never captures pointer events, and its edges fade
 * out so the scene blends into the page.
 */
export function Hero3D({ height = 460, variant = 'logo' }: { height?: number | string; variant?: Variant }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState<Status>('loading')

  useEffect(() => {
    const el = hostRef.current
    if (!el) return
    let cancelled = false
    let started = false
    let visible = false
    let handle: HeroSceneHandle | null = null

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const lowPower = window.innerWidth < 768 || (navigator.hardwareConcurrency ?? 8) <= 4
    const sync = (): void => handle?.setActive(visible && !document.hidden)

    const start = (): void => {
      load(variant)
        .then(create => {
          if (cancelled) return
          try {
            handle = create(el, { reducedMotion, lowPower })
            setStatus('ready')
            sync()
          } catch {
            setStatus('failed')
          }
        })
        .catch(() => {
          if (!cancelled) setStatus('failed')
        })
    }

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting
        if (visible && !started) {
          started = true
          start()
        }
        sync()
      },
      { rootMargin: '120px' },
    )
    io.observe(el)
    document.addEventListener('visibilitychange', sync)

    return () => {
      cancelled = true
      io.disconnect()
      document.removeEventListener('visibilitychange', sync)
      handle?.dispose()
    }
  }, [variant])

  const mask = 'radial-gradient(ellipse 74% 72% at 50% 50%, #000 60%, transparent 100%)'

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'relative', width: '100%', height, pointerEvents: 'none',
        WebkitMaskImage: mask, maskImage: mask,
      }}
    >
      <div ref={hostRef} style={{ position: 'absolute', inset: 0 }} />
      {status !== 'ready' && (
        <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
          <div className="mark-float">
            <BrandMark size={150} glow />
          </div>
        </div>
      )}
    </div>
  )
}
