// Adapted from Siddharth Meena's theme-fx (1e4bc8b), MIT.
// See assets/theme-fx-LICENSE.txt. Coordinates are relative to the toggle.
// T is normalized transition time. Physics steps use seconds.
const TAU = 2 * Math.PI
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const lerp = (a, b, t) => a + (b - a) * t
const hash = (x, y) => {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
const noise = (x, y) => {
  const i = Math.floor(x)
  const j = Math.floor(y)
  const f = x - i
  const g = y - j
  const u = f * f * (3 - 2 * f)
  const v = g * g * (3 - 2 * g)
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v)
}
function rng(seed) {
  let s = seed
  return () => ((s = (s * 16807) % 2147483647) / 2147483647)
}

export const ring = (x, tau, w) => (x <= 0 ? 0 : Math.exp(-x / tau) * Math.sin(x * w))

export function plan(list, unit) {
  const far = Math.hypot(innerWidth, innerHeight)
  const r = rng(7717)
  const order = list
    .map((p) => ({ ...p, d: Math.hypot(p.x, p.y) }))
    .sort((a, b) => a.d - b.d)
    .map((p, i) => ({ ...p, rank: i + (r() - 0.5) * 5 }))
    .sort((a, b) => a.rank - b.rank)
  let t = 0
  return order.map((p, i) => {
    // two or three go together, then a beat
    t += i % 3 === 0 ? 0.05 + 0.025 * r() : 0.01 + 0.012 * r()
    const t0 = i === 0 ? 0.018 : t
    const th = t0 + 0.075 + (p.d / far) * 0.105
    const tr = th + 0.055 + 0.06 * r()
    const te = tr + 0.15 + (p.d / far) * 0.1
    const a = Math.atan2(p.y, p.x)
    return {
      ...p, unit, a, t0, th, tr, te,
      seed: r(),
      side: r() > 0.5 ? 1 : -1,
      arc: 0.1 + 0.2 * r(),
      spin: (r() - 0.5) * 1.9,
      pull: (16 + 16 * r()) * unit,
      fat: (7 + 6 * r()) * unit,
      claws: Array.from({ length: 4 }, (_, k) => ({ a: (k / 4) * TAU + (r() - 0.5) * 1.3, len: 0.3 + 1.05 * r() ** 1.4, curl: (r() - 0.5) * 4.4, fat: (1.6 + 4.2 * r() ** 1.6) * unit, seed: r() })),
      rope: null
    }
  })
}

export const tipAt = (me, g, t, out) => {
  const tx = g.x
  const ty = g.y
  const bx = Math.cos(g.a)
  const by = Math.sin(g.a)
  if (t <= g.th) {
    const u = clamp((t - g.t0) / (g.th - g.t0)) ** 1.5
    const side = Math.sin(u * Math.PI) * g.arc * 0.5 * g.side * g.d
    out[0] = lerp(me.ox, tx, u) - by * side
    out[1] = lerp(me.oy, ty, u) + bx * side
  } else if (t <= g.tr) {
    const u = (t - g.th) / (g.tr - g.th)
    const slip = (Math.floor(u * 3) + clamp((u * 3 % 1) * 4)) / 4 + 0.25 * u
    const e = g.pull * slip + ring(t - g.th, 0.02, 120) * 5 * g.unit
    out[0] = tx - bx * e
    out[1] = ty - by * e
  } else {
    const u = clamp((t - g.tr) / (g.te - g.tr))
    const k = u ** 1.7
    const side = Math.sin(Math.min(1, u * 1.05) * Math.PI) * g.arc * -g.side * g.d * 0.8
    out[0] = lerp(tx - bx * g.pull, me.ox, k) - by * side
    out[1] = lerp(ty - by * g.pull, me.oy, k) + bx * side
  }
  return out
}

