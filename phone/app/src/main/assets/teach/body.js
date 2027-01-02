// The rider's body, worked out from balance instead of drawn by hand.
// World axes: x = across the hill, y = up, z = down the hill. Lengths in metres, angles in radians unless a name says otherwise.
// One rule carries everything: the centre of mass stands over the spot that carries the weight, along the line
// in which the snow pushes back. That line is upright at an even speed and leans while braking or turning.

export const G = 9.81
export const RAD = Math.PI / 180
export const BODY = { shank: 0.43, thigh: 0.43, hip: 0.09, trunk: 0.5, head: 0.17, upper: 0.29, fore: 0.26, shoulder: 0.185 }
export const BOARD = { len: 1.52, half: 0.127, stance: 0.26, ankleUp: 0.135, front: 15, back: -9 }
export const SKI = { len: 1.56, half: 0.042, ankleUp: 0.15, gap: 0.14, lean: 17 }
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
const O = V(0, 0, 0)
const sum = (...list) => list.reduce((p, [v, k]) => add(p, v, k), O) // sum([v, factor], ...)
export const vec = { V, add, sub, dot, cross, size, unit, mix, sum }
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const soft = (v) => v / Math.sqrt(1 + v * v)

/** The snow: s = down the slope, n = out of the snow, X = across. */
export function snow(theta) { return { X: V(1, 0, 0), s: V(0, -Math.sin(theta), Math.cos(theta)), n: V(0, Math.cos(theta), Math.sin(theta)) } }
/** A direction in the snow: 0 = across (to +x), 90 degrees = straight down. */
export const toward = (w, heading) => sum([w.X, Math.cos(heading)], [w.s, Math.sin(heading)])

/** The board. heading: where the nose points; edge > 0 stands on the heel edge, < 0 on the toe edge. */
export function boardFrame(theta, heading, edge) {
  const w = snow(theta)
  const along = toward(w, heading)
  const side = toward(w, heading + Math.PI / 2) // the toe side, flat in the snow
  const across = sum([side, Math.cos(edge)], [w.n, Math.sin(edge)])
  const up = sum([side, -Math.sin(edge)], [w.n, Math.cos(edge)])
  const mid = add(O, w.n, BOARD.half * Math.abs(Math.sin(edge))) // the lower edge rests on the snow
  return { ...w, along, side, across, up, mid }
}
/** One ski. heading: where the tip points; edge > 0 tips it onto its left edge. at: metres to the left and ahead. */
export function skiFrame(theta, heading, edge, at) {
  const w = snow(theta)
  const along = toward(w, heading)
  const side = toward(w, heading - Math.PI / 2) // to the left of the ski
  const left = sum([side, Math.cos(edge)], [w.n, -Math.sin(edge)])
  const up = sum([side, Math.sin(edge)], [w.n, Math.cos(edge)])
  const mid = sum([at.left, at.l], [at.ahead, at.f], [w.n, SKI.half * Math.abs(Math.sin(edge))])
  return { ...w, along, side, across: left, up, mid }
}

function bend(a, c, l1, l2, pole) { // the joint between two parts, bent towards "pole"
  const d = sub(c, a)
  const dist = clamp(size(d), Math.abs(l1 - l2) + 0.001, l1 + l2 - 0.0005)
  const dir = unit(d)
  const along = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist)
  const out = Math.sqrt(Math.max(0, l1 * l1 - along * along))
  const side = unit(add(pole, dir, -dot(pole, dir)))
  return add(add(a, dir, along), side, out)
}
export const angleAt = (a, b, c) => Math.acos(clamp(dot(unit(sub(a, b)), unit(sub(c, b))), -1, 1)) / RAD

/**
 * Puts a body on two feet.
 * fwd, left: where the body faces and its left, flat in the snow. n: out of the snow.
 * feet: [left, right], each { p: ankle, aim: where the toes point, up: the sole's upright }.
 * spot: the place in the snow that carries the weight. acc: how the rider's speed changes, in m/s2, as a vector.
 * knee, ankle, trunk: the angles wanted, in degrees. They give way until the body is in balance.
 * lim: how far the ankle may bend, [least, most].
 * waist: extra bend at the waist. shift: hips to the left, off balance on purpose. twist: shoulders turned to the left.
 * ang: 0 = the back leans as the legs do, 1 = the back stays upright while the legs lean.
 * set: { f, r, l, trunk }: the hips are put there, no balance (falls, sitting). free: { trunk }: no balance, hips from the angles.
 * hands: [left, right], points to hold, or null.
 */
