import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'

/** Allow a short warm-up and ignore a single hitch, but still count sustained very slow frames. */
export function MapQuality({ reduce }: { reduce?: () => void }) {
  const sample = useRef({ warmup: 0.5, seconds: 0, frames: 0, slow: false })
  useFrame(({ gl }, delta) => {
    const s = sample.current
    if (document.hidden || delta <= 0) return
    if (s.warmup > 0) {
      s.warmup -= Math.min(delta, 0.1)
      return
    }
    s.seconds += Math.min(delta, 0.1)
    s.frames++
    if (s.seconds < 1) return
    const fps = s.frames / s.seconds
    gl.domElement.closest('.lp-stage, .expedition-stage')?.setAttribute('data-fps', String(Math.round(fps)))
    if (reduce && (fps < 30 || (fps < 48 && s.slow))) {
      reduce()
      s.warmup = 0.5
      s.slow = false
    } else s.slow = fps < 48
    s.frames = 0
    s.seconds = 0
  })
  return null
}
