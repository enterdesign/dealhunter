import * as T from 'three'

export function canvas(width: number, height = width) {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  return c.getContext('2d')!
}

function texture(ctx: CanvasRenderingContext2D) {
  const tex = new T.CanvasTexture(ctx.canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function grain(ctx: CanvasRenderingContext2D, strength: number) {
  const frame = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height)
  for (let i = 0; i < frame.data.length; i += 4) {
    const n = strength * (Math.random() - 0.5)
    for (let k = 0; k < 3; k++) frame.data[i + k] += n
  }
  ctx.putImageData(frame, 0, 0)
}

export function facade(tone: string, variant: number) {
  const c = canvas(512, 320)
  c.fillStyle = tone
  c.fillRect(0, 0, 512, 320)
  if (variant % 2) {
    for (let y = 0; y < 320; y += 10) {
      for (let x = y % 20 ? -12 : 0; x < 512; x += 24) {
        c.fillStyle = 'rgba(40,22,18,' + Math.random() * 0.32 + ')'
        c.fillRect(x, y, 23, 9)
      }
    }
  }
  for (let n = 0; n < 350; n++) {
    c.fillStyle = 'rgba(30,26,20,.054)'
    c.fillRect(Math.random() * 512, Math.random() * 320, Math.random() * 12, Math.random() * 150)
  }
  for (const x of [44, 235, 422]) {
    const w = 104
    c.fillStyle = '#252622'
    c.fillRect(x - 9, 45, w + 18, 208)
    c.fillStyle = '#a5a193'
    c.fillRect(x - 5, 47, w + 10, 197)
    for (let i = 0; i < 2; i++) {
      const lit = Math.random() < 0.2
      const glass = c.createLinearGradient(0, 50, 0, 240)
      glass.addColorStop(0, lit ? '#ffcd85' : '#465259')
      glass.addColorStop(1, lit ? '#c37837' : '#10181c')
      c.fillStyle = glass
      c.fillRect(x + i * 53, 51, 48, 54)
      c.fillRect(x + i * 53, 111, 48, 127)
      c.fillStyle = '#10141544'
      c.fillRect(x + i * 53, 51, 13, 187)
    }
    c.fillStyle = '#534d44'
    c.fillRect(x - 15, 246, w + 30, 17)
    c.fillStyle = '#cdc4ac'
    c.fillRect(x - 15, 241, w + 30, 9)
  }
  c.fillStyle = '#332f29'
  c.fillRect(0, 0, 512, 9)
  c.fillStyle = '#c2b9a2'
  c.fillRect(0, 0, 512, 4)
  grain(c, 19)
  return texture(c)
}

export const roadsX = [-56, 0, 56],
  roadsZ = [-78, -24, 36, 86]

export function pavement() {
  const c = canvas(2048)
  c.fillStyle = '#333f34'
  c.fillRect(0, 0, 2048, 2048)
  c.translate(1024, 1024)
  c.scale(10, 10)
  const streets = (paint: (v: number) => void) => {
    roadsX.forEach(paint)
    c.save()
    c.rotate(Math.PI / 2)
    roadsZ.forEach(paint)
    c.restore()
  }
  streets((v) => {
    c.fillStyle = '#686767'
    c.fillRect(v - 8, -103, 16, 206)
    for (let i = -102; i < 103; i += 1) {
      c.fillStyle = '#393d3f'
      c.fillRect(v - 8, i, 16, 0.09)
    }
    for (const side of [-1, 1]) {
      c.fillStyle = '#98958b'
      c.fillRect(v + side * 5.2 - 0.15, -103, 0.3, 206)
    }
  })
  streets((v) => {
    c.fillStyle = '#414449'
    c.fillRect(v - 5, -103, 10, 206)
    c.fillStyle = '#292f35'
    for (const offset of [-4.9, 4.35]) c.fillRect(v + offset, -103, 0.55, 206)
    c.fillStyle = '#a1a094'
    for (let i = -103; i < 103; i += 6) c.fillRect(v - 0.07, i, 0.14, 2.4)
  })
  for (const x of roadsX)
    for (const z of roadsZ) {
      c.fillStyle = '#414449'
      c.fillRect(x - 5, z - 5, 10, 10)
      c.fillStyle = '#a3a39d'
      for (let a = -4; a <= 4; a++) c.fillRect(x + a - 0.28, z + 6, 0.56, 2.6)
    }
  for (let i = 0; i < 14000; i++) {
    c.fillStyle = Math.random() > 0.5 ? '#16192128' : '#95b0c318'
    c.fillRect(
      Math.random() * 204 - 102,
      Math.random() * 204 - 102,
      Math.random() * 3,
      0.04 + Math.random() * 0.22,
    )
  }
  grain(c, 29)
  return texture(c)
}

export function glow() {
  const c = canvas(128)
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, '#fff')
  g.addColorStop(0.24, '#ffffff70')
  g.addColorStop(1, '#ffffff00')
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
  return texture(c)
}

// Layered leaf sprays on crossed cutouts keep the silhouette detailed at street level.
export function foliage() {
  const c = canvas(512)
  for (let i = 0; i < 380; i++) {
    const a = i * 2.39
    const radius = 202 * Math.sqrt(Math.random())
    const x = 256 + Math.cos(a) * radius,
      y = 256 + Math.sin(a) * radius
    const light = 17 + Math.random() * 18 + (512 - y) * 0.036
    for (let j = 0; j < 90; j++) {
      const b = Math.random() * Math.PI * 2
      const d = Math.random() * 52
      c.fillStyle = 'hsl(' + (65 + Math.random() * 40) + ',24%,' + (light + Math.random() * 13) + '%)'
      c.beginPath()
      c.ellipse(x + d * Math.cos(b), y + d * Math.sin(b), 6, 2.4, b, 0, Math.PI * 2)
      c.fill()
    }
  }
  return texture(c)
}

export function wetStone() {
  const c = canvas(512)
  c.fillStyle = '#777'
  c.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 7000; i++) {
    c.fillStyle = Math.random() > 0.5 ? '#ffffff29' : '#00000029'
    c.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 40, Math.random() * 4)
  }
  grain(c, 95)
  const t = new T.CanvasTexture(c.canvas)
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.repeat.set(28, 28)
  return t
}

export function reflectionMap() {
  const c = canvas(128, 512)
  for (let y = 0; y < 512; y++) {
    const power = Math.sin((Math.PI * y) / 512) ** 2
    for (let n = 0; n < 9; n++) {
      const x = 64 + (Math.random() - 0.5) * (28 + Math.random() * 83)
      const alpha = power * Math.random() * (1 - Math.abs(x - 64) / 64)
      c.fillStyle = 'rgba(255,235,192,' + alpha + ')'
      c.fillRect(x - 9, y, Math.random() * 21, 1)
    }
  }
  return texture(c)
}
