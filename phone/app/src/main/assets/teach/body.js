// The rider's body, worked out from balance instead of drawn by hand.
// Axes: x = along the board (towards the nose), y = up, z = down the hill. Lengths in metres.
// Everything hangs on one rule: the centre of mass stands over the pressed edge, and while the
// rider slows down or speeds up it leans the way the push of the snow leans.

export const G = 9.81
export const RAD = Math.PI / 180
export const BODY = { shank: 0.43, thigh: 0.43, hip: 0.09, trunk: 0.5, head: 0.17, upper: 0.29, fore: 0.26, hand: 0.09, shoulder: 0.185 }
export const BOARD = { len: 1.52, half: 0.127, stance: 0.26, ankleUp: 0.135, ankleIn: 0.062, front: 15, back: -9 }
// share of the body's mass and where it sits along the part (after de Leva, rounded)
const MASS = { trunk: 0.43, head: 0.075, upper: 0.027, fore: 0.022, thigh: 0.14, shank: 0.043, foot: 0.014 }

const V = (x, y, z) => ({ x, y, z })
const add = (a, b, k = 1) => V(a.x + b.x * k, a.y + b.y * k, a.z + b.z * k)
const sub = (a, b) => V(a.x - b.x, a.y - b.y, a.z - b.z)
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z
const cross = (a, b) => V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x)
const size = (a) => Math.sqrt(dot(a, a))
const unit = (a) => { const l = size(a) || 1; return V(a.x / l, a.y / l, a.z / l) }
const mix = (a, b, t) => V(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t)
export const vec = { V, add, sub, dot, cross, size, unit, mix }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

// slope and board directions; side = 1 stands on the heel edge facing down, -1 on the toe edge facing up
export function frames(theta, edge, turn = 0) {
  const s = V(0, -Math.sin(theta), Math.cos(theta)) // down the slope
  const n = V(0, Math.cos(theta), Math.sin(theta)) // out of the snow
  const across = add(add(V(0, 0, 0), s, Math.cos(edge)), n, Math.sin(edge)) // from the heel edge to the toe edge
  const up = add(add(V(0, 0, 0), s, -Math.sin(edge)), n, Math.cos(edge)) // out of the top of the board
  let along = V(1, 0, 0)
  let acr = across
  if (turn) { along = add(add(V(0, 0, 0), V(1, 0, 0), Math.cos(turn)), across, Math.sin(turn)); acr = unit(cross(up, along)); acr = V(-acr.x, -acr.y, -acr.z); if (dot(acr, across) < 0) acr = V(-acr.x, -acr.y, -acr.z) }
  return { s, n, across: acr, up, along }
}

function bend(a, c, l1, l2, pole) { // the joint between two parts, bent towards "pole"
  const d = sub(c, a)
  const dist = clamp(size(d), Math.abs(l1 - l2) + 0.001, l1 + l2 - 0.001)
  const dir = unit(d)
  const along = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist)
  const out = Math.sqrt(Math.max(0, l1 * l1 - along * along))
  const side = unit(sub(pole, V(dir.x * dot(pole, dir), dir.y * dot(pole, dir), dir.z * dot(pole, dir))))
  return add(add(a, dir, along), side, out)
}

export const angleAt = (a, b, c) => Math.acos(clamp(dot(unit(sub(a, b)), unit(sub(c, b))), -1, 1)) / RAD

/**
 * theta: slope, edge: board against the snow (both radians), acc: speeding up (+) or slowing (-) in m/s2,
 * knee: wanted knee angle in degrees (180 = straight), ankle: wanted lean of the shin from the board's upright,
 * waist: extra bend at the waist in degrees (a mistake), shift: hips towards the nose in metres (a mistake),
 * free: do not put the body in balance (a mistake that ends in a fall)
 */
