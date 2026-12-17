import * as T from 'three'
import { District } from './map'
import { Sound } from './audio'
import { reflectionMap } from './materials'

export class Evening {
  private lights: T.PointLight[] = []
  private reflections: T.Mesh[] = []
  private flash = new T.DirectionalLight(0xdbecff, 0)
  private rain: T.LineSegments
  private next = 6
  private thunder = 0
  private sun = new T.DirectionalLight(0xffcc98, 0.84)
  constructor(
    scene: T.Scene,
    quality: number,
    private weather: number,
  ) {
    scene.background = new T.Color(weather ? 0x536977 : 0xbe8b70)
    scene.fog = new T.FogExp2(weather ? 0x415867 : 0x9e8580, weather === 2 ? 0.025 : 0.017)
    scene.add(
      new T.HemisphereLight(0xc9dfff, 0x998075, weather ? 1.12 : 1.75),
      this.sun,
      this.sun.target,
      this.flash,
    )
    this.sun.castShadow = quality > 0
    this.sun.shadow.mapSize.setScalar(quality === 2 ? 2048 : 1024)
    Object.assign(this.sun.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, near: 0.1, far: 130 })
    this.sun.shadow.normalBias = 0.04
    const sky = new T.Mesh(
      new T.SphereGeometry(170, 32, 16),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        uniforms: { horizon: { value: new T.Color(weather ? 0x708796 : 0xfcac75) } },
        vertexShader:
          'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec3 v; uniform vec3 horizon;
        float hash(vec2 p){return fract(sin(dot(p,vec2(23.56,77.4)))*43758.545);}
        float cloud(vec2 p){
          vec2 cell=floor(p);
          vec2 f=smoothstep(vec2(0.),vec2(1.),fract(p));
          return mix(mix(hash(cell),hash(cell+vec2(1,0)),f.x),
                     mix(hash(cell+vec2(0,1)),hash(cell+vec2(1,1)),f.x),f.y);
        }
        void main(){
          float t=clamp(normalize(v).y*1.65,0.,1.);
          vec2 coords=normalize(v).xz*3./(.08+t);
          float clouds=cloud(coords)*.6+cloud(coords*3.)*.28+cloud(coords*9.)*.12;
          vec3 color=mix(horizon,vec3(.012,.036,.063),sqrt(t));
          gl_FragColor=vec4(color*mix(1.,.46+clouds,t*1.4),1.);
          #include <colorspace_fragment>
        }`,
      }),
    )
    sky.name = 'sky'
    scene.add(sky)
    const map = reflectionMap()
    for (let i = 0; i < [1, 3, 5][quality]; i++) {
      const lamp = new T.PointLight(0xffa048, 100, 16, 2)
      this.lights.push(lamp)
      scene.add(lamp)
      const reflection = new T.Mesh(
        new T.PlaneGeometry(1, 1),
        new T.MeshBasicMaterial({
          map,
          transparent: true,
          opacity: 0.65,
          color: 0xff9a41,
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
      )
      reflection.visible = quality > 0
      this.reflections.push(reflection)
      scene.add(reflection)
    }
    const coords = new Float32Array((weather ? [250, 850, 1800][quality] : 0) * 6)
    for (let i = 0; i < coords.length; i += 6) {
      coords[i] = Math.random() * 32 - 16
      coords[i + 1] = Math.random() * 18
      coords[i + 2] = Math.random() * 32 - 16
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.BufferAttribute(coords, 3))
    this.rain = new T.LineSegments(
      geo,
      new T.LineBasicMaterial({ color: 0xc2def5, transparent: true, opacity: 0.24, depthWrite: false }),
    )
    this.rain.frustumCulled = false
    scene.add(this.rain)
  }
  update(dt: number, pos: T.Vector3, map: District, sound: Sound) {
    this.sun.target.position.copy(pos)
    this.sun.position.copy(pos).add(new T.Vector3(-40, 25, -25))
    const nearest = map.lamps
      .filter((p) => p.hp > 0)
      .sort((a, b) => a.pos.distanceToSquared(pos) - b.pos.distanceToSquared(pos))
    this.lights.forEach((l, i) => {
      const lamp = nearest[i]?.lamp
      l.visible = !!lamp
      const mesh = this.reflections[i]
      if (!lamp) {
        mesh.scale.setScalar(0)
        return
      }
      l.position.copy(lamp)
      const d = pos.clone().sub(lamp)
      mesh.position.copy(lamp).addScaledVector(d, 0.27).setY(0.035)
      mesh.scale.set(2.85, Math.min(14, d.length() * 0.88), 1)
      mesh.rotation.set(-Math.PI / 2, Math.atan2(d.x, d.z), 0, 'YXZ')
    })
    if (!this.weather) return
    this.rain.position.set(pos.x, 0, pos.z)
    const attr = this.rain.geometry.attributes.position
    for (let i = 0; i < attr.count; i += 2) {
      const y = (attr.getY(i) - dt * 15 + 18) % 18
      attr.setY(i, y)
      attr.setXYZ(i + 1, attr.getX(i) + 0.04, y - 0.48, attr.getZ(i))
    }
    attr.needsUpdate = true
    if (this.weather !== 2) return
    this.flash.intensity = Math.max(0, this.flash.intensity - dt * 42)
    this.next -= dt
    if (this.next < 0) {
      this.next = 7 + Math.random() * 9
      this.flash.intensity = 9
      this.thunder = 0.7 + Math.random() * 1.8
    }
    if (this.thunder > 0 && (this.thunder -= dt) <= 0)
      sound.play('thunder', pos.clone().add(new T.Vector3(8, 9, -6)))
  }
  dispose() {
    this.sun.shadow.dispose()
  }
}
