import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import { District, type Piece } from './map'
import { makeWeapon, hordeModels, animate } from './models'
import { Sound } from './audio'
import { Evening } from './weather'
import { glow } from './materials'

export const ready = R.init()
const V = T.Vector3
const $ = (id: string) => document.getElementById(id)!
const step = 1 / 60
const profile = [
  { name: 'Hatchet', clip: 0, stock: 0, cycle: 0.48, reload: 0, damage: 58, speed: 0, radius: 0 },
  {
    name: 'Viper · Pistol',
    clip: 12,
    stock: 120,
    cycle: 0.21,
    reload: 1.26,
    damage: 49,
    speed: 0,
    radius: 0,
  },
  { name: 'Bison · Shotgun', clip: 6, stock: 54, cycle: 0.8, reload: 2.1, damage: 26, speed: 0, radius: 0 },
  { name: 'Lance · Rocket', clip: 3, stock: 21, cycle: 0.68, reload: 2.1, damage: 190, speed: 58, radius: 5 },
  {
    name: 'Arc · Mortar',
    clip: 4,
    stock: 24,
    cycle: 0.61,
    reload: 2.65,
    damage: 172,
    speed: 23,
    radius: 6.7,
  },
  {
    name: 'Goliath · Heavy',
    clip: 1,
    stock: 10,
    cycle: 1,
    reload: 3.3,
    damage: 275,
    speed: 14,
    radius: 10.5,
  },
]
type Zombie = {
  mesh: T.Group
  body: R.RigidBody
  hp: number
  bite: number
  gait: number
  speed: number
  voice: number
}
type Projectile = { mesh: T.Mesh; body: R.RigidBody; slot: number; age: number }
type Fragment = { mesh: T.Mesh; body: R.RigidBody; life: number; sounded: boolean }
type Puff = { sprite: T.Sprite; age: number; size: number; life: number; velocity: T.Vector3 }

