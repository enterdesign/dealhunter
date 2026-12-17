import './style.css'
import {
  createElement,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  CloudRain,
  CloudLightning,
  Sunset,
  Monitor,
  Keyboard,
  MapPin,
  Maximize,
  Volume2,
  VolumeX,
} from 'lucide'
import type { Game } from './game'

const $ = (id: string) => document.getElementById(id)!
const icon = (id: string, name: typeof ArrowLeft) => $(id).replaceChildren(createElement(name))
icon('full', Maximize)
icon('sound', Volume2)
icon('keyboard', Keyboard)
icon('qualityIcon', Monitor)
icon('pin', MapPin)

async function stencil() {
  const c = $('title') as HTMLCanvasElement
  const g = c.getContext('2d')!
  await document.fonts.load('400 620px Anton')
  g.font = '400 620px Anton'
  const metrics = g.measureText('KOZINY')
  g.scale(1610 / metrics.width, 540 / metrics.actualBoundingBoxAscent)
  g.fillStyle = '#eeeade'
  g.fillText('KOZINY', 13, metrics.actualBoundingBoxAscent + 16)
  g.resetTransform()
  g.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 38000; i++) {
    const r = Math.random() ** 6 * 4 + 0.4
    g.globalAlpha = Math.random() * 0.88
    g.fillRect(Math.random() * 1650, Math.random() * 580, r, r * Math.random() * 1.6)
  }
  for (let i = 0; i < 160; i++) {
    g.globalAlpha = 0.48
    g.fillRect(Math.random() * 1650, Math.random() * 580, Math.random() * 60, 1.4)
  }
  const grain = document.createElement('canvas')
  grain.width = 240
  grain.height = 100
  const ctx = grain.getContext('2d')!
  for (let i = 0; i < 3000; i++) {
    ctx.globalAlpha = Math.random()
    ctx.fillRect(Math.random() * 240, Math.random() * 100, 1, 1)
  }
  document.documentElement.style.setProperty('--grain', 'url(' + grain.toDataURL() + ')')
}
void stencil()

let game: Game | undefined
let muted = false,
  weather = 1,
  quality = 1,
  loading = false
const dialog = document.querySelector('dialog')!
const moduleReady = import('./game')
function selector(id: string, labels: string[], select: (num: number) => void) {
  const root = $(id)
  const value = document.createElement('span')
  let index = 1
  function move(delta: number) {
    index = (index + delta + labels.length) % labels.length
    value.textContent = labels[index]
    select(index)
  }
  for (const d of [-1, 1]) {
    const button = document.createElement('button')
    button.ariaLabel = (d < 0 ? 'Previous ' : 'Next ') + id
    button.append(createElement(d < 0 ? ChevronLeft : ChevronRight))
    button.onclick = () => move(d)
    root.append(button)
    if (d === -1) root.append(value)
  }
  move(0)
}
selector('weather', ['Clear', 'Rain', 'Storm'], (i) => {
  weather = i
  icon('weatherIcon', [Sunset, CloudRain, CloudLightning][i])
})
selector('quality', ['Low', 'Medium', 'High'], (i) => (quality = i))
$('controls').onclick = () => dialog.showModal()
$('close').onclick = () => dialog.close()
$('full').onclick = () =>
  document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
$('sound').onclick = () => {
  muted = !muted
  icon('sound', muted ? VolumeX : Volume2)
  $('sound').ariaLabel = muted ? 'Enable sound' : 'Mute sound'
  if (game) game.audio.master.gain.value = muted ? 0 : 0.55
}
function menu(state: 'paused' | 'over' | 'home') {
  const home = state === 'home'
  $('hud').hidden = true
  $('menu').hidden = false
  $('settings').hidden = !home
  $('back').hidden = home
  $('result').hidden = home
  document.body.classList.remove('playing')
  $('playText').textContent = home ? 'Start game' : state === 'paused' ? 'Resume' : 'Restart'
  $('result').querySelector('h2')!.textContent = state === 'paused' ? 'Paused' : 'Game over'
  $('result').querySelector('p')!.textContent =
    $('score').textContent + ' PTS   /   ' + $('time').textContent + ' SURVIVED'
  if (document.pointerLockElement) document.exitPointerLock()
}
$('back').onclick = () => {
  game?.dispose()
  game = undefined
  menu('home')
}
async function start() {
  if (loading || dialog.open || game?.running) return
  loading = true
  $('playText').textContent = 'Loading…'
  try {
    if (!game || game.dead) {
      game?.dispose()
      const { Game, ready } = await moduleReady
      await ready
      game = new Game(quality, weather, menu)
    }
    game.audio.master.gain.value = muted ? 0 : 0.55
    void game.audio.ctx.resume()
    $('menu').hidden = true
    $('hud').hidden = false
    document.body.classList.add('playing')
    game.resume()
    lock()
  } catch (e) {
    console.error(e)
    $('playText').textContent = 'Retry launch'
    $('result').hidden = false
    $('result').querySelector('p')!.textContent = 'Check WebGL 2 support and reload.'
  } finally {
    loading = false
  }
}
function lock() {
  const el = $('view')
  if (!document.pointerLockElement && el.requestPointerLock) {
    // Embedded previews may restrict pointer lock. Drag look remains available.
    try {
      el.requestPointerLock()?.catch(() => {})
    } catch {}
  }
}
$('play').onclick = start
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement) game?.pause()
})
window.addEventListener('blur', () => game?.pause())
document.addEventListener('visibilitychange', () => {
  if (document.hidden) game?.pause()
})
window.addEventListener('keydown', (e) => {
  if (dialog.open || e.repeat) return
  if (e.code === 'F3') {
    e.preventDefault()
    $('fps').hidden = !$('fps').hidden
    return
  }
  if (game?.running) {
    if (['Escape', 'KeyP'].includes(e.code)) game.pause()
    else game.key(e.code)
  } else if (
    (game && e.code === 'KeyP' && !game.dead) ||
    (e.code === 'Enter' && !(document.activeElement instanceof HTMLButtonElement))
  )
    void start()
})
window.addEventListener('keyup', (e) => game?.keys.delete(e.code))
window.addEventListener('mousemove', (e) => {
  if (game?.running && (document.pointerLockElement || e.buttons)) game.look(e.movementX, e.movementY)
})
$('view').onmousedown = (e) => {
  if (!game?.running) return
  lock()
  if (e.button === 0) game.fire()
}
window.addEventListener('mouseup', () => {
  if (game) game.trigger = false
})
window.addEventListener('wheel', (e) => {
  if (game?.running) game.switch((game.slot + (e.deltaY > 0 ? 1 : 5)) % 6)
})
window.addEventListener('resize', () => game?.resize())