export function stand(o) {
  const { fwd, left, n, feet, spot, acc = O, knee = 140, ankle = 15, trunk = 12, lim = [7, 27], waist = 0, shift = 0, twist = 0, turnHips = 0, ang = 0, arms = 0, reach = 0, look = 0, gaze = 0, set = null, free = null, hands = null, poles = false, stiff = 1 } = o
  const L = unit(add(V(0, G, 0), acc)) // the way the snow pushes back
  const on = (v) => ({ f: dot(v, fwd), r: dot(v, n), l: dot(v, left) })
  const world = (f, r, l) => sum([fwd, f], [n, r], [left, l])
  const up0 = on(V(0, 1, 0))
  const pushes = on(L)
  const mid = on(mix(feet[0].p, feet[1].p, 0.5))
  const ups = on(add(feet[0].up, feet[1].up))
  const shinBase = Math.atan2(ups.f, ups.r)
  const sep = size(sub(feet[0].p, feet[1].p))
  const short = Math.sqrt(1 - clamp((sep / 2 - BODY.hip) / 0.78, -0.6, 0.6) ** 2)
  const base = Math.atan2(up0.f, up0.r) // upright, seen from the side of the body
  const at = on(spot)
  const tilt = pushes.l / pushes.r // how the push leans to the side, per metre of height
  const plumb = up0.l / up0.r
  const back = tilt + (plumb - tilt) * ang

  let corr = 0
  const build = (sig, kap, tau) => {
    const shin = shinBase + sig
    const th = shin - (Math.PI - kap)
    let h = { f: mid.f + (BODY.shank * Math.sin(shin) + BODY.thigh * Math.sin(th)) * short, r: mid.r + (BODY.shank * Math.cos(shin) + BODY.thigh * Math.cos(th)) * short }
    h.l = at.l + (h.r - at.r) * tilt + corr + shift
    if (set) h = { f: set.f, r: set.r, l: set.l || 0 }
    const hips = world(h.f, h.r, h.l)
    const lean = (a) => unit(add(world(Math.sin(a), Math.cos(a), 0), left, set ? set.side || 0 : back * Math.cos(a)))
    const low = lean(base + tau * 0.55)
    const upA = base + tau * 1.25 + waist * RAD
    const high = add(lean(upA), left, -shift * 0.35)
    const waistP = add(hips, low, BODY.trunk * 0.4)
    const upT = unit(high)
    const neck = add(waistP, upT, BODY.trunk * 0.6)
    // the hips and the shoulders each have their own "left"
    const facing = (turn, u) => { const f0 = sum([fwd, Math.cos(turn)], [left, Math.sin(turn)]); const f1 = unit(add(f0, u, -dot(f0, u))); return { f: f1, l: cross(u, f1) } }
    const pelvis = facing(turnHips, low)
    const chest = facing(twist, upT)
    const face = facing(gaze, unit(sum([n, 1], [fwd, Math.tan(clamp(upA * 0.45 + look, -1.2, 1.2))], [left, back * 0.5])))
    const head = add(neck, cross(face.f, face.l), BODY.head)
    const hipsP = [add(hips, pelvis.l, BODY.hip), add(hips, pelvis.l, -BODY.hip)]
    const knees = [0, 1].map((i) => bend(feet[i].p, hipsP[i], BODY.shank, BODY.thigh, sum([feet[i].aim, 1], [pelvis.f, 0.25], [feet[i].out || left, (i ? -1 : 1) * (feet[i].open === undefined ? 0.12 : feet[i].open)])))
    const shoulders = []
    const elbows = []
    const wrists = []
    for (const i of [0, 1]) {
      const k = i ? -1 : 1
      const sh = sum([neck, 1], [chest.l, k * BODY.shoulder], [upT, -0.045])
      let el
      let ha
      if (hands && hands[i]) {
        ha = hands[i]
        const d = sub(ha, sh)
        const far = BODY.upper + BODY.fore - 0.01
        if (size(d) > far) ha = add(sh, unit(d), far)
        el = bend(sh, ha, BODY.upper, BODY.fore, o.wing ? sum([chest.l, k], [n, 0.25]) : sum([upT, -0.6], [chest.l, k * 0.7], [chest.f, -0.5]))
      } else if (poles) { // hands ahead and a little apart, where the eyes can see them
        el = add(sh, unit(sum([chest.l, k * 0.3], [upT, -0.8], [chest.f, 0.42 + reach])), BODY.upper)
        ha = add(el, unit(sum([chest.l, k * 0.12], [upT, -0.06], [chest.f, 1])), BODY.fore)
      } else {
        el = add(sh, unit(sum([chest.l, k * (0.62 + arms * 0.2)], [upT, -0.68 + arms * 0.5], [chest.f, 0.3 + reach])), BODY.upper)
        ha = add(el, unit(sum([chest.l, k * (0.72 - arms * 0.1)], [upT, -0.2 + arms * 0.45], [chest.f, 0.62 + reach])), BODY.fore)
      }
      shoulders.push(sh); elbows.push(el); wrists.push(ha)
    }
    return { hips, waistP, neck, head, knees, hipsP, shoulders, elbows, hands: wrists, fwd: chest.f, side: chest.l, upT, low, pelvis, face }
  }
  const centre = (j) => {
    let p = O
    let m = 0
    const put = (k, a) => { p = add(p, a, k); m += k }
    put(MASS.trunk, mix(j.hips, j.neck, 0.48)); put(MASS.head, j.head)
    for (const i of [0, 1]) {
      put(MASS.thigh, mix(j.hipsP[i], j.knees[i], 0.41)); put(MASS.shank, mix(j.knees[i], feet[i].p, 0.44)); put(MASS.foot, feet[i].p)
      put(MASS.upper, mix(j.shoulders[i], j.elbows[i], 0.55)); put(MASS.fore, mix(j.elbows[i], j.hands[i], 0.6))
    }
    return V(p.x / m, p.y / m, p.z / m)
  }
  // how far the body is from balance: ahead and to the left
  const off = (c) => { const q = on(c); const h = (q.r - at.r) / pushes.r; return { f: q.f - (at.f + pushes.f * h), l: q.l - (at.l + pushes.l * h) } }
  const settle = (sig, kap) => { // the lean of the back that puts the body in balance
    let a = -0.45
    let b = 1.3
    let fa = off(centre(build(sig, kap, a))).f
    let fb = off(centre(build(sig, kap, b))).f
    if (fa > 0) return a + fa * -0.5
    if (fb < 0) return b + fb * -0.5
    let m = a
    for (let i = 0; i < 9; i++) { // false position, a few halvings mixed in
      m = i % 3 === 2 ? (a + b) / 2 : a + ((b - a) * -fa) / (fb - fa)
      const v = off(centre(build(sig, kap, m))).f
      if (Math.abs(v) < 2e-5) break
      if (v > 0) { b = m; fb = v } else { a = m; fa = v }
    }
    return m
  }
  let best
  if (set) best = { sig: 0, kap: 2, tau: set.trunk * RAD }
  else if (free) best = { sig: ankle * RAD, kap: knee * RAD, tau: free.trunk * RAD }
  else {
    const cost = (sig, kap) => {
      const tau = settle(sig, kap)
      const over = Math.max(0, sig / RAD - lim[1]) * 2 + Math.max(0, lim[0] - sig / RAD) * 2
      const bow = Math.max(0, -4 - tau / RAD)
      const j = build(sig, kap, tau)
      const long = Math.max(0, angleAt(j.hipsP[0], j.knees[0], feet[0].p) - (o.most || 154), angleAt(j.hipsP[1], j.knees[1], feet[1].p) - (o.most || 154)) // a leg that runs out of length
      const short1 = Math.max(0, ...[0, 1].map((i) => size(sub(j.hipsP[i], feet[i].p)) - BODY.shank - BODY.thigh + 0.002)) // and it cannot reach at all
      return { c: ((sig / RAD - ankle) / (5 / stiff)) ** 2 + ((kap / RAD - knee) / 16) ** 2 + ((tau / RAD - trunk) / 9) ** 2 + over * over + bow * bow + long * long * 0.35 + (short1 * 600) ** 2, tau }
    }
    let sig = ankle * RAD
    let kap = knee * RAD
    for (let round = 0; round < 2; round++) {
      let step = (round ? 2 : 8) * RAD
      let now = cost(sig, kap)
      while (step > 0.15 * RAD) {
        let moved = false
        for (const [ds, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
          const s2 = sig + ds * step
          const k2 = clamp(kap + dk * step, 80 * RAD, 174 * RAD)
          const c = cost(s2, k2)
          if (c.c < now.c - 1e-9) { sig = s2; kap = k2; now = c; moved = true }
        }
        if (!moved) step /= 2
      }
      best = { sig, kap, tau: now.tau }
      const e = off(centre(build(best.sig, best.kap, best.tau)))
      corr -= (e.l - shift * 0.8) / 0.86 // the legs stay behind a little when the hips go sideways
    }
    best.tau = settle(best.sig, best.kap)
  }
  const j = build(best.sig, best.kap, best.tau)
  const com = centre(j)
  const e = off(com)
  return { ...j, feet, com, spot, lean: L, off: e, ankle: best.sig / RAD, knee: angleAt(j.hipsP[0], j.knees[0], feet[0].p), knee2: angleAt(j.hipsP[1], j.knees[1], feet[1].p), trunk: best.tau / RAD, acc }
}

/** A snowboarder. w: share of the weight on the front foot. free foot: backFoot { p, aim, up }. */
export function rider({ theta, heading = 0, edge, front = 0.5, backFoot = null, press = null, face = 0, raise = 0, ...o }) {
  const b = boardFrame(theta, heading, edge)
  if (raise) b.mid = add(b.mid, b.n, raise)
  const foot = (k, deg) => ({ p: sum([b.mid, 1], [b.along, k * BOARD.stance], [b.across, -0.065], [b.up, BOARD.ankleUp]), aim: unit(sum([b.across, Math.cos(deg * RAD)], [b.along, Math.sin(deg * RAD)])), up: b.up, out: b.along, strapped: true })
  const feet = [foot(1, BOARD.front), foot(-1, BOARD.back)]
  if (backFoot) { // a free foot: a along the board, c towards the toe edge, u above where a boot stands, deg: where the toes point
    const q = { a: -BOARD.stance, c: -0.065, u: 0, deg: BOARD.back, tip: 0, ...backFoot }
    const flat = q.snow ? { up: b.n, across: b.side } : b
    const aim = unit(sum([flat.across, Math.cos(q.deg * RAD)], [b.along, Math.sin(q.deg * RAD)]))
    const up = unit(sum([flat.up, 1], [aim, q.tip]))
    feet[1] = { p: sum([b.mid, 1], [b.along, q.a], [flat.across, q.c], [flat.up, BOARD.ankleUp + q.u]), aim: unit(add(aim, up, -dot(aim, up))), up, out: b.along, strapped: false }
  }
  const e = edge / RAD
  // the spot runs from one edge to the other through the middle as the board goes flat
  const reach = press === null ? -soft(e / 5) * (BOARD.half - clamp(0.045 - Math.abs(e) * 0.0016, 0.008, 0.045)) : press
  const spot = sum([b.side, reach], [b.along, (front - 0.5) * 2 * BOARD.stance * 0.9])
  const p = stand({ fwd: sum([b.side, Math.cos(face)], [b.along, Math.sin(face)]), left: sum([b.along, Math.cos(face)], [b.side, -Math.sin(face)]), n: b.n, feet, spot, ...o })
  return { ...p, kind: 'board', frame: b, edge, theta, heading, front }
}

/** A skier. heading: where the body goes; wedge: half the angle between the skis; edges: [left, right] in degrees, inside edge > 0. out: share of the weight on the left ski. */
export function skier({ theta, heading = Math.PI / 2, wedge = 0, edges = [0, 0], out = 0.5, gap = SKI.gap, lead = 0, toeIn = null, lift = null, nudge = 0, ...o }) {
  const w = snow(theta)
  const ahead = toward(w, heading)
  const left = toward(w, heading - Math.PI / 2)
  const half = gap / 2 + Math.sin(wedge) * 0.62 // the tips stay close, the tails go out
  const yaw = toeIn || [wedge, -wedge]
  const skis = [0, 1].map((i) => skiFrame(theta, heading + yaw[i], (i ? 1 : -1) * edges[i] * RAD, { left, ahead, l: (i ? -1 : 1) * half, f: (i ? -1 : 1) * lead }))
  if (lift) for (const i of [0, 1]) skis[i].mid = add(skis[i].mid, w.n, lift[i])
  const feet = skis.map((k) => ({ p: sum([k.mid, 1], [k.up, SKI.ankleUp], [k.along, -0.03]), aim: k.along, up: k.up, out: left, open: wedge > 0.05 ? -0.02 : 0.02 }))
  const inner = (i) => add(skis[i].mid, skis[i].side, (i ? 1 : -1) * SKI.half * 0.8 * soft(edges[i] / 3))
  const under = mix(inner(1), inner(0), out)
  const spot = add(add(under, w.n, -dot(under, w.n)), ahead, nudge)
  const p = stand({ fwd: ahead, left, n: w.n, feet, spot, lim: [10, 24], ankle: SKI.lean, knee: 146, trunk: 20, ang: 0.5, poles: true, ...o })
  return { ...p, kind: 'ski', skis, frame: { ...w, along: ahead, side: left }, theta, heading, wedge, edges }
}

// how the snow holds the board in a side slip: the higher the edge, the harder it brakes
export const SLOPE = 14 * RAD
export const HOLD = 10 // degrees of edge that keep the speed on this slope
export const pull = (edgeDeg, theta = SLOPE) => G * Math.sin(theta) * (1 - Math.pow(Math.max(0, edgeDeg) / HOLD, 1.35))