export class Game {
  audio = new Sound()
  keys = new Set<string>()
  trigger = false
  slot = 1
  running = false
  dead = false
  private scene = new T.Scene()
  private view = new T.Scene()
  private camera = new T.PerspectiveCamera(73, 1, 0.047, 240)
  private hands = new T.PerspectiveCamera(63, 1, 0.025, 5)
  private renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  private world = new R.World({ x: 0, y: -16, z: 0 })
  private controller = this.world.createCharacterController(0.018)
  private player = this.world.createRigidBody(
    R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 0.92, 17),
  )
  private capsule = this.world.createCollider(R.ColliderDesc.capsule(0.54, 0.35), this.player)
  private map = new District(this.scene, this.world)
  private sky: Evening
  private weapons = profile.map((_, i) => makeWeapon(i))
  private clips = profile.map((p) => p.clip)
  private reserve = profile.map((p) => p.stock)
  private zombies = new Map<number, Zombie>()
  private models = hordeModels()
  private shots: Projectile[] = []
  private chunks: Fragment[] = []
  private clouds: Puff[] = []
  private fragment = new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial({ color: 0x736359 }))
  private projectile = new T.Mesh(new T.SphereGeometry(0.14), new T.MeshBasicMaterial({ color: 0xffae38 }))
  private halo = glow()
  private flare = new T.PointLight(0xff8a32, 0, 16)
  private muzzle = new T.PointLight(0xffcb71, 0, 1.8)
  private cooldown = 0
  private reloading = 0
  private kick = 0
  private damageFlash = 0
  private marker = 0
  private message = 0
  private hp = 100
  private score = 0
  private clock = 0
  private nextWave = 12
  private wave = 1
  private velocityY = 0
  private grounded = true
  private walk = 0
  private yaw = 0
  private pitch = 0
  private previous = 0
  private accumulator = 0
  private frameId = 0
  private frameCount = 0
  private fpsClock = 0
  private pos = new V(0, 0.92, 17)
  private aim = new V(0, 0, -1)

  constructor(
    private quality: number,
    weather: number,
    private menu: (state: 'paused' | 'over') => void,
  ) {
    this.world.timestep = step
    this.renderer.autoClear = false
    this.renderer.shadowMap.enabled = quality > 0
    this.renderer.shadowMap.type = T.PCFShadowMap
    this.resize()
    $('view').replaceChildren(this.renderer.domElement)
    this.sky = new Evening(this.scene, quality, weather)
    this.audio.rain.gain.value = [0, 0.052, 0.095][weather]
    this.camera.position.set(0, 1.65, 17)
    this.scene.add(this.flare)
    this.view.add(new T.HemisphereLight(0xbad7eb, 0x8293a4, 1.55), this.muzzle)
    const rim = new T.DirectionalLight(0xffbe80, 2.1)
    rim.position.set(-1, 2, -1)
    this.view.add(rim, ...this.weapons)
    this.muzzle.position.set(0.19, -0.1, -0.84)
    this.controller.enableSnapToGround(0.15)
    this.controller.enableAutostep(0.24, 0.18, false)
    this.map.route(this.pos)
    this.spawn(new V(0, 0, 2))
    this.spawn(new V(-3, 0, -5))
    this.world.step()
    this.switch(1)
    $('notice').textContent = ''
    this.hud()
  }
  resize() {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, [0.72, 1, 1.5][this.quality]))
    this.renderer.setSize(innerWidth, innerHeight)
    for (const c of [this.camera, this.hands]) {
      c.aspect = innerWidth / innerHeight
      c.updateProjectionMatrix()
    }
  }
  resume() {
    this.running = true
    this.previous = performance.now()
    this.frameId = requestAnimationFrame(this.frame)
  }
  pause() {
    if (!this.running) return
    this.running = false
    this.keys.clear()
    this.trigger = false
    cancelAnimationFrame(this.frameId)
    void this.audio.ctx.suspend()
    this.menu(this.dead ? 'over' : 'paused')
  }
  dispose() {
    cancelAnimationFrame(this.frameId)
    this.running = false
    this.world.free()
    this.halo.dispose()
    this.sky.dispose()
    void this.audio.ctx.close()
    const resources = new Set<{ dispose: () => void }>()
    for (const root of [this.scene, this.view, ...this.models, this.fragment, this.projectile]) {
      root.traverse((obj) => {
        if (obj instanceof T.Mesh || obj instanceof T.Sprite || obj instanceof T.LineSegments) {
          resources.add(obj.geometry)
          resources.add(obj.material)
          if (obj.material.map) resources.add(obj.material.map)
          if (obj instanceof T.InstancedMesh) resources.add(obj)
        }
      })
    }
    resources.forEach((r) => r.dispose())
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
  look(dx: number, dy: number) {
    this.yaw -= dx * 0.0023
    this.pitch = T.MathUtils.clamp(this.pitch - dy * 0.0023, -1.49, 1.49)
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ')
    this.camera.getWorldDirection(this.aim)
  }
  key(code: string) {
    this.keys.add(code)
    if (code === 'Space' && this.grounded) {
      this.velocityY = 6.4
      this.grounded = false
    }
    if (code === 'KeyR') this.reload()
    if (/^Digit[1-6]$/.test(code)) this.switch(Number(code.at(-1)) - 1)
  }
  switch(slot: number) {
    this.slot = slot
    this.reloading = 0
    this.kick = 0
    this.weapons.forEach((m, i) => (m.visible = i === slot))
    this.hud()
  }
  private reload() {
    if (!this.reloading && this.reserve[this.slot] && this.clips[this.slot] < profile[this.slot].clip) {
      this.reloading = profile[this.slot].reload
      this.audio.play('reload', this.pos)
    }
  }
  fire() {
    this.trigger = true
    if (this.reloading || this.cooldown > 0) return
    const slot = this.slot,
      gun = profile[slot]
    if (slot && !this.clips[slot]) {
      this.reload()
      if (!this.reserve[slot]) this.notify('Empty · switch weapon')
      return
    }
    if (slot) this.clips[slot]--
    this.cooldown = gun.cycle
    this.kick = 1
    const eye = this.camera.position.clone()
    this.audio.play(slot === 0 ? 'swing' : slot === 1 ? 'shot' : 'boom', eye)
    if (slot) {
      this.muzzle.intensity = 2.2
      this.flare.position.copy(eye).addScaledVector(this.aim, 1.3)
      this.flare.intensity = 12
    }
    if (slot < 3) {
      for (let i = 0; i < (slot === 2 ? 10 : 1); i++) {
        const d = this.aim.clone()
        if (i) d.addScaledVector(new V().randomDirection(), Math.random() * 0.094).normalize()
        const hit = this.cast(eye, d, slot === 0 ? 2.45 : 104)
        if (!hit) continue
        const point = eye.clone().addScaledVector(d, hit.timeOfImpact)
        const z = this.zombies.get(hit.collider.handle)
        const p = this.map.pieces.get(hit.collider.handle)
        if (z) this.wound(z, gun.damage * (point.y > 1.46 ? 2 : 1))
        if (p) this.damage(p, gun.damage * (slot === 0 ? 0.85 : 0.48))
        this.puff(point, 0.42, 0.25, z ? 0x932e19 : 0xb8a387)
        if (i === 0) this.audio.play('impact', point)
      }
    } else {
      const speed = this.aim.clone().multiplyScalar(gun.speed)
      if (slot === 4) speed.y += 4
      const body = this.world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(eye.x, eye.y, eye.z)
          .setGravityScale(slot === 4 ? 1 : 0)
          .setLinvel(speed.x, speed.y, speed.z)
          .setAdditionalMass(1),
      )
      const mesh = this.projectile.clone()
      mesh.position.copy(eye)
      this.scene.add(mesh)
      this.shots.push({ body, mesh, slot, age: 0 })
    }
    this.hud()
  }
  private cast(origin: T.Vector3, dir: T.Vector3, distance: number) {
    return this.world.castRay(
      new R.Ray(origin, dir),
      distance,
      true,
      R.QueryFilterFlags.EXCLUDE_DYNAMIC,
      undefined,
      this.capsule,
    )
  }
  private advanceShots() {
    this.shots = this.shots.filter((s) => {
      const end = new V().copy(s.body.translation())
      const delta = end.clone().sub(s.mesh.position)
      const length = delta.length()
      // Sweep the whole fixed-step segment so a fast rocket cannot cross a thin fence.
      const hit = this.cast(s.mesh.position, delta.normalize(), length)
      s.age += step
      if (hit || s.age > 6) {
        if (hit) end.copy(s.mesh.position).addScaledVector(delta, hit.timeOfImpact)
        this.explode(end, s.slot)
        this.scene.remove(s.mesh)
        this.world.removeRigidBody(s.body)
        return false
      }
      s.mesh.position.copy(end)
      if (Math.floor(s.age * 60) % 3 === 0) this.puff(end, 0.54, 0.42, 0x888684)
      return true
    })
  }
  private explode(center: T.Vector3, slot: number) {
    const gun = profile[slot]
    this.audio.play('blast', center)
    this.flare.position.copy(center).y += 1
    this.flare.intensity = 540
    this.kick = Math.max(this.kick, Math.min(1, 9 / center.distanceTo(this.pos)))
    for (let i = 0; i < 20; i++) {
      const v = new V().randomDirection().multiplyScalar(gun.radius * 0.52)
      v.y = Math.abs(v.y) + 0.9
      this.puff(center, gun.radius * (i < 9 ? 1.35 : 1), i < 9 ? 0.52 : 1.65, i < 9 ? 0xff731a : 0x504f4c, v)
    }
    const falloff = (d: number) => Math.max(0, 1 - d / gun.radius)
    this.hurt(60 * falloff(this.pos.distanceTo(center)))
    for (const z of this.zombies.values()) {
      this.wound(z, gun.damage * falloff(z.mesh.position.clone().setY(0.9).distanceTo(center)))
    }
    for (const p of this.map.pieces.values()) {
      const d = center.clone().sub(p.pos)
      d.set(Math.abs(d.x), Math.abs(d.y), Math.abs(d.z)).sub(p.half).max(new V())
      if (d.length() < gun.radius) this.damage(p, gun.damage * falloff(d.length()))
    }
  }
  private damage(p: Piece, n: number) {
    this.map.damage(p, n, (part, collapse) => {
      this.score += part.block ? 15 : 35
      if (collapse) {
        this.score += 500
        this.notify('Building down  +500')
        this.audio.play('blast', part.pos)
      }
      this.marker = 0.13
      this.puff(part.pos, part.block ? 10 : 3, 2, 0x988875)
      for (let i = 0; i < (part.block ? 6 : 3); i++) this.fragmentFrom(part)
    })
  }
  private fragmentFrom(part: Piece) {
    const limit = [24, 52, 88][this.quality]
    if (this.chunks.length >= limit) this.drop(this.chunks.shift()!)
    const r = (0.12 + Math.random() * 0.3) * (part.block ? 1.4 : 0.75)
    const pos = part.pos.clone().add(new V().randomDirection().multiply(part.half))
    pos.y = Math.max(r, pos.y)
    const body = this.world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(pos.x, pos.y, pos.z)
        .setLinvel(Math.random() * 9 - 4.5, Math.random() * 6 + 2, Math.random() * 9 - 4.5)
        .setAngvel(new V().randomDirection().multiplyScalar(5)),
    )
    this.world.createCollider(R.ColliderDesc.cuboid(r, r * 0.6, r * 0.81).setRestitution(0.22), body)
    const mesh = this.fragment.clone()
    mesh.position.copy(pos)
    mesh.scale.set(2 * r, 1.2 * r, 1.62 * r)
    this.scene.add(mesh)
    this.chunks.push({ mesh, body, life: 5 + Math.random() * 2, sounded: false })
  }
  private drop(f: Fragment) {
    this.world.removeRigidBody(f.body)
    this.scene.remove(f.mesh)
  }
  private puff(pos: T.Vector3, size: number, life: number, color: number, velocity = new V(0, 1, 0)) {
    if (this.clouds.length >= 110) {
      const old = this.clouds.shift()!
      old.sprite.material.dispose()
      this.scene.remove(old.sprite)
    }
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: this.halo,
        color,
        depthWrite: false,
        transparent: true,
        blending: color === 0xff731a ? T.AdditiveBlending : T.NormalBlending,
      }),
    )
    sprite.position.copy(pos)
    this.scene.add(sprite)
    this.clouds.push({ sprite, age: 0, size, life, velocity })
  }
  private wound(z: Zombie, amount: number) {
    if (amount <= 0 || z.hp <= 0) return
    this.marker = 0.16
    z.hp -= amount
    if (z.hp > 0) return
    this.score += 100
    this.zombies.delete(z.body.collider(0).handle)
    this.world.removeRigidBody(z.body)
    this.scene.remove(z.mesh)
    this.puff(z.mesh.position, 2, 0.65, 0x633f36)
  }
  private hurt(amount: number) {
    if (amount < 1) return
    this.hp = Math.max(0, this.hp - Math.ceil(amount))
    this.damageFlash = 0.84
    this.audio.play('hurt', this.pos)
    this.dead = this.hp === 0
  }
  private spawn(pos: T.Vector3) {
    const mesh = this.models[Math.floor(Math.random() * 3)].clone()
    mesh.position.copy(pos)
    this.scene.add(mesh)
    const body = this.world.createRigidBody(
      R.RigidBodyDesc.kinematicPositionBased().setTranslation(pos.x, 0.89, pos.z),
    )
    const col = this.world.createCollider(R.ColliderDesc.capsule(0.56, 0.33), body)
    this.zombies.set(col.handle, {
      body,
      mesh,
      hp: 94,
      bite: 0,
      gait: 0,
      speed: 1.35 + Math.random() * 0.55 + Math.min(this.wave * 0.06, 0.95),
      voice: Math.random() * 4,
    })
  }
  private reinforce() {
    this.wave++
    this.nextWave += 12
    const forward = this.aim.clone().setY(0).normalize()
    for (let i = 0; i < this.wave && this.zombies.size < 80; i++) {
      for (let j = 0; j < 55; j++) {
        const a = Math.random() * Math.PI * 2
        const offset = new V(Math.cos(a), 0, Math.sin(a))
        if (j < 36 && offset.dot(forward) > 0.12) continue
        const candidate = offset
          .multiplyScalar(16 + Math.random() * 18)
          .add(this.pos)
          .setY(0)
          .round()
        if (Math.max(Math.abs(candidate.x), Math.abs(candidate.z)) > 97 || !this.map.reachable(candidate))
          continue
        this.spawn(candidate)
        break
      }
    }
    this.notify('Wave ' + this.wave)
  }
  private pursue() {
    this.map.route(this.pos)
    if (this.clock >= this.nextWave) this.reinforce()
    for (const z of this.zombies.values()) {
      const p = z.mesh.position
      const dist = p.distanceTo(this.pos)
      z.bite -= step
      z.voice -= step
      if (z.voice <= 0) {
        if (dist < 24) this.audio.play('groan', p)
        z.voice = 3 + Math.random() * 5
      }
      const toward = this.pos.clone().sub(p).setY(0).normalize()
      const clear =
        dist < 15 &&
        !this.world.castRay(
          new R.Ray(new V(p.x, 0.91, p.z), toward),
          dist - 0.45,
          true,
          R.QueryFilterFlags.ONLY_FIXED,
        )
      const dir = clear ? toward : this.map.steer(p, this.pos)
      z.mesh.rotation.y = Math.atan2(dir.x, dir.z)
      const attacking = clear && dist < 1.78 && this.pos.y < 2
      if (attacking && z.bite <= 0) {
        this.hurt(12)
        z.bite = 1.08
      }
      if (!attacking) {
        const prev = z.gait
        z.gait += step * z.speed * 4
        if (dist < 14 && Math.floor(prev / Math.PI) !== Math.floor(z.gait / Math.PI))
          this.audio.play('step', p)
        // Local separation prevents a single-file horde from occupying one point.
        for (const other of this.zombies.values()) {
          if (other === z) continue
          const dx = p.x - other.mesh.position.x,
            dz = p.z - other.mesh.position.z
          const gap = Math.hypot(dx, dz)
          if (gap < 0.82 && gap > 0) {
            dir.x += (dx / gap) * (0.82 - gap) * 2
            dir.z += (dz / gap) * (0.82 - gap) * 2
          }
        }
        const move = dir.clampLength(0, 1).multiplyScalar(step * z.speed)
        this.controller.computeColliderMovement(z.body.collider(0), move, R.QueryFilterFlags.ONLY_FIXED)
        const delta = this.controller.computedMovement()
        p.x += delta.x
        p.z += delta.z
        z.body.setNextKinematicTranslation({ x: p.x, y: 0.89, z: p.z })
      }
      animate(z.mesh, z.gait, attacking)
    }
  }
  private walkPlayer() {
    const down = (key: string) => Number(this.keys.has(key))
    const sprint = down('ShiftLeft') || down('ShiftRight')
    const delta = new V(down('KeyD') - down('KeyA'), 0, down('KeyS') - down('KeyW'))
    delta
      .normalize()
      .applyAxisAngle(new V(0, 1, 0), this.yaw)
      .multiplyScalar((sprint ? 7.4 : 4.35) * step)
    if (delta.lengthSq() && this.grounded) {
      const old = this.walk
      this.walk += delta.length() * 1.8
      if (Math.floor(old / Math.PI) !== Math.floor(this.walk / Math.PI)) this.audio.play('step', this.pos)
    }
    this.velocityY -= 16 * step
    delta.y = this.velocityY * step
    this.controller.computeColliderMovement(this.capsule, delta, R.QueryFilterFlags.EXCLUDE_DYNAMIC)
    this.grounded = this.controller.computedGrounded()
    if (this.grounded) this.velocityY = 0
    this.pos.add(this.controller.computedMovement())
    this.player.setNextKinematicTranslation(this.pos)
    this.camera.position.copy(this.pos)
    this.camera.position.y += 0.73 + Math.sin(this.walk * 2) * 0.018
    this.audio.listen(this.camera.position, this.aim)
  }
  private tick() {
    this.clock += step
    this.walkPlayer()
    this.pursue()
    this.cooldown -= step
    if (this.reloading > 0 && (this.reloading -= step) <= 0) {
      const n = Math.min(profile[this.slot].clip - this.clips[this.slot], this.reserve[this.slot])
      this.reserve[this.slot] -= n
      this.clips[this.slot] += n
      this.reloading = 0
      this.audio.play('reload', this.pos)
    }
    if (this.trigger) this.fire()
    this.world.step()
    this.advanceShots()
    this.chunks = this.chunks.filter((f) => {
      f.life -= step
      if (f.life <= 0 || f.body.isSleeping()) {
        this.drop(f)
        return false
      }
      f.mesh.position.copy(f.body.translation())
      f.mesh.quaternion.copy(f.body.rotation())
      if (!f.sounded && f.mesh.position.y < 0.45) {
        f.sounded = true
        if (Math.random() < 0.35) this.audio.play('debris', f.mesh.position)
      }
      return true
    })
    this.clouds = this.clouds.filter((p) => {
      p.age += step
      if (p.age >= p.life) {
        p.sprite.material.dispose()
        this.scene.remove(p.sprite)
        return false
      }
      p.sprite.position.addScaledVector(p.velocity, step)
      p.sprite.scale.setScalar(p.size * (0.4 + p.age / p.life))
      p.sprite.material.opacity = 1 - p.age / p.life
      return true
    })
    this.flare.intensity *= 0.84
    this.muzzle.intensity *= 0.62
    this.kick *= 0.81
    this.marker -= step
    this.damageFlash = Math.max(0, this.damageFlash - step * 2.7)
    if (this.message > 0 && (this.message -= step) <= 0) $('notice').textContent = ''
  }
  private notify(text: string) {
    $('notice').textContent = text
    this.message = 1.65
  }
  private hud() {
    const minutes = Math.floor(this.clock / 60),
      seconds = Math.floor(this.clock % 60)
    $('score').textContent = String(this.score).padStart(6, '0')
    $('time').textContent = String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0')
    $('health').textContent = String(this.hp)
    $('hp').style.setProperty('--life', this.hp + '%')
    $('weapon').textContent = profile[this.slot].name
    $('ammo').textContent = this.reloading
      ? 'Reloading'
      : this.slot
        ? this.clips[this.slot] + ' / ' + this.reserve[this.slot]
        : '∞'
    $('hurt').style.opacity = String(this.damageFlash)
    $('hit').style.opacity = this.marker > 0 ? '1' : '0'
  }
  private frame = (now: number) => {
    if (!this.running) return
    const elapsed = (now - this.previous) / 1000
    this.previous = now
    this.accumulator += Math.min(0.25, elapsed)
    let simulated = 0
    while (this.accumulator >= step && !this.dead) {
      this.tick()
      simulated += step
      this.accumulator -= step
    }
    this.hud()
    if (this.dead) {
      this.pause()
      return
    }
    const gun = this.weapons[this.slot]
    const tilt = this.reloading ? Math.sin((Math.PI * this.reloading) / profile[this.slot].reload) : 0
    gun.position.set(
      0.238 + Math.sin(this.walk) * 0.012,
      -0.245 + Math.sin(this.walk * 2) * 0.01 - tilt * 0.15,
      -0.48 + this.kick * 0.105,
    )
    gun.rotation.set(this.slot ? this.kick * 0.19 : -this.kick * 1.65, 0.18, -tilt * 0.78)
    this.sky.update(simulated, this.pos, this.map, this.audio)
    this.scene.getObjectByName('sky')!.position.copy(this.pos)
    this.renderer.clear()
    this.renderer.render(this.scene, this.camera)
    this.renderer.clearDepth()
    this.renderer.render(this.view, this.hands)
    this.frameCount++
    this.fpsClock += elapsed
    if (this.fpsClock >= 0.5) {
      $('fps').textContent = Math.round(this.frameCount / this.fpsClock) + ' FPS'
      this.fpsClock = this.frameCount = 0
    }
    this.frameId = requestAnimationFrame(this.frame)
  }
}
