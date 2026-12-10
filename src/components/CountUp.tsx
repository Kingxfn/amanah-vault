import { useEffect, useState } from 'react'
import { animate } from 'framer-motion'

/** Smoothly counts from 0 to `value`. Jumps straight to the value when motion is reduced. */
export function CountUp({ value, duration = 1.1 }: { value: number; duration?: number }) {
  const [shown, setShown] = useState(0)

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const controls = animate(0, value, {
      duration: reduced ? 0 : duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: v => setShown(Math.round(v)),
    })
    return () => controls.stop()
  }, [value, duration])

  return <>{shown}</>
}
