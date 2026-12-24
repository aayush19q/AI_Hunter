// Positions are in tile units. The renderer scales one tile to four metres.
export const grid = [
  '#################',
  '#K....#..P..#..K#',
  '#.##..#.###.#.#.#',
  '#..L....#H....#.#',
  '##.#.##.#.###...#',
  '#..#..#...#..L#.#',
  '#.###.###.#.###.#',
  '#K......#......K#',
  '#.#.###...###.#.#',
  '#.#..L#.#.#...#.#',
  '#...#...#...#...#',
  '#.#.###.###.###.#',
  '#.#...#..K..#..L#',
  '#.....E.S.......#',
  '#################',
]
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const cell = (p) => ({ x: Math.round(p.x), z: Math.round(p.z) })
export const key = (p) => Math.round(p.z) * grid[0].length + Math.round(p.x)
export const wall = (x, z) => (grid[Math.round(z)]?.[Math.round(x)] ?? '#') === '#'
export const directions = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
]
export const tiles = []
grid.forEach((row, z) =>
  [...row].forEach((type, x) => {
    if (type !== '#') tiles.push({ x, z, type })
  }),
)
export const find = (t) => tiles.find((p) => p.type === t)
export const items = tiles
  .filter((p) => 'KPLE'.includes(p.type))
  .map((p) => {
    const side = directions.findIndex(([a, b]) => wall(p.x + a, p.z + b))
    const [a, b] = directions[side < 0 ? 0 : side]
    const offset = p.type === 'K' ? 0 : p.type === 'L' ? 0.36 : 0.47
    return {
      ...p,
      x: p.x + a * offset,
      z: p.z + b * offset,
      angle: (-Math.max(side, 0) * Math.PI) / 2,
    }
  })
// A* with Manhattan distance, returning waypoints after the start tile.
export function path(start, end) {
  const first = cell(start),
    goal = cell(end)
  const frontier = [{ ...first, g: 0, f: 0, prev: null }],
    cost = new Map([[key(first), 0]])
  while (frontier.length) {
    frontier.sort((a, b) => b.f - a.f)
    let p = frontier.pop()
    if (key(p) === key(goal)) {
      const route = []
      while (p.prev) {
        route.unshift({ x: p.x, z: p.z })
        p = p.prev
      }
      return route
    }
    for (const [dx, dz] of directions) {
      const x = p.x + dx,
        z = p.z + dz,
        k = key({ x, z }),
        g = p.g + 1
      if (wall(x, z) || g >= (cost.get(k) ?? Infinity)) continue
      cost.set(k, g)
      frontier.push({ x, z, g, f: g + Math.abs(goal.x - x) + Math.abs(goal.z - z), prev: p })
    }
  }
  return []
}
export function sight(a, b, r = 0) {
  const n = Math.ceil(dist(a, b) * 24)
  for (let i = 1; i <= n; i++) {
    const x = a.x + ((b.x - a.x) * i) / n,
      z = a.z + ((b.z - a.z) * i) / n
    if (
      wall(x, z) ||
      (r && (wall(x + r, z + r) || wall(x - r, z + r) || wall(x + r, z - r) || wall(x - r, z - r)))
    )
      return false
  }
  return true
}
const tuning = {
  Story: { speed: 0.65, range: 2.75, grace: 20 },
  Normal: { speed: 0.94, range: 4, grace: 10 },
  Hard: { speed: 1.14, range: 5, grace: 4 },
}
export function createGame(level = 'Normal', history = {}) {
  return {
    player: {
      ...find('S'),
      yaw: 0,
      pitch: 0,
      energy: 1,
      jump: 0,
      vy: 0,
      light: true,
      hidden: null,
    },
    hunter: { ...find('H'), yaw: Math.PI, mode: 'Patrol', route: [], walk: 0, repath: 0, alert: 0 },
    level,
    config: tuning[level],
    time: 0,
    steps: 0,
    memory: { ...history },
    cards: new Set(),
    powered: false,
    last: key(find('S')),
    toast: '',
    until: 0,
    outcome: '',
    sound: () => {},
  }
}
function remember(s, k, n) {
  s.memory[k] = Math.min(12, (s.memory[k] || 0) + n)
}
function tell(s, msg) {
  s.toast = msg
  s.until = s.time + 2.4
}
export const active = (s, i) =>
  i.type === 'K' ? !s.cards.has(key(i)) : i.type === 'P' ? !s.powered : true
