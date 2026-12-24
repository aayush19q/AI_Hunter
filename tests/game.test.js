import test from 'node:test'
import assert from 'node:assert/strict'
import {
  tiles,
  items,
  path,
  createGame,
  update,
  interact,
  find,
  cell,
  key,
  wall,
  dist,
  choosePatrol,
} from '../src/simulation.js'
function advance(s, time, keys = []) {
  const held = new Set(keys)
  for (let i = 0; i < time * 60; i++) update(s, held, 1 / 60)
}
test('every floor tile is reachable by legal cardinal steps', () => {
  for (const target of tiles) {
    let p = find('S')
    for (const next of path(p, target)) {
      assert.equal(dist(p, next), 1)
      assert.equal(wall(next.x, next.z), false)
      p = next
    }
    assert.equal(key(p), key(target))
  }
})
test('all five distinct cards and electricity are required for escape', () => {
  const s = createGame()
  function use(tile) {
    Object.assign(s.player, cell(tile))
    interact(s)
  }
  use(find('E'))
  assert.equal(s.outcome, '')
  for (const i of items.filter((i) => i.type === 'K')) {
    use(i)
    use(i)
  }
  assert.equal(s.cards.size, 5)
  use(find('E'))
  assert.equal(s.outcome, '')
  use(find('P'))
  assert.ok(s.powered)
  use(find('E'))
  assert.equal(s.outcome, 'Escaped')
})
test('walls prevent direct pursuit and player movement', () => {
  const s = createGame()
  s.player.yaw = 0
  s.time = 11
  Object.assign(s.hunter, { x: 8, z: 10, yaw: Math.PI })
  advance(s, 0.1)
  assert.equal(s.hunter.mode, 'Patrol')
  advance(s, 2, ['KeyW'])
  assert.ok(s.player.z > 11.5)
})
test('Hunter spots, chases and catches a stationary player', () => {
  const s = createGame()
  s.time = 11
  Object.assign(s.hunter, { x: 10, z: 13, yaw: -Math.PI / 2 })
  advance(s, 0.1)
  assert.equal(s.hunter.mode, 'Chase')
  advance(s, 3)
  assert.equal(s.outcome, 'Caught')
})
test('sprinting behind the robot leads to an investigation', () => {
  const s = createGame()
  s.time = 11
  Object.assign(s.hunter, { x: 10, z: 13, yaw: Math.PI / 2 })
  advance(s, 0.05, ['KeyA', 'ShiftLeft'])
  assert.equal(s.hunter.mode, 'Investigate')
})
test('hiding works once but revisiting a locker risks capture', () => {
  const s = createGame()
  s.time = 11
  Object.assign(s.player, find('L'))
  interact(s)
  assert.ok(s.player.hidden)
  Object.assign(s.hunter, find('L'))
  advance(s, 0.05)
  assert.equal(s.outcome, '')
  interact(s)
  interact(s)
  advance(s, 0.05)
  assert.equal(s.outcome, 'Caught')
})
test('remembered locations have higher patrol probability', () => {
  const s = createGame(),
    target = key(find('S'))
  function count() {
    let n = 0
    for (let i = 0; i < 500; i++) if (key(choosePatrol(s, () => i / 500)) === target) n++
    return n
  }
  const initial = count()
  s.memory[target] = 9
  assert.ok(count() > initial * 5)
})

test('a walking route can succeed or be intercepted under different patrols', () => {
  const original = Math.random
  const outcomes = new Set()
  const move = new Set(['KeyW'])
  try {
    for (let run = 1; run <= 16; run++) {
      const s = createGame('Story')
      let seed = run * 12345
      Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
      for (const [x, z] of [
        [9, 12],
        [15, 7],
        [15, 1],
        [9, 1],
        [1, 1],
        [1, 7],
        [6, 13],
      ]) {
        for (const next of path(s.player, { x, z })) {
          for (let i = 0; dist(s.player, next) > 0.015 && i < 100 && !s.outcome; i++) {
            s.player.yaw = Math.atan2(next.x - s.player.x, s.player.z - next.z)
            update(s, move, 1 / 60)
          }
          if (s.outcome) break
          assert.ok(dist(s.player, next) < 0.016, 'Walking route obstructed')
        }
        if (s.outcome) break
        interact(s)
      }
      outcomes.add(s.outcome)
    }
    assert.deepEqual(outcomes, new Set(['Escaped', 'Caught']))
  } finally {
    Math.random = original
  }
})
