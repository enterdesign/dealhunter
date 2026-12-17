import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const steel = 0x32383b,
  black = 0x191c20,
  wood = 0x76462c,
  brass = 0xcb9b49
// Bake each independently animated part with vertex colors for a single draw.
class Part {
  shapes: T.BufferGeometry[] = []
  add(g: T.BufferGeometry, color: number, x: number, y: number, z: number, rx = 0, rz = 0) {
    const geom = g.index ? g.toNonIndexed() : g
    geom.rotateX(rx).rotateZ(rz).translate(x, y, z)
    const rgb = new T.Color(color)
    const colors = new Float32Array(geom.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i)
    geom.setAttribute('color', new T.BufferAttribute(colors, 3))
    this.shapes.push(geom)
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, c: number, rx = 0, rz = 0) {
    this.add(new T.BoxGeometry(w, h, d), c, x, y, z, rx, rz)
  }
  round(x: number, y: number, z: number, w: number, h: number, d: number, c: number, rx = 0, rz = 0) {
    this.add(new T.SphereGeometry(1, 10, 7).scale(w, h, d), c, x, y, z, rx, rz)
  }
  tube(x: number, y: number, z: number, r: number, len: number, c: number) {
    this.add(new T.CylinderGeometry(r, r, len, 18), c, x, y, z, Math.PI / 2)
  }
  mesh(metal = false) {
    const mesh = new T.Mesh(
      mergeGeometries(this.shapes),
      new T.MeshStandardMaterial({
        vertexColors: true,
        metalness: metal ? 0.26 : 0,
        roughness: metal ? 0.44 : 0.9,
      }),
    )
    mesh.castShadow = true
    return mesh
  }
}

function walker(coat: number) {
  const skin = 0x93917d,
    stain = 0x492c29
  const body = new Part()
  body.round(0, 1.15, 0.06, 0.265, 0.4, 0.175, coat, 0.24)
  body.round(0, 1.37, 0.13, 0.32, 0.16, 0.17, coat)
  body.box(0, 1.22, 0.215, 0.105, 0.48, 0.034, 0x554843, 0.18)
  body.round(0, 1.57, 0.225, 0.129, 0.17, 0.134, skin, 0.18, 0.23)
  body.round(0, 1.66, 0.19, 0.132, 0.102, 0.135, 0x282728)
  body.round(0, 1.465, 0.32, 0.063, 0.042, 0.024, stain)
  for (const s of [-1, 1]) {
    body.round(s * 0.05, 1.575, 0.346, 0.042, 0.032, 0.014, 0x39312b)
    body.round(s * 0.05, 1.575, 0.36, 0.016, 0.009, 0.009, 0xffdd9d)
    body.box(s * 0.114, 1.37, 0.246, 0.074, 0.21, 0.045, 0x302e29, 0, -s * 0.44)
  }
  const group = new T.Group()
  group.add(body.mesh())
  for (const s of [-1, 1]) {
    const leg = new Part()
    leg.round(0, -0.214, 0, 0.117, 0.275, 0.127, 0x252a32)
    leg.round(0, -0.594, -0.025, 0.082, 0.241, 0.097, 0x353639, 0.12)
    leg.box(0, -0.79, 0.019, 0.167, 0.129, 0.296, 0x201e1c)
    const limb = leg.mesh()
    limb.position.set(s * 0.115, 0.865, 0)
    const arm = new Part()
    arm.round(0, -0.155, 0.02, 0.094, 0.245, 0.102, coat, -0.18)
    arm.round(0, -0.438, 0.122, 0.069, 0.19, 0.075, skin, -0.5)
    arm.round(0, -0.59, 0.23, 0.073, 0.105, 0.051, stain, -0.65)
    const hand = arm.mesh()
    hand.position.set(s * 0.27, 1.38, 0.13)
    group.add(limb, hand)
  }
  return group
}

export function hordeModels() {
  return [0x454738, 0x65443c, 0x384554].map(walker)
}
export function animate(model: T.Group, t: number, attacking: boolean) {
  for (let i = 0; i < 2; i++) {
    const stride = Math.sin(t + i * Math.PI)
    model.children[1 + i * 2].rotation.x = stride * 0.5
    model.children[2 + i * 2].rotation.x = (attacking ? -1.35 : -0.72) - stride * 0.32 + i * 0.24
  }
  model.children[0].rotation.z = 0.055 * Math.sin(t)
  model.position.y = Math.abs(Math.sin(t)) * 0.037
}

export function makeWeapon(index: number) {
  const m = new Part()
  m.round(0.046, -0.158, 0.23, 0.081, 0.083, 0.32, 0x303935, -0.4)
  m.round(0.018, -0.066, 0.015, 0.068, 0.084, 0.093, 0x221f1c)
  if (index === 0) {
    m.box(0, 0.14, 0, 0.033, 0.69, 0.041, wood, 0, -0.16)
    m.box(-0.058, 0.44, 0, 0.225, 0.12, 0.064, steel, 0, -0.16)
    m.box(-0.166, 0.429, 0, 0.042, 0.176, 0.045, 0xa3a5a0, 0, -0.16)
  } else if (index === 1) {
    m.box(0, -0.025, 0, 0.061, 0.16, 0.076, black, -0.17)
    m.box(0, 0.079, -0.069, 0.074, 0.073, 0.271, steel)
    for (const s of [-1, 1]) {
      m.box(s * 0.028, 0.124, 0.044, 0.014, 0.025, 0.026, black)
      for (let i = 0; i < 6; i++) m.box(s * 0.037, 0.079, 0.04 - i * 0.012, 0.004, 0.055, 0.005, black)
    }
    m.box(0, 0.119, -0.175, 0.012, 0.02, 0.02, brass)
  } else {
    m.round(-0.148, -0.135, -0.185, 0.075, 0.075, 0.28, 0x363931, 0.32, -0.32)
    m.round(-0.059, -0.074, -0.39, 0.071, 0.061, 0.109, 0x2a2520)
    if (index === 2) {
      m.box(0, 0, 0.02, 0.098, 0.141, 0.35, steel)
      m.tube(0, 0.052, -0.427, 0.039, 0.84, black)
      m.tube(0, -0.027, -0.433, 0.034, 0.7, steel)
      m.box(0, -0.036, -0.411, 0.114, 0.091, 0.282, wood)
      for (let i = 0; i < 8; i++) m.box(0, -0.036, -0.33 - 0.025 * i, 0.12, 0.094, 0.009, 0x402c23)
      m.box(0, 0.095, -0.8, 0.009, 0.014, 0.02, 0xff6532)
    } else {
      const r = [0.103, 0.126, 0.151][index - 3]
      const tint = [0x49543a, 0x864723, 0x424856][index - 3]
      m.tube(0, 0, -0.262, r, 0.938, tint)
      for (const z of [0.1, -0.17, -0.55, -0.71]) m.tube(0, 0, z, r + 0.009, 0.05, black)
      for (let i = 0; i < 3; i++) m.tube(0, 0, -0.61 - i * 0.023, r + 0.003, 0.013, brass)
      m.box(0, r + 0.04, -0.23, 0.035, 0.086, 0.04, steel)
      m.tube(0, r + 0.105, -0.24, 0.043, 0.19, black)
      m.tube(0, r + 0.105, -0.142, 0.034, 0.007, 0x52777d)
    }
  }
  return m.mesh(true)
}
