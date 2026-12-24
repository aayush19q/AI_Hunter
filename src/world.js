import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { tiles, wall, directions, items, active } from './simulation.js'

function texture(paint, w = 512, h = 512) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  paint(c.getContext('2d'), w, h)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}
function surface(kind) {
  return texture((c) => {
    const floor = kind === 'floor',
      roof = kind === 'roof'
    const rect = (color, x, y, w, h) => {
      c.fillStyle = color
      c.fillRect(x, y, w, h)
    }
    rect(roof ? '#455765' : floor ? '#63747c' : '#87969b', 0, 0, 512, 512)
    for (let i = 0; i < 43000; i++)
      rect(
        Math.random() < 0.5 ? '#00000014' : '#ffffff11',
        Math.random() * 512,
        Math.random() * 512,
        Math.random() * 4,
        Math.random() * 2,
      )
    function panel(x, y, w, h) {
      c.strokeStyle = '#101921'
      c.lineWidth = 4
      c.strokeRect(x, y, w, h)
      c.strokeStyle = '#b3c2c599'
      c.lineWidth = 1
      c.strokeRect(x + 3, y + 3, w - 6, h - 6)
      for (let dx of [10, w - 10])
        for (let dy of [10, h - 10]) {
          rect('#23323a', x + dx - 2, y + dy - 2, 5, 5)
          rect('#afbec2', x + dx - 2, y + dy + 3, 5, 1)
        }
    }
    if (floor) {
      for (let x = 0; x < 512; x += 256)
        for (let y = 0; y < 512; y += 256) {
          panel(x, y, 256, 256)
          rect('#0d1d2588', x + 26, y + 31, 32, 9)
          for (let i = 0; i < 4; i++) rect('#1a3036', x + 185 + 9 * i, y + 218, 4, 16)
        }
      for (let i = 0; i < 350; i++)
        rect('#ced6d91a', Math.random() * 512, Math.random() * 512, Math.random() * 50, 1)
    } else if (roof) {
      for (let i = 0; i < 4; i++) panel(i * 128, 0, 128, 512)
      for (let i = 0; i < 42; i++) rect('#192129', 150, i * 12, 212, 6)
    } else {
      for (let i = 0; i < 2; i++) {
        panel(i * 256, 0, 256, 512)
        panel(i * 256 + 26, 100, 204, 280)
        for (let j = 0; j < 8; j++) rect('#18282f', i * 256 + 46, 332 + j * 4, 66, 2)
        rect('#26353f', i * 256 + 155, 117, 49, 19)
        rect('#86959b', i * 256 + 160, 121, 38, 3)
        rect('#ef9150', i * 256 + 160, 128, 11, 3)
      }
      rect('#1d414b', 0, 232, 512, 48)
      rect('#316477', 0, 286, 512, 5)
      rect('#25323a', 0, 416, 512, 96)
      for (let i = 0; i < 64; i++) rect('#0c151c', i * 8, 433, 4, 62)
      const shade = c.createLinearGradient(0, 0, 0, 512)
      for (let [offset, a] of [
        [0, 0.89],
        [0.33, 0.02],
        [0.72, 0.12],
        [1, 0.84],
      ])
        shade.addColorStop(offset, 'rgba(2,9,16,' + a + ')')
      rect(shade, 0, 0, 512, 512)
    }
    const shade = c.createRadialGradient(256, 235, 42, 256, 256, 350)
    shade.addColorStop(0, '#00000000')
    shade.addColorStop(1, '#030b1366')
    rect(shade, 0, 0, 512, 512)
  })
}
const steel = (color) => new T.MeshStandardMaterial({ color, roughness: 0.57, metalness: 0.28 })
const lit = (color) => new T.MeshBasicMaterial({ color })
const graphite = steel(0x212a32),
  alloy = steel(0x546373),
  rubber = steel(0x0a1117)
const red = lit(0xff2833),
  ice = lit(0xc9fbff),
  amber = lit(0xffc23c),
  mint = lit(0x50ffbf),
  cyan = lit(0x2ee4ff)
const cube = new T.BoxGeometry(),
  plane = new T.PlaneGeometry()
