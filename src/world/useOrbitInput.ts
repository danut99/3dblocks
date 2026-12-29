import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'
import { MathUtils } from 'three'

export type Orbit = { yaw: number; pitch: number; zoom: number }
type Point = { x: number; y: number }

// Radians per CSS pixel, independent of render resolution.
const defaultTurn = { yaw: 0.006, pitch: 0.004 }
export const mapMouseTurn = { yaw: 0.0035, pitch: 0.0025 }

export function useOrbitInput(
  canvas: HTMLCanvasElement, orbit: RefObject<Orbit> | undefined, rotate: boolean,
  minPitch: number, maxPitch: number, minZoom: number, maxZoom: number, touchEnabled = true,
  mouseTurn = defaultTurn, primaryDrag = false,
) {
  const lastTurn = useRef(-Infinity)
  useEffect(() => {
    if (!orbit) return
    const touches = new Map<number, Point>()
    let mouse: (Point & { id: number; primary: boolean }) | null = null
    let gesture = false
    const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
    const turn = (from: Point, to: Point, speed = defaultTurn) => {
      orbit.current.yaw -= (to.x - from.x) * speed.yaw
      orbit.current.pitch = MathUtils.clamp(orbit.current.pitch + (to.y - from.y) * speed.pitch, minPitch, maxPitch)
      lastTurn.current = performance.now()
    }
    const zoom = (factor: number) => {
      orbit.current.zoom = MathUtils.clamp(orbit.current.zoom * factor, minZoom, maxZoom)
    }
    const menu = (event: Event) => { if (rotate) event.preventDefault() }
    const down = (event: PointerEvent) => {
      const { pointerId, clientX: x, clientY: y } = event
      if (!touches.size) gesture = false
      if (event.pointerType === 'touch') {
        if (!touchEnabled) return
        touches.set(pointerId, { x, y })
        if (touches.size > 1) gesture = true
      } else if (rotate && (event.button === 2 || (primaryDrag && event.button === 0))) {
        mouse = { id: pointerId, x, y, primary: event.button === 0 }
        canvas.setPointerCapture(pointerId)
        canvas.style.cursor = 'grabbing'
      }
    }
    const move = (event: PointerEvent) => {
      const { pointerId, clientX: x, clientY: y } = event
      const next = { x, y }
      const last = touches.get(pointerId)
      if (last) {
        if (!gesture && distance(last, next) < 8) return
        const other = [...touches].find(([id]) => id !== pointerId)?.[1]
        if (other) zoom(Math.max(1, distance(last, other)) / Math.max(1, distance(next, other)))
        else if (rotate) turn(last, next)
        gesture = true
        touches.set(pointerId, next)
      } else if (mouse?.id === pointerId) {
        if (mouse.primary && !gesture && distance(mouse, next) < 5) return
        if (mouse.primary) gesture = true
        turn(mouse, next, mouseTurn)
        mouse.x = x
        mouse.y = y
      }
    }
    const clearMouse = () => {
      if (mouse) canvas.style.cursor = ''
      mouse = null
    }
    const end = (event: PointerEvent) => {
      touches.delete(event.pointerId)
      if (mouse?.id === event.pointerId) clearMouse()
    }
    const blur = () => {
      clearMouse()
      touches.clear()
      gesture = false
    }
    // Click bubbles to the scene's picking handlers. A camera gesture should never pick a tile.
    const click = (event: MouseEvent) => {
      if (gesture && event.detail > 0) event.stopPropagation()
    }
    const wheel = (event: WheelEvent) => {
      event.preventDefault()
      zoom(Math.exp(event.deltaY * 0.0012))
    }
    canvas.addEventListener('contextmenu', menu)
    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', end)
    canvas.addEventListener('pointercancel', end)
    canvas.addEventListener('lostpointercapture', end)
    canvas.addEventListener('click', click, true)
    canvas.addEventListener('wheel', wheel, { passive: false })
    window.addEventListener('blur', blur)
    return () => {
      canvas.removeEventListener('contextmenu', menu)
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', end)
      canvas.removeEventListener('pointercancel', end)
      canvas.removeEventListener('lostpointercapture', end)
      canvas.removeEventListener('click', click, true)
      canvas.removeEventListener('wheel', wheel)
      window.removeEventListener('blur', blur)
      blur()
    }
  }, [canvas, orbit, rotate, minPitch, maxPitch, minZoom, maxZoom, touchEnabled, mouseTurn, primaryDrag])
  return lastTurn
}
