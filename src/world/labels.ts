import { useEffect, useMemo } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'

export const fonts = {
  display: "'Bricolage Grotesque Variable', 'Arial Black', sans-serif",
  body: "'DM Sans Variable', system-ui, sans-serif",
  mono: "'JetBrains Mono Variable', ui-monospace, monospace",
}
export const ink = '#1b211d'
export const cream = '#fbf6e9'

export type Draw = (ctx: CanvasRenderingContext2D, width: number, height: number) => void

export function loadMonoFont() {
  return document.fonts.load(`600 24px ${fonts.mono}`).catch(() => undefined)
}

export function loadFonts({ mono = true } = {}) {
  const uiFonts: Promise<FontFace[] | undefined>[] = [
    document.fonts.load(`800 64px ${fonts.display}`),
    document.fonts.load(`600 32px ${fonts.body}`),
  ]
  if (mono) uiFonts.push(loadMonoFont())
  return Promise.all(uiFonts).catch(() => undefined)
}

export function canvasTexture(width: number, height: number, draw: Draw) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d')!, width, height)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

/** A canvas texture that is redrawn whenever `key` changes. */
export function useCanvasTexture(width: number, height: number, key: string, draw: Draw) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const texture = useMemo(() => canvasTexture(width, height, draw), [width, height, key])
  useEffect(() => () => texture.dispose(), [texture])
  return texture
}

export function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines = 3) {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const test = line ? `${line} ${word}` : word
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line)
      line = word
    } else line = test
  }
  if (line) lines.push(line)
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines)
    kept[maxLines - 1] = `${kept[maxLines - 1].replace(/\s+\S*$/, '')}…`
    return kept
  }
  return lines
}

export function pill(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string, stroke = ink, line = 6, shadow = 8) {
  ctx.fillStyle = stroke
  ctx.beginPath(); ctx.roundRect(x, y + shadow, w, h, h / 2); ctx.fill()
  ctx.fillStyle = fill
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill()
  ctx.lineWidth = line
  ctx.strokeStyle = stroke
  ctx.stroke()
}

export function dashedBox(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radius: number, label: string, size = 34) {
  ctx.save()
  ctx.setLineDash([18, 14])
  ctx.lineWidth = 5
  ctx.strokeStyle = '#b9b39d'
  ctx.fillStyle = '#efe9d7'
  ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.fill(); ctx.stroke()
  ctx.restore()
  ctx.fillStyle = '#9a9480'
  ctx.font = `700 ${size}px ${fonts.mono}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(label, x + w / 2, y + h / 2)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
}