function add(parent, geo, mat, x, y, z) {
  const m = new T.Mesh(geo, mat)
  m.position.set(x, y, z)
  parent.add(m)
  return m
}
function box(parent, mat, x, y, z, w, h, d, round = 0) {
  const mesh = add(parent, round ? new RoundedBoxGeometry(w, h, d, 2, round) : cube, mat, x, y, z)
  if (!round) mesh.scale.set(w, h, d)
  return mesh
}
function group(parent, x, y, z, angle = 0) {
  const o = new T.Group()
  parent.add(o)
  o.position.set(x, y, z)
  o.rotation.y = angle
  return o
}
function panel(parent, mat, x, y, z, w, h, rot = 0) {
  const m = add(parent, plane, mat, x, y, z)
  m.scale.set(w, h, 1)
  m.rotation.x = rot
  return m
}
function sign(text, color = '#dffaff', bg = '#0b1a22') {
  return new T.MeshBasicMaterial({
    map: texture(
      (c) => {
        c.fillStyle = bg
        c.fillRect(0, 0, 512, 128)
        c.fillStyle = color
        c.font = 'bold 78px monospace'
        c.textAlign = 'center'
        c.fillText(text, 256, 91, 475)
      },
      512,
      128,
    ),
  })
}
const haze = texture(
  (c) => {
    let g = c.createRadialGradient(128, 128, 0, 128, 128, 128)
    g.addColorStop(0, '#ffffffed')
    g.addColorStop(0.26, '#ffffff62')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 256, 256)
  },
  256,
  256,
)
function glow(parent, color, x, y, z, w, h, opacity) {
  const o = new T.Sprite(
    new T.SpriteMaterial({
      map: haze,
      color,
      transparent: true,
      opacity,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  o.position.set(x, y, z)
  o.scale.set(w, h, 1)
  parent.add(o)
  return o
}
// Batch static pieces by material so geometry detail costs few draw calls.
function batch(root) {
  const bins = new Map()
  root.updateMatrixWorld(true)
  root.traverse((o) => {
    if (!o.isMesh) return
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld)
    if (!bins.has(o.material)) bins.set(o.material, [])
    bins.get(o.material).push(g)
  })
  root.clear()
  for (const [mat, list] of bins) {
    root.add(new T.Mesh(mergeGeometries(list), mat))
    list.forEach((g) => g.dispose())
  }
}
function facility(scene) {
  const shell = group(scene, 0, 0, 0)
  const [floor, roof, side] = ['floor', 'roof', 'wall'].map(
    (k) => new T.MeshStandardMaterial({ map: surface(k), roughness: k === 'floor' ? 0.44 : 0.72 }),
  )
  const glowMat = (color, opacity) =>
    new T.MeshBasicMaterial({
      map: haze,
      transparent: true,
      color,
      opacity,
      depthWrite: false,
      blending: T.AdditiveBlending,
    })
  const pool = glowMat(0x5adfff, 0.21),
    alarm = glowMat(0xff1c1c, 0.57)
  const plaques = ['LAB  07', 'SECTOR B', 'CAUTION', 'RESEARCH', 'LEVEL -3'].map((t) =>
    sign(t, '#b2d4df', '#20343e'),
  )
  const pipe = new T.CylinderGeometry(0.085, 0.085, 4, 10)
  for (const t of tiles) {
    const { x, z } = t,
      o = group(shell, x * 4, 0, z * 4)
    panel(o, floor, 0, 0, 0, 4, 4, -Math.PI / 2)
    panel(o, roof, 0, 3.65, 0, 4, 4, Math.PI / 2)
    const hot = (x * 17 + z * 3) % 9 === 0
    if ((x + z) % 2 === 0 || hot) {
      box(o, rubber, 0, 3.55, 0, 2.5, 0.2, 0.65)
      for (let n of [-1, 1]) box(o, hot ? red : ice, 0, 3.438, n * 0.14, 2.25, 0.04, 0.146)
      panel(o, hot ? alarm : pool, 0, 0.008, 0, 4, 4, -Math.PI / 2)
      panel(o, hot ? alarm : pool, 0, 3.41, 0, 5, 2, Math.PI / 2)
      if (hot) glow(scene, 0xff2424, 4 * x, 3.25, 4 * z, 4, 1.3, 0.55)
    }
    for (let [i, [a, b]] of directions.entries()) {
      if (!wall(x + a, z + b)) continue
      const w = group(o, 0, 0, 0, (-i * Math.PI) / 2)
      panel(w, side, 0, 1.825, -2, 4, 3.65)
      box(w, graphite, 0, 0.16, -1.91, 4, 0.32, 0.18)
      box(w, alloy, 0, 0.34, -1.92, 4, 0.045, 0.18)
      box(w, graphite, -1.88, 1.825, -1.9, 0.24, 3.65, 0.2)
      box(w, graphite, 1.92, 1.825, -1.9, 0.16, 3.65, 0.2)
      box(w, hot ? red : ice, 0, 0.21, -1.808, 1.15, 0.035, 0.02)
      box(w, graphite, 0, 3.47, -1.85, 4, 0.36, 0.3)
      for (let j = 0; j < 2; j++)
        add(w, pipe, j ? graphite : alloy, 0, 3.15 - j * 0.215, -1.88).rotation.z = Math.PI / 2
      box(w, graphite, -1.3, 3.1, -1.88, 0.13, 0.65, 0.27)
      panel(w, hot ? red : alloy, 0, 0.012, -1.47, 4, 0.047, -Math.PI / 2)
      for (let j = 0; j < 5; j++)
        panel(w, alloy, -1.8 + j * 0.105, 0.013, -1.57, 0.055, 0.115, -Math.PI / 2)
      if ((x * 3 + z + i) % 5 === 0 && !'LPE'.includes(t.type)) {
        const label = plaques[(x + z) % plaques.length]
        panel(w, label, 0, 1.88, -1.984, 1.68, 0.42)
        box(w, hot ? red : cyan, 0, 2.14, -1.97, 1.67, 0.025, 0.02)
      }
      if (hot) panel(w, alarm, 0, 2.84, -1.71, 4, 2.6)
    }
  }
  batch(shell)
}
function props(scene) {
  const decorations = []
  for (const obj of items) {
    const o = group(scene, obj.x * 4, 0, obj.z * 4, obj.angle)
    if (obj.type === 'K') {
      const card = group(o, 0, 1.21, 0)
      box(card, amber, 0, 0, 0, 0.58, 0.37, 0.046, 0.02)
      for (const i of [-1, 1]) {
        box(card, rubber, 0, 0.08, i * 0.024, 0.58, 0.07, 0.008)
        box(card, ice, i * 0.16, -0.062, i * 0.025, 0.118, 0.088, 0.009)
        for (let j = 0; j < 3; j++)
          box(card, graphite, -i * 0.077, -0.034 - j * 0.037, i * 0.025, 0.21, 0.016, 0.01)
      }
      glow(o, 0xff9900, 0, 1.2, 0, 2, 2, 0.48)
      const beacon = add(o, new T.OctahedronGeometry(0.115), amber, 0, 1.86, 0)
      const beam = new T.MeshBasicMaterial({
        color: 0xffae25,
        transparent: true,
        opacity: 0.095,
        depthWrite: false,
      })
      add(o, new T.CylinderGeometry(0.37, 0.37, 1.23, 24, 1, true), beam, 0, 0.63, 0)
      add(o, new T.TorusGeometry(0.38, 0.022, 8, 40), amber, 0, 0.035, 0).rotation.x = Math.PI / 2
      decorations.push((s) => {
        o.visible = active(s, obj)
        card.rotation.y = s.time * 1.7
        card.position.y = 1.21 + 0.09 * Math.sin(s.time * 3)
        beacon.rotation.y = s.time * 2
      })
    } else if (obj.type === 'L') {
      box(o, graphite, 0, 1.36, 0, 1.34, 2.72, 1.08, 0.06)
      box(o, steel(0x26516b), 0, 1.34, 0.54, 1.2, 2.51, 0.07)
      for (let i = 0; i < 7; i++) box(o, rubber, 0, 2.12 - i * 0.068, 0.592, 0.83, 0.035, 0.04)
      box(o, cyan, 0, 2.49, 0.59, 1, 0.044, 0.03)
      panel(o, sign('HIDE', '#3deaff'), 0, 1.47, 0.592, 0.87, 0.26)
      box(o, rubber, 0.44, 1.09, 0.63, 0.07, 0.38, 0.14)
    } else if (obj.type === 'P') {
      box(o, rubber, 0, 1.55, 0, 1.35, 1.98, 0.3)
      box(o, alloy, 0, 1.54, 0.16, 1.19, 1.8, 0.05)
      box(o, graphite, 0, 1.37, 0.22, 0.66, 0.88, 0.15)
      panel(o, sign('POWER', '#130e09', '#ffbe3a'), 0, 2.13, 0.2, 1, 0.28)
      const handle = box(o, amber, 0, 1.1, 0.4, 0.62, 0.18, 0.27)
      decorations.push((s) => {
        handle.position.y = s.powered ? 1.65 : 1.1
        handle.material = s.powered ? mint : amber
      })
    } else {
      box(o, rubber, 0, 1.56, 0, 3.13, 3.12, 0.21)
      for (const n of [-1, 1]) {
        box(o, alloy, n * 0.659, 1.35, 0.12, 1.28, 2.7, 0.085)
        box(o, graphite, n * 0.658, 1.83, 0.17, 0.97, 0.48, 0.04)
        box(o, graphite, n * 0.08, 1.27, 0.18, 0.1, 2.55, 0.04)
        const strip = box(o, red, n * 1.43, 1.39, 0.13, 0.056, 2.57, 0.06)
        decorations.push((s) => (strip.material = s.powered && s.cards.size === 5 ? mint : red))
      }
      panel(o, sign('EXIT', '#a2ffce', '#0b584c'), 0, 2.88, 0.14, 1.57, 0.39)
    }
  }
  return decorations
}
function robot(scene) {
  const body = group(scene, 0, 0, 0)
  const chest = group(body, 0, 1.3, 0)
  box(chest, rubber, 0, 0.08, 0, 0.56, 0.68, 0.45, 0.11)
  for (let j = 0; j < 3; j++)
    box(chest, graphite, 0, -0.18 + 0.11 * j, 0.135, 0.53, 0.092, 0.248, 0.03)
  box(chest, alloy, 0, 0.41, 0, 0.99, 0.55, 0.57, 0.12)
  for (const n of [-1, 1]) {
    box(chest, graphite, n * 0.24, 0.46, 0.23, 0.51, 0.34, 0.28, 0.07).rotation.z = n * 0.18
    box(chest, red, n * 0.31, 0.47, 0.38, 0.105, 0.024, 0.023)
  }
  const head = group(chest, 0, 0.92, 0.09)
  box(head, graphite, 0, 0, 0, 0.55, 0.59, 0.56, 0.13)
  box(head, rubber, 0, -0.02, 0.23, 0.5, 0.28, 0.21, 0.07)
  box(head, alloy, 0, -0.2, 0.208, 0.31, 0.24, 0.21, 0.05)
  for (let n of [-1, 1])
    box(head, red, n * 0.125, 0.014, 0.341, 0.25, 0.038, 0.028).rotation.z = n * 0.14
  glow(head, 0xff0800, 0, 0.02, 0.39, 1.42, 0.33, 0.98)
  const lamp = new T.PointLight(0xff1322, 7, 4)
  head.add(lamp)
  lamp.position.set(0, 0.01, 0.54)
  const legs = [],
    arms = []
  for (let n of [-1, 1]) {
    const arm = group(chest, n * 0.63, 0.46, 0),
      leg = group(body, n * 0.245, 1.1, 0)
    arms.push(arm)
    legs.push(leg)
    box(arm, alloy, 0, 0, 0, 0.41, 0.42, 0.61, 0.1)
    box(arm, rubber, 0, -0.42, 0, 0.21, 0.62, 0.26, 0.06)
    box(arm, graphite, 0, -0.76, 0.073, 0.31, 0.51, 0.38, 0.08).rotation.x = -0.26
    box(arm, rubber, 0, -1.06, 0.17, 0.24, 0.29, 0.24, 0.06)
    box(leg, graphite, 0, -0.29, 0, 0.37, 0.52, 0.45, 0.08)
    box(leg, rubber, 0, -0.59, 0, 0.24, 0.32, 0.28, 0.06)
    box(leg, alloy, 0, -0.775, 0.04, 0.32, 0.42, 0.35, 0.07)
    box(leg, rubber, 0, -1, 0.075, 0.39, 0.2, 0.58, 0.05)
  }
  return (h) => {
    body.position.set(h.x * 4, 0, h.z * 4)
    body.rotation.y = Math.PI - h.yaw
    chest.position.y = 1.3 + 0.043 * Math.sin(h.walk * 2)
    for (let j = 0; j < 2; j++) {
      legs[j].rotation.x = 0.49 * Math.sin(h.walk + j * Math.PI)
      arms[j].rotation.x = -legs[j].rotation.x * 0.8
    }
  }
}
export function makeWorld(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  })
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(74, 1, 0.035, 65)
  scene.background = new T.Color(0x081722)
  scene.fog = new T.FogExp2(0x0c2131, 0.068)
  scene.add(cam)
  const ambient = new T.HemisphereLight(0xc3ebff, 0x536a82, 1.35)
  scene.add(ambient)
  const overhead = new T.DirectionalLight(0xbcdeff, 0.85)
  overhead.position.set(4, 9, 2)
  scene.add(overhead)
  const torch = new T.SpotLight(0xe6f6ff, 52, 23, 0.53, 0.58, 1.55)
  cam.add(torch, torch.target)
  torch.position.set(0.165, -0.145, -0.48)
  torch.target.position.set(0, 0, -5)
  const hand = group(cam, 0.204, -0.164, -0.31)
  for (const [z, r, l, m] of [
    [0.05, 0.04, 0.23, graphite],
    [-0.078, 0.054, 0.086, alloy],
    [-0.132, 0.059, 0.045, rubber],
  ]) {
    add(hand, new T.CylinderGeometry(r, r, l, 24), m, 0, 0, z).rotation.x = Math.PI / 2
  }
  for (let k = 0; k < 8; k++) {
    add(
      hand,
      new T.CylinderGeometry(0.043, 0.043, 0.006, 20),
      rubber,
      0,
      0,
      0.026 + k * 0.013,
    ).rotation.x = Math.PI / 2
  }
  for (let k = 0; k < 4; k++) {
    add(
      hand,
      new T.CylinderGeometry(0.056, 0.056, 0.006, 24),
      graphite,
      0,
      0,
      -0.055 - k * 0.013,
    ).rotation.x = Math.PI / 2
  }
  add(
    hand,
    new T.CylinderGeometry(0.055, 0.055, 0.006, 24),
    steel(0xbb682b),
    0,
    0,
    -0.044,
  ).rotation.x = Math.PI / 2
  const led = box(hand, mint, 0, 0.041, 0.002, 0.012, 0.004, 0.029)
  facility(scene)
  const decorations = props(scene),
    animate = robot(scene)
  function resize() {
    renderer.setPixelRatio(Math.min(1.5, devicePixelRatio, 1700 / innerWidth))
    renderer.setSize(innerWidth, innerHeight, false)
    cam.aspect = innerWidth / innerHeight
    cam.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize', resize)
  return (s) => {
    const p = s.player,
      t = s.time,
      bob = Math.sin(s.steps * 2) * 0.033
    cam.position.set(p.x * 4, (p.crouch ? 1.03 : 1.64) + p.jump + bob, p.z * 4)
    cam.rotation.set(p.pitch, -p.yaw, 0, 'YXZ')
    torch.visible = p.light
    hand.visible = !p.hidden
    led.material = p.light ? mint : red
    hand.position.y = -0.164 + bob * 0.17 + 0.002 * Math.sin(t * 2)
    ambient.intensity = (s.powered ? 1.93 : 1.2) + 0.045 * Math.sin(t * 12)
    animate(s.hunter)
    decorations.forEach((fn) => fn(s))
    renderer.render(scene, cam)
  }
}