export function nearby(s) {
  const p = s.player
  return (
    p.hidden ||
    items
      .filter((i) => active(s, i) && dist(p, i) < (i.type === 'K' ? 0.54 : 0.65) && sight(p, i))
      .sort((a, b) => dist(p, a) - dist(p, b))[0]
  )
}
export function interact(s) {
  if (s.outcome) return
  const p = s.player,
    i = nearby(s),
    h = s.hunter
  if (!i) return
  if (p.hidden) {
    p.hidden = null
    return
  }
  switch (i.type) {
    case 'K':
      s.cards.add(key(i))
      tell(s, 'Keycard secured   •   ' + s.cards.size + ' / 5')
      break
    case 'P':
      s.powered = true
      tell(s, 'Power restored')
      break
    case 'E':
      if (s.cards.size === 5 && s.powered) s.outcome = 'Escaped'
      else {
        tell(s, 'Locked   •   Requires five cards and power')
        return
      }
      break
    case 'L':
      if (h.mode === 'Chase' && sight(h, p)) {
        tell(s, 'Break line of sight first')
        return
      }
      p.hidden = i
      p.light = false
      remember(s, key(i), 3)
      tell(s, 'Hidden   •   Reusing lockers draws attention')
      return
  }
  s.sound('pickup', 0.36)
}
function canStand(p) {
  const r = 0.094
  return (
    ![r, -r].some((a) => [r, -r].some((b) => wall(p.x + a, p.z + b))) &&
    !items.some((i) => i.type === 'L' && Math.abs(i.x - p.x) < 0.225 && Math.abs(i.z - p.z) < 0.225)
  )
}
function move(s, keys, dt) {
  const p = s.player
  let dx = +keys.has('KeyD') - keys.has('KeyA'),
    dz = +keys.has('KeyW') - +keys.has('KeyS')
  if (p.hidden) dx = dz = 0
  p.crouch = keys.has('KeyC')
  p.running = !!(dx || dz) && !p.crouch && keys.has('ShiftLeft') && !p.tired
  p.energy = Math.min(1, Math.max(0, p.energy + dt * (p.running ? -0.165 : 0.105)))
  if (!p.energy) p.tired = true
  if (p.energy > 0.28) p.tired = false
  if (keys.has('Space') && !p.hidden && !p.crouch && p.jump === 0) p.vy = 3.1
  p.vy -= dt * 10
  p.jump = Math.max(0, p.jump + p.vy * dt)
  if (!p.jump) p.vy = 0
  const d = (dt * (p.crouch ? 0.44 : p.running ? 1.39 : 0.81)) / (Math.hypot(dx, dz) || 1)
  const x = p.x + d * (dx * Math.cos(p.yaw) + dz * Math.sin(p.yaw))
  const z = p.z + d * (dx * Math.sin(p.yaw) - dz * Math.cos(p.yaw))
  const old = { x: p.x, z: p.z }
  if (canStand({ x, z: p.z })) p.x = x
  if (canStand({ x: p.x, z })) p.z = z
  p.moving = dist(p, old) > 0
  s.steps += dist(p, old) * 8
  if (key(p) !== s.last) {
    s.last = key(p)
    remember(s, s.last, 1)
  }
}
// Bounded visit counts bias patrol destinations. The robot gets no live position
// update during patrol. It only sees the player through an unobstructed cone.
export function choosePatrol(s, random = Math.random) {
  const candidates = tiles.filter((t) => dist(t, s.hunter) > 1.5)
  const weights = candidates.map((t) => 1 + (s.memory[key(t)] || 0) * 2.5)
  let roll = random() * weights.reduce((a, b) => a + b, 0)
  return candidates.find((_, i) => (roll -= weights[i]) < 0) || candidates.at(-1)
}
function hunt(s, dt) {
  const h = s.hunter,
    p = s.player,
    c = s.config,
    d = dist(p, h)
  if (s.time < c.grace) {
    h.mode = 'Standby'
    return
  }
  const clear = sight(h, p),
    facing = ((p.x - h.x) * Math.sin(h.yaw) - (p.z - h.z) * Math.cos(h.yaw)) / (d || 1)
  const sees =
    !p.hidden &&
    clear &&
    (d < 0.78 ||
      (d < c.range * (p.light ? 1.35 : p.crouch ? 0.55 : 0.88) &&
        (facing > 0.34 || h.mode === 'Chase')))
  const hears = !p.hidden && p.moving && d < (p.running ? 3.7 : p.crouch ? 0 : 0.95)
  if (!p.hidden && d < 0.36 && clear) {
    s.outcome = 'Caught'
    return
  }
  if (p.hidden && dist(h, p.hidden) < 0.51 && (s.memory[key(p.hidden)] || 0) >= 6) {
    s.outcome = 'Caught'
    s.reason = 'The Hunter checked your reused locker.'
    return
  }
  h.repath -= dt
  h.alert -= dt
  if (sees || hears) {
    if (sees && h.mode !== 'Chase') h.repath = 0
    h.mode = sees ? 'Chase' : 'Investigate'
    h.alert = sees ? 4 : 2.5
    h.target = { x: p.x, z: p.z }
  } else if (h.alert > 0) h.mode = 'Search'
  else if (h.mode !== 'Patrol') {
    h.mode = 'Patrol'
    h.target = null
    h.repath = 0
  }
  if (!h.target) {
    h.target = choosePatrol(s)
    h.repath = 0
  }
  if (h.repath <= 0) {
    h.repath = 0.32
    h.route = path(h, h.target)
    if (!h.route.length || sight(h, h.target, 0.09)) h.route = [h.target]
    else if (!sight(h, h.route[0], 0.09)) h.route.unshift(cell(h))
  }
  let target = h.route[0]
  if (!target || dist(h, h.target) < 0.055) {
    if (h.mode === 'Patrol') h.target = null
    h.yaw += dt * 1.8
    return
  }
  const distance = dist(h, target),
    step = Math.min(distance, dt * c.speed * (sees ? 1 : h.mode === 'Patrol' ? 0.52 : 0.74))
  const angle = Math.atan2(target.x - h.x, h.z - target.z)
  h.yaw += Math.atan2(Math.sin(angle - h.yaw), Math.cos(angle - h.yaw)) * Math.min(1, dt * 9)
  h.x += step * Math.sin(angle)
  h.z -= step * Math.cos(angle)
  const beat = Math.floor(h.walk / Math.PI)
  h.walk += step * 9
  if (Math.floor(h.walk / Math.PI) > beat && d < 5) s.sound('step', 0.86 * (1 - d / 5))
  if (distance - step < 0.01) h.route.shift()
}
export function update(s, keys, dt) {
  if (s.outcome) return
  s.time += dt
  move(s, keys, dt)
  hunt(s, dt)
}
