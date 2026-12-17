import { Vector3 } from 'three'

type Effect =
  | 'step'
  | 'groan'
  | 'blast'
  | 'impact'
  | 'debris'
  | 'shot'
  | 'boom'
  | 'reload'
  | 'thunder'
  | 'swing'
  | 'hurt'
export class Sound {
  ctx = new AudioContext()
  master = this.ctx.createGain()
  rain = this.ctx.createGain()
  noise = this.ctx.createBuffer(1, this.ctx.sampleRate * 4, this.ctx.sampleRate)
  constructor() {
    const data = this.noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    this.master.gain.value = 0.55
    const limiter = this.ctx.createDynamicsCompressor()
    this.master.connect(limiter).connect(this.ctx.destination)
    const source = this.ctx.createBufferSource()
    source.buffer = this.noise
    source.loop = true
    const filter = this.ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 2700
    source.connect(filter).connect(this.rain).connect(this.master)
    this.rain.gain.value = 0
    source.start()
  }
  listen(pos: Vector3, dir: Vector3) {
    const l = this.ctx.listener
    l.setPosition(pos.x, pos.y, pos.z)
    l.setOrientation(dir.x, dir.y, dir.z, 0, 1, 0)
  }
  play(type: Effect, pos: Vector3) {
    const ctx = this.ctx
    if (ctx.state !== 'running') return
    const pan = ctx.createPanner()
    pan.refDistance = 4
    pan.rolloffFactor = 0.67
    pan.setPosition(pos.x, pos.y, pos.z)
    pan.connect(this.master)
    const layer = (
      hz: number,
      end: number,
      length: number,
      volume: number,
      delay = 0,
      wave?: OscillatorType,
    ) => {
      const start = ctx.currentTime + delay
      const envelope = ctx.createGain()
      envelope.gain.setValueAtTime(0.001, start)
      envelope.gain.exponentialRampToValueAtTime(volume, start + 0.009)
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + length)
      envelope.connect(pan)
      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = wave ? 500 : hz
      filter.connect(envelope)
      const source = wave ? ctx.createOscillator() : ctx.createBufferSource()
      if (source instanceof OscillatorNode) {
        source.type = wave!
        source.frequency.setValueAtTime(hz, start)
        source.frequency.exponentialRampToValueAtTime(end, start + length * 0.73)
      } else {
        source.buffer = this.noise
        filter.frequency.setValueAtTime(hz, start)
        filter.frequency.exponentialRampToValueAtTime(end, start + length * 0.8)
      }
      source.start(start)
      source.stop(start + length)
    }
    switch (type) {
      case 'thunder':
        for (let i = 0; i < 8; i++) layer(600 / (1 + i * 0.36), 65, 2.8, 1.3 - i * 0.1, i * 0.24)
        break
      case 'blast':
      case 'boom':
      case 'shot': {
        const size = type === 'blast' ? 2 : type === 'boom' ? 1 : 0.52
        layer(10500, 140, size, 0.95)
        layer(136, 30, size, 0.6, 0, 'sine')
        layer(1200, 80, 1.2 * size, 0.52, 0.085)
        break
      }
      case 'groan':
        layer(100 + Math.random() * 38, 57, 1.45, 0.16, 0, 'sawtooth')
        layer(160, 63, 0.95, 0.1, 0.17, 'triangle')
        layer(600, 180, 1, 0.25)
        break
      case 'step':
        layer(580, 90, 0.25, 0.48)
        layer(3800, 640, 0.15, 0.092, 0.03)
        break
      case 'reload':
        layer(6600, 1200, 0.11, 0.33)
        layer(3700, 280, 0.17, 0.48, 0.18)
        break
      case 'debris':
        layer(2300, 160, 0.41, 0.42)
        layer(780, 100, 0.32, 0.38, 0.14)
        break
      case 'impact':
        layer(900, 95, 0.62, 0.9)
        layer(132, 47, 0.3, 0.34, 0, 'triangle')
        break
      case 'swing':
        layer(1800, 240, 0.3, 0.32)
        break
      case 'hurt':
        layer(400, 96, 0.45, 0.91)
        layer(135, 72, 0.5, 0.27, 0, 'sawtooth')
    }
  }
}
