import {
  createGame,
  update,
  interact,
  tiles,
  items,
  active,
  nearby,
  key,
  dist,
  sight,
} from './simulation.js'
import { makeWorld } from './world.js'

const el = (id) => document.getElementById(id)
const $ = (s) => document.querySelector(s)
const sounds = Object.fromEntries(Object.entries(AUDIO).map(([k, v]) => [k, new Audio(v)]))
sounds.lab.loop = true
const get = (k, def) => {
  try {
    return JSON.parse(localStorage.getItem('hunter07.' + k)) ?? def
  } catch {
    return def
  }
}
function save(k, v) {
  try {
    localStorage.setItem('hunter07.' + k, JSON.stringify(v))
  } catch {}
}
const options = {
  level: 'Normal',
  sensitivity: 5,
  sound: true,
  memory: true,
  ...get('settings', {}),
}
const keys = new Set()
let mode = 'menu',
  game,
  render,
  expanded = false,
  dragging = false,
  previous = 0,
  returnTo = 'menu'
const speed = () => options.sensitivity * 0.00042
function effect(id, v) {
  if (!options.sound) return
  const a = sounds[id]
  a.currentTime = 0
  a.volume = v
  a.play().catch(() => {})
}
function volume() {
  const a = sounds.lab
  a.volume = mode === 'playing' ? 0.43 : 0.17
  if (!options.sound) Object.values(sounds).forEach((clip) => clip.pause())
  else a.play().catch(() => {})
  $('#sound use').setAttribute('href', options.sound ? '#volume' : '#mute')
  el('sound').title = options.sound ? 'Mute sound' : 'Enable sound'
  el('sound').setAttribute('aria-label', el('sound').title)
}
el('sound').onclick = () => {
  options.sound = !options.sound
  save('settings', options)
  volume()
}
el('fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    el('fullscreen').title = 'Use F11 for fullscreen'
  }
}
if (!document.fullscreenEnabled) el('fullscreen').hidden = true
// Cut small chips out of the title lettering.
const paper = document.createElement('canvas')
paper.width = 940
paper.height = 210
const ink = paper.getContext('2d')
ink.fillRect(0, 0, 940, 210)
for (let i = 0; i < 12500; i++)
  ink.clearRect(
    Math.random() * 940,
    Math.random() * 210,
    Math.random() ** 6 * 3 + 0.3,
    Math.random() * 1.6,
  )