const tip = [0, 0]
const JOINTS = 11
function rope(me, g, dt) {
  const T = me.T
  if (T <= g.t0 || T >= g.te + 0.05) {
    g.rope = null
    return
  }
  tipAt(me, g, T, tip)
  const [x, y] = tip
  const { unit } = me
  // Pin every first joint to the symbol, even as the ink spreads.
  const { ox, oy } = me
  const dx = x - ox
  const dy = y - oy
  const d = Math.hypot(dx, dy) || 1
  const nx = -dy / d
  const ny = dx / d
  const taut = T > g.th && T < g.tr ? 1 : T >= g.tr ? 0.25 : 0
  const curl = (1 - taut) * d * g.arc * 0.55 * g.side * (T < g.th ? 1 : -1.3)
  const hum = ring(T - g.th, 0.05, 190) * 11 * unit + ring(T - g.tr, 0.07, 90) * 30 * unit
  const fresh = !g.rope
  g.rope ||= { p: new Float32Array(JOINTS * 2), v: new Float32Array(JOINTS * 2) }
  const { p, v } = g.rope
  for (let j = 0; j < JOINTS; j++) {
    const s = j / (JOINTS - 1)
    const b = Math.sin(s * Math.PI)
    const w = (noise(s * 5 + g.seed * 50, me.sec * 3) - 0.5) * 2 * Math.min(d * 0.16, 50 * unit) * b * (1 - taut * 0.72)
    const off = curl * b * (0.6 + 0.8 * s) + w + hum * Math.sin(s * TAU)
    const rx = ox + dx * s + nx * off
    const ry = oy + dy * s + ny * off
    const i = j * 2
    if (fresh || j === 0 || j === JOINTS - 1) {
      p[i] = rx
      p[i + 1] = ry
      v[i] = v[i + 1] = 0
      continue
    }
    const k = lerp(2600, 14000, taut)
    const damp = 2 * 0.34 * Math.sqrt(k)
    v[i] += ((rx - p[i]) * k - v[i] * damp) * dt
    v[i + 1] += ((ry - p[i + 1]) * k - v[i + 1] * damp) * dt
    p[i] += v[i] * dt
    p[i + 1] += v[i + 1] * dt
  }
}

const knot = (u, seed) => 0.72 + 0.62 * noise(u * 7 + seed, seed * 3.1) + 0.25 * noise(u * 19 + seed, 4)

const claw = new Float32Array(10)
function claws(s, me, g, on) {
  const { T, unit } = me
  const { p } = g.rope
  const e = (JOINTS - 1) * 2
  const head = Math.atan2(p[e + 1] - p[e - 3], p[e] - p[e - 4])
  const shut = clamp((T - g.th + 0.012) / 0.02)
  const near = Math.hypot(p[e] - me.ox, p[e + 1] - me.oy)
  const scale = T > g.tr ? clamp(near / (170 * unit) + 0.1, 0.1, 1) ** 0.8 : 1
  const turn = T > g.tr ? g.spin * clamp((T - g.tr) / (g.te - g.tr)) : 0
  for (const c of g.claws) {
    const wrap = Math.min(Math.abs(g.hx / (Math.cos(c.a) || 0.01)), Math.abs(g.hy / (Math.sin(c.a) || 0.01)), 78 * unit) + 12 * unit
    const open = Math.atan2(Math.sin(c.a - head), Math.cos(c.a - head)) * 0.42
    const a = lerp(head + open, c.a + turn, shut)
    const len = lerp(34 * unit, wrap, shut) * c.len * scale * on
    let x = p[e]
    let y = p[e + 1]
    for (let j = 0; j < 5; j++) {
      claw[j * 2] = x
      claw[j * 2 + 1] = y
      const k = a + c.curl * (j / 4) * (shut > 0.5 ? 1 : 0.3) + (noise(j * 2 + c.seed * 30, me.sec * 5) - 0.5) * 0.9
      x += (Math.cos(k) * len) / 4
      y += (Math.sin(k) * len) / 4
    }
    ribbon(s, claw, c.fat * scale * on, c.seed, false)
  }
}

// Stroke both sides of a variable-width strip on the site's pixel grid.
function ribbon(ctx, p, width, seed, ridge) {
  const end = p.length - 2
  function strip(offset, weight, color) {
    ctx.beginPath()
    for (const sign of [-1, 1]) {
      for (let j = 0; j <= end; j += 2) {
        const i = sign < 0 ? j : end - j
        const a = Math.max(0, i - 2), b = Math.min(end, i + 2)
        const dx = p[b] - p[a], dy = p[b+1] - p[a+1]
        const u = i / end
        const base = ridge ? .18 + .82 * clamp(u * 7) : 1
        const radius = base * width * knot(u, seed) * (1 - u * (ridge ? .78 : 1))
        const d = radius * (offset + sign * weight) / (Math.hypot(dx, dy) || 1)
        ctx.lineTo(p[i] - dy * d, p[i+1] + dx * d)
      }
    }
    ctx.fillStyle = color
    ctx.fill()
  }
  strip(0, 1, '#0d111e')
  if (ridge) strip(-.55, .12, '#465574')
}

export function drawRopes(ctx, items, clock, phase, seconds) {
  const dt = Math.min(.06, Math.max(0, seconds - clock.sec))
  const steps = Math.max(1, Math.ceil(dt / .008))
  const start = clock.T
  for (let step = 1; step <= steps; step++) {
    clock.T = lerp(start, phase, step / steps)
    clock.sec = seconds - dt * (1 - step / steps)
    for (const item of items) rope(clock, item, dt / steps)
  }
  for (const item of items) {
    if (!item.rope) continue
    const on = clamp((phase - item.t0) / .04) * clamp((item.te - phase) / .065)
    if (!on) continue
    ribbon(ctx, item.rope.p, item.fat * on, item.seed, true)
    claws(ctx, clock, item, on)
  }
}
