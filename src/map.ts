import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import { facade, foliage, wetStone, glow, pavement, roadsX, roadsZ } from './materials'
const V = T.Vector3
type Block = { parts: Piece[]; alive: number; collapsed: boolean }
export type Piece = {
  pos: T.Vector3
  half: T.Vector3
  body: R.RigidBody
  hp: number
  max: number
  visuals: { batch: T.InstancedMesh; index: number }[]
  block?: Block
  lamp?: T.Vector3
}
export class District {
  pieces = new Map<number, Piece>()
  lamps: Piece[] = []
  pools: T.Mesh[] = []
  private batches = new Map<string, T.InstancedMesh>()
  private walls = [0xa28c78, 0x966659, 0xb7af98, 0x926c55].map((col, i) => facade('#' + col.toString(16), i))
  private box = new T.BoxGeometry()
  private crown = new T.PlaneGeometry()
  private leaves = foliage()
  private cylinder = new T.CylinderGeometry(0.5, 0.55, 1, 9)
  private halo = glow()
  private solids = new Uint8Array(201 * 201)
  private distances = new Int32Array(201 * 201)
  private queue = new Int32Array(201 * 201)
  private dirty = true
  private target = -1
  constructor(
    private scene: T.Scene,
    private world: R.World,
  ) {
    const floor = new T.Mesh(
      new T.PlaneGeometry(204.8, 204.8),
      new T.MeshStandardMaterial({ map: pavement(), roughness: 0.27, bumpMap: wetStone(), bumpScale: 0.044 }),
    )
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    scene.add(floor)
    world.createCollider(R.ColliderDesc.cuboid(110, 0.25, 110).setTranslation(0, -0.25, 0))
    for (const s of [-1, 1]) {
      world.createCollider(R.ColliderDesc.cuboid(1, 20, 105).setTranslation(s * 101, 10, 0))
      world.createCollider(R.ColliderDesc.cuboid(105, 20, 1).setTranslation(0, 10, s * 101))
    }
    for (const x of [-84, -28, 28, 84]) {
      for (const z of [-51, 6, 61]) {
        for (const side of [-1, 1]) {
          this.building(x + side * 13, z - 8)
          this.building(x + side * 13, z + 10)
          for (let i = -1; i <= 1; i++) this.fence(x + i * 4, z + side * 17)
          this.car(x + side * 22.2, z + side * 11)
          for (const d of [-6, 0, 6]) this.tree(x + d, z + side * 21)
        }
      }
    }
    for (const x of roadsX) {
      for (let z = -91; z < 99; z += 12) {
        if (roadsZ.some((r) => Math.abs(r - z) < 8)) continue
        this.tree(x - 6.7, z)
        this.lamp(x + 5.9, z)
        this.bin(x - 5.8, z + 2)
      }
    }
    for (const z of roadsZ) {
      for (const x of [-81, -36, -18, 15, 37, 80]) {
        this.lamp(x, z - 5.9)
        this.tree(x, z + 6)
      }
    }
    this.sign()
    this.skyline()
    for (const batch of this.batches.values()) {
      batch.computeBoundingSphere()
      scene.add(batch)
    }
  }
  private piece(x: number, y: number, z: number, w: number, h: number, d: number, hp: number) {
    const body = this.world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x, y, z))
    const col = this.world.createCollider(R.ColliderDesc.cuboid(w / 2, h / 2, d / 2), body)
    const p: Piece = { pos: new V(x, y, z), half: new V(w / 2, h / 2, d / 2), hp, max: hp, body, visuals: [] }
    this.pieces.set(col.handle, p)
    return p
  }
  private draw(
    p: Piece,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    shape: T.BufferGeometry = this.box,
    map?: T.Texture,
    lit = false,
    angle = 0,
  ) {
    const key = shape.uuid + (map?.uuid || '') + lit
    let batch = this.batches.get(key)
    if (!batch) {
      const mat =
        shape === this.crown
          ? new T.MeshStandardMaterial({
              map: this.leaves,
              alphaTest: 0.49,
              side: T.DoubleSide,
              roughness: 0.94,
            })
          : lit
            ? new T.MeshBasicMaterial()
            : new T.MeshStandardMaterial({ map: map || null, roughness: 0.84 })
      batch = new T.InstancedMesh(shape, mat, shape === this.box && !map ? 8192 : 2048)
      batch.count = 0
      batch.castShadow = !lit
      batch.receiveShadow = true
      this.batches.set(key, batch)
    }
    const index = batch.count++
    batch.setMatrixAt(
      index,
      new T.Matrix4()
        .makeRotationY(angle)
        .scale(new V(w, h, d))
        .setPosition(x, y, z),
    )
    batch.setColorAt(index, new T.Color(color))
    p.visuals.push({ batch, index })
  }
  private building(x: number, z: number) {
    const block: Block = { parts: [], alive: 0, collapsed: false }
    const levels = Math.random() < 0.5 ? 3 : 4
    const map = this.walls[Math.floor(Math.random() * this.walls.length)]
    for (let i = 0; i < levels; i++)
      for (let j = -1; j <= 1; j++) {
        const y = 1.65 + i * 3.3,
          cz = z + 5.6 * j
        const p = this.piece(x, y, cz, 11.8, 3.3, 5.6, 130)
        p.block = block
        block.parts.push(p)
        block.alive++
        this.draw(p, x, y, cz, 11.8, 3.3, 5.6, 0xffffff, this.box, map)
        if (!i) {
          this.draw(p, x, 0.28, cz, 11.96, 0.56, 5.62, 0x4b4842)
          if (!j)
            for (const side of [-1, 1]) {
              this.draw(p, x + side * 5.96, 1.26, z, 0.16, 2.52, 1.8, 0x2d2726)
              this.draw(p, x + side * 6.05, 1.72, z, 0.05, 1.28, 1.5, 0x141c22)
              this.draw(p, x + side * 6.09, 1.26, z, 0.04, 2.53, 0.08, 0x483c30)
              this.draw(p, x + side * 6.28, 2.64, z, 0.92, 0.16, 2.47, 0x504d47)
            }
        }
        if (i === levels - 1) this.draw(p, x, y + 1.71, cz, 12.35, 0.27, 5.64, 0x36383a)
        else if (i && j === 1) {
          this.draw(p, x, y - 1.54, cz, 13.4, 0.15, 4, 0x777770)
          for (const s of [-1, 1]) {
            this.draw(p, x + s * 6.65, y - 0.44, cz, 0.08, 0.08, 4, 0x393e3d)
            for (let bar = -6; bar <= 6; bar++)
              this.draw(p, x + s * 6.65, y - 0.96, cz + bar * 0.32, 0.04, 1.09, 0.04, 0x393e3d)
          }
        }
      }
  }
  private fence(x: number, z: number) {
    const p = this.piece(x, 0.82, z, 4, 1.64, 0.18, 44)
    for (let i = 0; i < 12; i++)
      this.draw(p, x - 1.88 + i * 0.33, 0.82, z, 0.27, 1.62 + Math.random() * 0.1, 0.13, 0x725743)
    for (const y of [0.35, 1.3]) this.draw(p, x, y, z, 4, 0.12, 0.19, 0x51412e)
  }
  private tree(x: number, z: number) {
    const p = this.piece(x, 2, z, 0.66, 4, 0.66, 62)
    this.draw(p, x, 2.25, z, 0.55, 4.5, 0.55, 0x493b31, this.cylinder)
    for (let i = 0; i < 10; i++) {
      const f = i * 2.39
      const radius = i < 8 ? 1.31 : 0.33
      this.draw(
        p,
        x + Math.sin(f) * radius,
        4.75 + i * 0.27,
        z + Math.cos(f) * radius,
        3.8,
        4,
        1,
        [0x60735a, 0x6d7851, 0x4d623e][i % 3],
        this.crown,
        this.leaves,
        false,
        f,
      )
    }
  }
  private bin(x: number, z: number) {
    const p = this.piece(x, 0.55, z, 0.85, 1.1, 0.9, 28)
    this.draw(p, x, 0.53, z, 0.78, 1, 0.84, 0x305047)
    this.draw(p, x, 1.03, z, 0.87, 0.12, 0.93, 0x18272a)
  }
  private car(x: number, z: number) {
    const p = this.piece(x, 0.77, z, 1.85, 1.54, 4.4, 88)
    const color = Math.random() < 0.5 ? 0x703931 : 0x56646c
    this.draw(p, x, 0.66, z, 1.84, 0.77, 4.4, color)
    this.draw(p, x, 1.23, z + 0.18, 1.64, 0.57, 2.48, 0x162329)
    this.draw(p, x, 1.55, z + 0.18, 1.68, 0.1, 2.55, color)
    this.draw(p, x, 0.65, z, 2, 0.14, 4.51, 0x212325)
    this.draw(p, x, 0.76, z, 0.51, 0.13, 4.54, 0xccc6a4)
    for (const s of [-1, 1]) {
      this.draw(p, x + s * 0.84, 1.25, z + 0.15, 0.05, 0.6, 0.14, color)
      for (const d of [-1, 1]) {
        this.draw(p, x + s * 0.87, 0.35, z + 1.33 * d, 0.22, 0.71, 0.73, 0x16181a)
        this.draw(p, x + s * 0.99, 0.35, z + 1.33 * d, 0.04, 0.32, 0.32, 0x555656)
        this.draw(p, x + s * 0.78, 1.24, z + 0.18 + d * 1.22, 0.09, 0.55, 0.09, color)
        this.draw(p, x + s * 0.61, 0.75, z + d * 2.2, 0.43, 0.22, 0.08, d > 0 ? 0x96281d : 0xddd2b0)
      }
    }
  }
  private lamp(x: number, z: number) {
    const p = this.piece(x, 3, z, 0.29, 6, 0.29, 42)
    this.draw(p, x, 3, z, 0.17, 6, 0.17, 0x272d32, this.cylinder)
    this.draw(p, x, 6, z, 0.82, 0.22, 0.82, 0x303334, this.cylinder)
    this.draw(p, x, 5.8, z, 0.6, 0.24, 0.6, 0xffdb94, this.cylinder, undefined, true)
    p.lamp = new V(x, 5.57, z)
    this.lamps.push(p)
    const pool = new T.Mesh(
      new T.PlaneGeometry(15, 15),
      new T.MeshBasicMaterial({
        map: this.halo,
        color: 0xff9b46,
        transparent: true,
        opacity: 0.43,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    )
    pool.position.set(x, 0.023, z)
    pool.rotation.x = -Math.PI / 2
    const bulb = new T.Sprite(
      new T.SpriteMaterial({
        map: this.halo,
        color: 0xff8a30,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    )
    bulb.scale.setScalar(4)
    bulb.position.set(x, 5.74, z)
    pool.add(bulb)
    pool.worldToLocal(bulb.position)
    this.pools.push(pool)
    this.scene.add(pool)
  }
  private skyline() {
    // Scenery beyond the physics boundary gives the streets a distant vanishing point.
    const windows = this.walls[0].clone()
    windows.wrapS = windows.wrapT = T.RepeatWrapping
    windows.repeat.set(3, 5)
    const blocks = new T.InstancedMesh(
      this.box,
      new T.MeshStandardMaterial({ map: windows, color: 0x817e78 }),
      56,
    )
    let id = 0
    for (const side of [-1, 1])
      for (let i = 0; i < 14; i++) {
        const height = 10 + Math.random() * 12
        const offset = side * (114 + Math.random() * 6)
        const along = -109 + i * 17
        blocks.setMatrixAt(
          id++,
          new T.Matrix4().makeScale(15, height, 16).setPosition(offset, height / 2, along),
        )
        blocks.setMatrixAt(
          id++,
          new T.Matrix4().makeScale(16, height, 15).setPosition(along, height / 2, offset),
        )
      }
    this.scene.add(blocks)
  }
  private sign() {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 144
    const g = c.getContext('2d')!
    g.fillStyle = '#1351a1'
    g.fillRect(0, 0, 512, 144)
    g.fillStyle = '#da3935'
    g.fillRect(0, 110, 512, 34)
    g.fillStyle = 'white'
    g.font = 'bold 80px sans-serif'
    g.fillText('Wapienna', 18, 83)
    g.font = 'bold 28px sans-serif'
    g.fillText('KOZINY', 18, 138)
    const tex = new T.CanvasTexture(c)
    tex.colorSpace = T.SRGBColorSpace
    const p = this.piece(-5.4, 1.65, 7, 0.2, 3.3, 0.2, 36)
    this.draw(p, -5.4, 1.6, 7, 0.1, 3.2, 0.1, 0x777777)
    this.draw(p, -5.4, 3.14, 7.12, 2.8, 0.79, 0.09, 0xffffff, this.box, tex)
    const entrance = [...this.pieces.values()].find(
      (part) => part.pos.x === 15 && part.pos.z === 16 && part.pos.y < 2,
    )
    if (entrance) {
      const plaque = document.createElement('canvas')
      plaque.width = plaque.height = 128
      const ctx = plaque.getContext('2d')!
      ctx.fillStyle = '#1351a1'
      ctx.fillRect(0, 0, 128, 128)
      ctx.fillStyle = '#fff'
      ctx.font = 'bold 88px sans-serif'
      ctx.fillText('16', 13, 86)
      ctx.font = 'bold 17px sans-serif'
      ctx.fillText('WAPIENNA', 17, 115)
      const number = new T.CanvasTexture(plaque)
      number.colorSpace = T.SRGBColorSpace
      this.draw(entrance, 9.04, 2.1, 17.4, 0.09, 0.69, 0.69, 0xffffff, this.box, number)
    }
  }
  damage(p: Piece, amount: number, removed: (part: Piece, collapse: boolean) => void) {
    if (p.hp <= 0) return
    p.hp -= amount
    if (p.hp > 0) {
      for (const { batch, index } of p.visuals) {
        batch.setColorAt(index, new T.Color(0x736359))
        batch.instanceColor!.needsUpdate = true
      }
      return
    }
    const b = p.block
    this.remove(p)
    if (!b) {
      removed(p, false)
      return
    }
    const collapse = --b.alive <= b.parts.length * 0.5 || b.parts.every((q) => q.pos.y > 2 || q.hp <= 0)
    removed(p, collapse)
    if (collapse && !b.collapsed) {
      b.collapsed = true
      for (const q of b.parts)
        if (q.hp > 0) {
          this.remove(q)
          removed(q, false)
        }
    }
  }
  private remove(p: Piece) {
    p.hp = 0
    for (const { batch, index } of p.visuals) {
      batch.setMatrixAt(index, new T.Matrix4().makeScale(0, 0, 0))
      batch.instanceMatrix.needsUpdate = true
    }
    if (p.lamp) this.pools[this.lamps.indexOf(p)].visible = false
    this.pieces.delete(p.body.collider(0).handle)
    this.world.removeRigidBody(p.body)
    this.dirty = true
  }
  // One flood fill shared across the horde. Expand obstacles by the walker radius.
  route(player: T.Vector3) {
    const goal = this.index(player)
    if (!this.dirty && this.target === goal) return
    if (this.dirty) {
      this.solids.fill(0)
      for (const p of this.pieces.values()) {
        if (p.pos.y - p.half.y > 1.8) continue
        const dx = p.half.x + 0.42,
          dz = p.half.z + 0.42
        for (let z = Math.ceil(p.pos.z - dz); z <= p.pos.z + dz; z++) {
          for (let x = Math.max(-100, Math.ceil(p.pos.x - dx)); x <= Math.min(100, p.pos.x + dx); x++)
            this.solids[x + 100 + (z + 100) * 201] = 1
        }
      }
    }
    this.dirty = false
    this.target = goal
    this.distances.fill(-1)
    this.distances[goal] = 0
    this.queue[0] = goal
    let count = 1
    for (let i = 0; i < count; i++) {
      const k = this.queue[i]
      for (const next of [k - 1, k + 1, k - 201, k + 201]) {
        if (next % 201 < 1 || next % 201 > 199 || this.solids[next] || this.distances[next] !== -1) continue
        this.distances[next] = this.distances[k] + 1
        this.queue[count++] = next
      }
    }
  }
  private index(v: T.Vector3) {
    return Math.round(v.x) + 100 + (Math.round(v.z) + 100) * 201
  }
  reachable(v: T.Vector3) {
    return this.distances[this.index(v)] > 0
  }
  steer(pos: T.Vector3, target: T.Vector3) {
    const k = this.index(pos)
    let best = Infinity,
      dir = target.clone().sub(pos).setY(0)
    if (this.distances[k] < 2 && this.distances[k] >= 0) return dir.normalize()
    for (const dx of [-1, 0, 1])
      for (const dz of [-1, 0, 1]) {
        const n = k + dx + dz * 201
        if (this.distances[n] < 0 || this.solids[k + dx] || this.solids[k + dz * 201]) continue
        const x = Math.round(pos.x) + dx,
          z = Math.round(pos.z) + dz
        const cost = this.distances[n] + 0.002 * ((x - target.x) ** 2 + (z - target.z) ** 2)
        if (cost < best) {
          best = cost
          dir.set(x - pos.x, 0, z - pos.z)
        }
      }
    return dir.normalize()
  }
}