el('menu').style.setProperty('--texture', 'url(' + paper.toDataURL() + ')')
for (let i = 0; i < 40; i++) {
  const ember = document.createElement('i')
  ember.style.cssText =
    'left:' +
    Math.random() * 97 +
    '%;animation-duration:' +
    (6 + Math.random() * 15) +
    's;animation-delay:-' +
    Math.random() * 20 +
    's'
  el('embers').append(ember)
}
function screen(name) {
  mode = name
  el('screen').hidden = name === 'playing'
  el('hud').hidden = name !== 'playing'
  el('menu').hidden = name !== 'menu'
  el('panel').hidden = name === 'menu'
  el('screen').classList.toggle('dialog', name !== 'menu')
  if (name !== 'playing') {
    keys.clear()
    dragging = false
    if (document.pointerLockElement) document.exitPointerLock()
    if (game && options.memory) save('routes', game.memory)
    sounds.step.pause()
  }
  volume()
}
function panel(name, title, copy, actions) {
  screen(name)
  el('panel').innerHTML = '<h2>' + title + '</h2>' + copy + '<nav></nav>'
  el('panel').scrollTop = 0
  actions.forEach(([label, fn], i) => {
    const btn = document.createElement('button')
    btn.textContent = label
    btn.onclick = fn
    if (i === 0) btn.className = 'primary'
    $('#panel nav').append(btn)
  })
}
function back() {
  if (returnTo === 'paused') pause()
  else screen('menu')
}
function instructions() {
  returnTo = mode
  const rows = [
    ['Move / Look', 'W A S D / Mouse'],
    ['Turn without mouse', 'Arrow keys'],
    ['Sprint / Crouch', 'Shift / C'],
    ['Jump / Flashlight', 'Space / F'],
    ['Collect, hide or use', 'E'],
    ['Map / Pause', 'M / Esc'],
  ]
  panel(
    'help',
    'HOW TO PLAY',
    '<p>Collect five gold cards and switch on the power at the orange P. Reach the green E and use the exit.</p>' +
      rows
        .map(([label, k]) => '<div class="row">' + label + '<kbd>' + k + '</kbd></div>')
        .join('') +
      '<p class="mini">Sprint noise and flashlight use give you away. Break sight around corners, then hide at a cyan locker. Reusing a locker can get you caught. The map stays live.</p>',
    [['Back', back]],
  )
}
function settings() {
  returnTo = mode
  panel(
    'settings',
    'SETTINGS',
    '<label>Difficulty<select id="level"><option>Story</option><option>Normal</option><option>Hard</option></select></label>' +
      '<label>Mouse sensitivity<input type="range" id="sensitivity" min="1" max="10"></label>' +
      '<label>Remember routes across runs<input id="memory" type="checkbox"></label>' +
      '<p class="mini">Difficulty changes apply to the next mission. Route memory is stored only in this browser when available.</p>',
    [
      ['Done', back],
      [
        'Clear Hunter memory',
        (e) => {
          save('routes', {})
          if (game) game.memory = {}
          e.currentTarget.textContent = 'Memory cleared'
        },
      ],
    ],
  )
  for (const k of ['level', 'sensitivity', 'memory']) {
    const input = el(k),
      prop = k === 'memory' ? 'checked' : 'value'
    input[prop] = options[k]
    input.oninput = () => {
      options[k] = input[prop]
      save('settings', options)
      if (k === 'memory' && !options.memory) save('routes', {})
    }
  }
}
function pause() {
  panel(
    'paused',
    'PAUSED',
    '<p>' +
      game.level +
      ' &nbsp; / &nbsp; ' +
      timeText(game.time) +
      ' &nbsp; / &nbsp; ' +
      game.cards.size +
      ' of 5 keycards</p>',
    [
      ['Resume mission', resume],
      ['How to play', instructions],
      ['Settings', settings],
      ['Restart mission', start],
      ['Main menu', () => screen('menu')],
    ],
  )
}
function finish() {
  const won = game.outcome === 'Escaped',
    record = 'best.' + game.level,
    prior = get(record, null)
  const best = won ? Math.min(prior ?? Infinity, game.time) : prior
  if (won) save(record, best)
  panel(
    'result',
    won ? 'ESCAPED' : '<span>CAUGHT</span>',
    '<p>' +
      (won
        ? 'You restored power and escaped Blacksite 07.'
        : game.reason ||
          'The Hunter reached you. Turn off your light, break sight and change your route.') +
      '</p><p class="mini">' +
      game.level +
      ' &nbsp; / &nbsp; ' +
      timeText(game.time) +
      ' &nbsp; / &nbsp; ' +
      game.cards.size +
      ' of 5 keycards' +
      (best ? '<br>Best escape &nbsp; ' + timeText(best) : '') +
      '</p>',
    [
      [won ? 'Play again' : 'Retry mission', start],
      [
        'Settings',
        () => {
          screen('menu')
          settings()
        },
      ],
      ['Main menu', () => screen('menu')],
    ],
  )
}
function grab() {
  try {
    el('view')
      .requestPointerLock?.()
      ?.catch(() => {})
  } catch {}
}
function resume() {
  screen('playing')
  grab()
  previous = performance.now()
}
function start() {
  if (game && options.memory) save('routes', game.memory)
  try {
    render ??= makeWorld(el('view'))
  } catch (err) {
    console.error(err)
    screen('menu')
    el('error').textContent =
      '3D graphics unavailable. Open in desktop Chrome or Edge with WebGL 2 and hardware acceleration enabled.'
    return
  }
  game = createGame(options.level, options.memory ? get('routes', {}) : {})
  game.player.yaw = 0.72
  game.player.pitch = -0.09
  game.sound = effect
  expanded = false
  game.toast = 'WASD to move  •  E to collect  •  M for map'
  game.until = 5
  resume()
}
el('start').onclick = start
el('settings').onclick = settings
el('help').onclick = instructions
function look(dx, dy) {
  const p = game.player
  p.yaw += dx
  p.pitch = Math.max(-1.3, Math.min(1.3, p.pitch - dy))
}
document.addEventListener('mousemove', (e) => {
  if (mode === 'playing' && (document.pointerLockElement || dragging))
    look(e.movementX * speed(), e.movementY * speed())
})
el('view').onmousedown = () => {
  dragging = true
  if (!document.pointerLockElement) grab()
}
document.addEventListener('mouseup', () => (dragging = false))
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement && mode === 'playing') pause()
})
window.addEventListener('blur', () => {
  if (mode === 'playing') pause()
})
window.addEventListener('pagehide', () => {
  if (game && options.memory) save('routes', game.memory)
})
window.addEventListener('keydown', (e) => {
  if (mode !== 'playing') {
    if (e.code === 'Escape' && !e.repeat) {
      if (mode === 'paused') resume()
      else if (['settings', 'help'].includes(mode)) back()
      else if (mode === 'result') screen('menu')
    }
    return
  }
  if (
    [
      'Space',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'KeyW',
      'KeyS',
      'KeyD',
      'KeyA',
      'KeyF',
      'KeyM',
      'KeyE',
    ].includes(e.code)
  )
    e.preventDefault()
  keys.add(e.code)
  if (e.repeat) return
  if (e.code === 'KeyF' && !game.player.hidden) game.player.light = !game.player.light
  if (e.code === 'KeyM') expanded = !expanded
  if (e.code === 'KeyE') interact(game)
  if (e.code === 'Escape' || e.code === 'KeyP') pause()
})
window.addEventListener('keyup', (e) => keys.delete(e.code))
const ctx = el('map').getContext('2d')
function map(s) {
  el('radar').classList.toggle('big', expanded)
  el('maplabel').textContent = expanded ? 'M   /   CLOSE MAP   •   LIVE' : 'M  /  MAP'
  el('legend').hidden = !expanded
  ctx.clearRect(0, 0, 510, 450)
  ctx.fillStyle = '#34505c'
  for (const t of tiles) ctx.fillRect(t.x * 30, t.z * 30, 30, 30)
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  ctx.font = 'bold 36px Arial'
  for (const i of items) {
    if (!active(s, i)) continue
    ctx.fillStyle = { K: '#ffcc49', E: '#7affb7', L: '#4eefff', P: '#ff9953' }[i.type]
    const x = (Math.round(i.x) + 0.5) * 30,
      y = (Math.round(i.z) + 0.5) * 30
    if (i.type === 'L') ctx.fillRect(x - 9, y - 11, 18, 22)
    if (i.type === 'K') {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(Math.PI / 4)
      ctx.fillRect(-11, -11, 22, 22)
      ctx.restore()
    }
    if (i.type === 'E' || i.type === 'P') ctx.fillText(i.type, x, y + 1)
  }
  const p = s.player,
    h = s.hunter
  if (dist(p, h) < 3.7 && sight(p, h)) {
    ctx.fillStyle = '#ff3037'
    ctx.beginPath()
    ctx.arc((h.x + 0.5) * 30, (h.z + 0.5) * 30, 12, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.save()
  ctx.translate((p.x + 0.5) * 30, (p.z + 0.5) * 30)
  ctx.rotate(p.yaw)
  ctx.fillStyle = 'white'
  ctx.strokeStyle = '#051a24'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(0, -23)
  ctx.lineTo(-16, 17)
  ctx.lineTo(0, 10)
  ctx.lineTo(16, 17)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}
function timeText(t) {
  return [Math.floor(t / 60), Math.floor(t % 60)].map((n) => ('0' + n).slice(-2)).join(':')
}
function hud(s) {
  const p = s.player,
    h = s.hunter,
    i = nearby(s)
  el('goal').textContent =
    s.cards.size < 5 ? 'Collect the keycards' : s.powered ? 'Reach the exit' : 'Restore power'
  el('counter').textContent = s.cards.size + ' / 5'
  el('power').textContent = s.powered ? 'ON' : 'OFF'
  el('powerIcon').style.color = s.powered ? '#72fdaf' : '#ffa266'
  el('timer').firstElementChild.style.opacity = p.light ? 1 : 0.35
  $('#timer span').textContent = timeText(s.time)
  el('threat').textContent = p.hidden ? 'Hidden  /  ' + h.mode : 'Hunter  /  ' + h.mode
  el('hud').classList.toggle('danger', h.mode === 'Chase' || dist(h, p) < 1.45)
  el('hint').innerHTML = i
    ? '<b>[ E ]</b>' +
      (p.hidden
        ? 'Leave locker'
        : { L: 'Hide in locker', P: 'Restore power', K: 'Collect keycard', E: 'Open exit' }[i.type])
    : ''
  el('toast').textContent =
    s.time < s.until ? s.toast : !document.pointerLockElement ? 'Drag or use arrows to look' : ''
  el('pace').textContent = p.hidden
    ? 'In cover'
    : p.tired
      ? 'Exhausted'
      : p.crouch
        ? 'Crouching'
        : p.running
          ? 'Sprinting'
          : 'Stamina'
  $('#bar div').style.width = p.energy * 100 + '%'
  el('slats').hidden = !p.hidden
  map(s)
}
function frame(now) {
  requestAnimationFrame(frame)
  if (mode !== 'playing') return
  let dt = Math.min(0.15, Math.max(0, (now - previous) / 1000))
  previous = now
  look(
    (keys.has('ArrowRight') - keys.has('ArrowLeft')) * 2.2 * dt,
    (keys.has('ArrowDown') - keys.has('ArrowUp')) * dt * 1.55,
  )
  while (dt > 0) {
    const t = Math.min(1 / 60, dt)
    update(game, keys, t)
    dt -= t
  }
  if (game.outcome) {
    finish()
    return
  }
  hud(game)
  render(game)
}
if (!options.sound) volume()
requestAnimationFrame(frame)