export function pose({ theta, edge, acc = 0, knee = 140, ankle = 15, trunk = 14, waist = 0, shift = 0, turn = 0, free = null, arms = 0, look = 0 }) {
  const f = frames(theta, edge, turn)
  const heel = V(0, 0, 0) // the pressed edge, on the snow
  const foot = (k) => add(add(add(heel, f.along, k * BOARD.stance), f.across, BOARD.ankleIn), f.up, BOARD.ankleUp)
  const feet = [foot(1), foot(-1)]
  const aim = [BOARD.front, BOARD.back].map((a) => unit(add(add(V(0, 0, 0), f.across, Math.cos(a * RAD)), f.along, Math.sin(a * RAD))))
  const deg = edge / RAD
  const press = clamp(0.045 - deg * 0.0016, 0.008, 0.045) // how far in from the edge the snow carries
  const spot = add(heel, f.across, press)
  const lean = unit(V(0, G - acc * Math.sin(theta), acc * Math.cos(theta)))
  const splay = (BOARD.stance - BODY.hip) / 0.78
  const short = Math.sqrt(1 - splay * splay)
  const mid = mix(feet[0], feet[1], 0.5)

  const build = (sig, kap, tau) => {
    const shin = Math.atan2(f.up.z, f.up.y) + sig // angle from upright, downhill positive
    const th = shin - (Math.PI - kap)
    const hips = V(shift, mid.y + (BODY.shank * Math.cos(shin) + BODY.thigh * Math.cos(th)) * short, mid.z + (BODY.shank * Math.sin(shin) + BODY.thigh * Math.sin(th)) * short)
    const bendW = waist * RAD
    const low = V(0, Math.cos(tau * 0.55), Math.sin(tau * 0.55))
    const upAng = tau * 1.25 + bendW
    const high = V(-shift * 0.35, Math.cos(upAng), Math.sin(upAng))
    const waistP = add(hips, low, BODY.trunk * 0.4)
    const neck = add(waistP, unit(high), BODY.trunk * 0.6)
    const nod = upAng * 0.45 + look
    const head = add(neck, V(0, Math.cos(nod), Math.sin(nod)), BODY.head)
    const knees = [0, 1].map((i) => {
      const h = add(hips, V(1, 0, 0), i ? -BODY.hip : BODY.hip)
      return bend(feet[i], h, BODY.shank, BODY.thigh, add(aim[i], V(i ? -1 : 1, 0, 0), 0.12))
    })
    const hipsP = [add(hips, V(BODY.hip, 0, 0)), add(hips, V(-BODY.hip, 0, 0))]
    const fwd = V(0, -Math.sin(upAng), Math.cos(upAng))
    const upT = V(0, Math.cos(upAng), Math.sin(upAng))
    const hands = []
    const elbows = []
    const shoulders = []
    for (const k of [1, -1]) {
      const sh = add(add(neck, V(k, 0, 0), BODY.shoulder), upT, -0.045)
      const reach = V(k * (0.62 + arms * 0.2), -0.68 + arms * 0.5, 0.3)
      const el = add(sh, unit(reach), BODY.upper)
      const ha = add(el, unit(V(k * (0.72 - arms * 0.1), -0.2 + arms * 0.45, 0.62)), BODY.fore)
      shoulders.push(sh); elbows.push(el); hands.push(ha)
    }
    return { hips, waistP, neck, head, knees, hipsP, shoulders, elbows, hands, fwd, upT }
  }
  const centre = (j) => {
    let p = V(0, 0, 0)
    let m = 0
    const put = (k, a) => { p = add(p, a, k); m += k }
    put(MASS.trunk, mix(j.hips, j.neck, 0.48)); put(MASS.head, j.head)
    for (const i of [0, 1]) {
      put(MASS.thigh, mix(j.hipsP[i], j.knees[i], 0.41)); put(MASS.shank, mix(j.knees[i], feet[i], 0.44)); put(MASS.foot, feet[i])
      put(MASS.upper, mix(j.shoulders[i], j.elbows[i], 0.55)); put(MASS.fore, mix(j.elbows[i], j.hands[i], 0.6))
    }
    return V(p.x / m, p.y / m, p.z / m)
  }
  const off = (c) => { const h = (c.y - spot.y) / lean.y; return c.z - (spot.z + lean.z * h) } // how far the body is down the hill from balance
  const lean4 = (sig, kap) => { // the lean of the back that puts the body in balance
    let a = -0.5
    let b = 1.5
    for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (off(centre(build(sig, kap, m))) > 0) b = m; else a = m }
    return (a + b) / 2
  }
  let best
  if (free) {
    best = { sig: ankle * RAD, kap: knee * RAD, tau: free.trunk * RAD }
  } else {
    const cost = (sig, kap) => {
      const tau = lean4(sig, kap)
      const a = sig / RAD - ankle
      const k = kap / RAD - knee
      const t = tau / RAD - trunk
      const over = Math.max(0, sig / RAD - 27) * 2 + Math.max(0, 7 - sig / RAD) * 2
      return { c: (a / 5) ** 2 + (k / 16) ** 2 + (t / 9) ** 2 + over * over, tau }
    }
    let sig = ankle * RAD
    let kap = knee * RAD
    let step = 8 * RAD
    let now = cost(sig, kap)
    while (step > 0.15 * RAD) {
      let moved = false
      for (const [ds, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        const s2 = sig + ds * step
        const k2 = clamp(kap + dk * step, 85 * RAD, 172 * RAD)
        const c = cost(s2, k2)
        if (c.c < now.c - 1e-9) { sig = s2; kap = k2; now = c; moved = true }
      }
      if (!moved) step /= 2
    }
    best = { sig, kap, tau: now.tau }
  }
  const j = build(best.sig, best.kap, best.tau)
  const com = centre(j)
  return { ...j, feet, aim, frame: f, com, spot, lean, off: off(com), ankle: best.sig / RAD, knee: best.kap / RAD, trunk: best.tau / RAD, edge, theta, acc }
}

// how the snow holds the board: the higher the edge, the harder it brakes
export const SLOPE = 14 * RAD
export const HOLD = 10 // degrees of edge that keep the speed on this slope
export const pull = (edgeDeg, theta = SLOPE) => G * Math.sin(theta) * (1 - Math.pow(Math.max(0, edgeDeg) / HOLD, 1.35))
