// Draws the rider, the board and the slope, and the marks that show where the force goes.
import * as T from '../lib/three.js'
import { BOARD, SLOPE, vec } from './body.js'

const { V, add, sub, unit, mix, cross, dot } = vec
export const INK = { weight: 0x1f6bff, force: 0xff5a1f, toes: 0x0f9d58, bad: 0xe01b3c }
const LOOK = { jacket: 0x17858b, sleeve: 0x12767c, pants: 0x2c3654, boot: 0x1d2233, glove: 0x1d2233, helmet: 0xfdf7ea, goggles: 0x2a2f45, lens: 0xf4b63f, skin: 0xe7b694, board: 0xffcf4a, base: 0x39406a, high: 0x454c6b }
const RING = 18

const v3 = (p) => new T.Vector3(p.x, p.y, p.z)
const solid = (color, rough = 0.78, more = {}) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: 0, ...more })
const smooth = (t) => t * t * (3 - 2 * t)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

// a soft tube through points: sleeves, trousers, the jacket
class Loft {
  constructor(rings, material) {
    this.rings = rings
    const g = new T.BufferGeometry()
    const n = rings * RING + 2
    this.pos = new Float32Array(n * 3)
    const at = []
    for (let r = 0; r < rings - 1; r++) for (let k = 0; k < RING; k++) {
      const a = r * RING + k
      const b = r * RING + ((k + 1) % RING)
      at.push(a, b, a + RING, b, b + RING, a + RING)
    }
    for (let k = 0; k < RING; k++) { at.push(n - 2, (k + 1) % RING, k); const o = (rings - 1) * RING; at.push(n - 1, o + k, o + ((k + 1) % RING)) }
    g.setIndex(at)
    g.setAttribute('position', new T.BufferAttribute(this.pos, 3))
    this.mesh = new T.Mesh(g, material)
    this.mesh.castShadow = true
    this.mesh.frustumCulled = false
  }

  // spine: points; wide and deep: half sizes; ahead: which way "deep" looks
  set(spine, wide, deep, ahead) {
    const p = this.pos
    const last = this.rings - 1
    for (let r = 0; r <= last; r++) {
      const t = unit(sub(spine[Math.min(last, r + 1)], spine[Math.max(0, r - 1)]))
      const side = unit(cross(t, ahead))
      const front = cross(side, t)
      for (let k = 0; k < RING; k++) {
        const a = (k / RING) * Math.PI * 2
        const q = add(add(spine[r], side, Math.cos(a) * wide[r]), front, -Math.sin(a) * deep[r])
        const o = (r * RING + k) * 3
        p[o] = q.x; p[o + 1] = q.y; p[o + 2] = q.z
      }
    }
    const e = this.rings * RING * 3
    const a = add(spine[0], unit(sub(spine[0], spine[1])), deep[0] * 0.35)
    const b = add(spine[last], unit(sub(spine[last], spine[last - 1])), deep[last] * 0.35)
    p[e] = a.x; p[e + 1] = a.y; p[e + 2] = a.z; p[e + 3] = b.x; p[e + 4] = b.y; p[e + 5] = b.z
    this.mesh.geometry.attributes.position.needsUpdate = true
    this.mesh.geometry.computeVertexNormals()
  }
}
// a joint line with a rounded corner
function through(a, b, c, n, round = 0.3) {
  const out = []
  const p = mix(b, a, round)
  const q = mix(b, c, round)
  for (let i = 0; i < n; i++) {
    const u = (i / (n - 1)) * 3
    if (u < 1) out.push(mix(a, p, u))
    else if (u < 2) { const k = u - 1; out.push(mix(mix(p, b, k), mix(b, q, k), k)) } else out.push(mix(q, c, u - 2))
  }
  return out
}
const taper = (n, list) => Array.from({ length: n }, (_, i) => {
  const u = (i / (n - 1)) * (list.length - 1)
  const k = Math.min(list.length - 2, Math.floor(u))
  return list[k] + (list[k + 1] - list[k]) * smooth(u - k)
})

function snowTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const g = c.getContext('2d')
  g.fillStyle = '#f4f8fd'
  g.fillRect(0, 0, 512, 512)
  let seed = 7
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  for (let x = 0; x < 512; x += 16) { // the grooves a piste machine leaves run down the hill
    g.fillStyle = 'rgba(128,160,205,.20)'
    g.fillRect(x, 0, 5, 512)
    g.fillStyle = 'rgba(255,255,255,.75)'
    g.fillRect(x + 6, 0, 4, 512)
  }
  for (let i = 0; i < 900; i++) { // crumbs, so that the slide can be seen
    const r = 1 + rnd() * 3.4
    g.fillStyle = rnd() > 0.45 ? `rgba(110,140,190,${0.12 + rnd() * 0.22})` : 'rgba(255,255,255,.9)'
    g.beginPath(); g.ellipse(rnd() * 512, rnd() * 512, r * 1.5, r, 0, 0, 7); g.fill()
  }
  const t = new T.CanvasTexture(c)
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function boardGeometry() { // round ends that turn up, a waist in the middle, a little thickness
  const nx = 72
  const nz = 6
  const pos = []
  const at = []
  const half = (x) => { // half width along the length
    const u = Math.abs(x) / (BOARD.len / 2)
    const body = BOARD.half * (1 + 0.16 * Math.min(1, u / 0.8) ** 2)
    return u < 0.8 ? body : body * Math.sqrt(Math.max(0, 1 - ((u - 0.8) / 0.2) ** 2))
  }
  const rise = (x) => { const u = Math.abs(x) / (BOARD.len / 2); return u < 0.78 ? 0 : 0.055 * ((u - 0.78) / 0.22) ** 1.8 }
  for (const top of [0.014, 0.001]) for (let i = 0; i <= nx; i++) for (let k = 0; k <= nz; k++) {
    const x = (i / nx - 0.5) * BOARD.len
    pos.push(x, rise(x) + top, BOARD.half + half(x) * ((k / nz) * 2 - 1))
  }
  const row = nz + 1
  const base = (nx + 1) * row
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const a = i * row + k
    at.push(a, a + 1, a + row, a + 1, a + row + 1, a + row)
    at.push(base + a, base + a + row, base + a + 1, base + a + 1, base + a + row, base + a + row + 1)
  }
  for (let i = 0; i < nx; i++) for (const k of [0, nz]) {
    const a = i * row + k
    const b = a + row
    if (k) at.push(a, base + a, b, b, base + a, base + b)
    else at.push(a, b, base + a, b, base + b, base + a)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3))
  const uv = []
  for (let i = 0; i < pos.length / 3; i++) uv.push(pos[i * 3] / BOARD.len + 0.5, ((pos[i * 3 + 2] - BOARD.half) / 0.32 + 0.5) * 0.5 + (i >= pos.length / 6 ? 0 : 0.5))
  g.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv), 2))
  g.setIndex(at)
  g.computeVertexNormals()
  return { g, half, rise }
}

function boardTexture() { // top half: the deck, lower half: the base
  const c = document.createElement('canvas')
  c.width = 1024; c.height = 512
  const g = c.getContext('2d')
  g.fillStyle = '#ffcf4a'; g.fillRect(0, 0, 1024, 256)
  const stripe = (x, w, color) => { g.fillStyle = color; g.beginPath(); g.moveTo(x, 256); g.lineTo(x + 120, 0); g.lineTo(x + 120 + w, 0); g.lineTo(x + w, 256); g.fill() }
  stripe(700, 420, '#f0718c'); stripe(660, 22, '#ffffff'); stripe(618, 22, '#17858b'); stripe(60, 22, '#ffffff'); stripe(18, 22, '#17858b'); stripe(-220, 200, '#f0718c')
  g.fillStyle = '#39406a'; g.fillRect(0, 256, 1024, 256)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function arrow(color) {
  const g = new T.Group()
  const m = new T.MeshBasicMaterial({ color, depthTest: false, transparent: true })
  const rod = new T.Mesh(new T.CylinderGeometry(0.024, 0.024, 1, 14), m)
  const tip = new T.Mesh(new T.ConeGeometry(0.066, 0.13, 20), m)
  g.add(rod, tip)
  rod.renderOrder = tip.renderOrder = 20
  const up = new T.Vector3(0, 1, 0)
  g.userData.set = (from, to, alpha = 1) => {
    const d = sub(to, from)
    const len = Math.sqrt(dot(d, d))
    g.visible = len > 0.03 && alpha > 0.02
    if (!g.visible) return
    m.opacity = alpha
    g.position.copy(v3(from))
    g.quaternion.setFromUnitVectors(up, v3(unit(d)))
    const body = Math.max(0.01, len - 0.12)
    rod.scale.y = body
    rod.position.y = body / 2
    tip.position.y = len - 0.065
  }
  return g
}

const VIEWS = {
  side: { from: [-5.2, 1.5, 0.5], at: [0, 0.64, 0.02] },
  back: { from: [-1.0, 2.3, -5.0], at: [0, 0.62, 0.05] },
  front: { from: [1.5, 1.0, 5.0], at: [0, 0.64, 0] },
  top: { from: [-0.5, 5.6, -1.3], at: [0, 0.4, 0.0] },
}

export function createStage(canvas, { shadows = true } = {}) {
  const gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: false })
  gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  gl.shadowMap.enabled = shadows
  gl.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene()
  const sky = new T.Color(0xcfe3f6)
  scene.background = sky
  scene.fog = new T.Fog(sky, 14, 46)
  const cam = new T.PerspectiveCamera(27, 1, 0.1, 120)
  const turn = new T.OrbitControls(cam, canvas)
  turn.enablePan = false
  turn.enableDamping = true
  turn.dampingFactor = 0.12
  turn.minDistance = 2.6
  turn.maxDistance = 9
  turn.maxPolarAngle = Math.PI * 0.53
  turn.rotateSpeed = 0.75

  scene.add(new T.HemisphereLight(0xe6f1ff, 0xb9cbe2, 2.0))
  const sun = new T.DirectionalLight(0xfff2dc, 2.5)
  sun.position.set(-3.2, 5.4, 2.6)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -2.2, right: 2.2, top: 2.6, bottom: -2.2, near: 0.5, far: 14 })
  sun.shadow.bias = -0.0012
  sun.shadow.normalBias = 0.02
  scene.add(sun)

  // ---- the slope: everything that slides past hangs on "hill"
  const hill = new T.Group()
  hill.rotation.x = SLOPE
  scene.add(hill)
  const tex = snowTexture()
  const TILE = 2.4
  tex.repeat.set(70 / TILE, 90 / TILE)
  const ground = new T.Mesh(new T.PlaneGeometry(70, 90), new T.MeshStandardMaterial({ map: tex, roughness: 0.95 }))
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  hill.add(ground)
  // the scraped band the board leaves up the hill
  const scrape = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshStandardMaterial({ color: 0xd5e2f1, roughness: 0.7, transparent: true, opacity: 0.85 }))
  scrape.rotation.x = -Math.PI / 2
  scrape.receiveShadow = true
  hill.add(scrape)
  // trees and poles beside the run
  const moving = []
  const trunkM = solid(0x6b5347)
  const leaf = [solid(0x2f6b56), solid(0x3d7f66)]
  const snowM = solid(0xf7fbff)
  const cone = new T.ConeGeometry(1, 1, 9)
  let seed = 11
  const rnd = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647 }
  for (let i = 0; i < 46; i++) {
    const g = new T.Group()
    const h = 2.2 + rnd() * 2.2
    const post = new T.Mesh(new T.CylinderGeometry(0.07, 0.1, 0.5, 7), trunkM)
    post.position.y = 0.2
    g.add(post)
    for (let k = 0; k < 3; k++) {
      const r = (0.85 - k * 0.2) * (h / 3.6)
      const c = new T.Mesh(cone, leaf[(i + k) % 2])
      c.scale.set(r, h * 0.42, r)
      c.position.y = 0.45 + h * (0.17 + k * 0.23)
      const cap = new T.Mesh(cone, snowM)
      cap.scale.set(r * 0.62, h * 0.23, r * 0.62)
      cap.position.y = c.position.y + h * 0.105
      g.add(c, cap)
    }
    const side = i % 2 ? 1 : -1
    g.userData = { x: side * (11 + rnd() * 15), z: rnd() * 60 }
    g.rotation.x = -SLOPE
    hill.add(g)
    moving.push(g)
  }
  for (let i = 0; i < 12; i++) {
    const g = new T.Group()
    const pole = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 1.2, 8), solid(i % 2 ? 0xe01b3c : 0x1f6bff))
    pole.position.y = 0.6
    g.add(pole)
    g.userData = { x: i % 2 ? 4.6 : -5.2, z: i * 5 }
    g.rotation.x = -SLOPE
    hill.add(g)
    moving.push(g)
  }

  for (const [far, color, amp, seedM] of [[44, 0xb5cde8, 9, 3], [36, 0xdbe8f6, 5.5, 8]]) { // ridges, all round
    const n = 72
    const pos = []
    const at = []
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2
      const h = amp * (0.35 + 0.35 * Math.abs(Math.sin(a * 3 + seedM)) + 0.3 * Math.abs(Math.sin(a * 7 + seedM * 2)))
      pos.push(Math.cos(a) * far, -14, Math.sin(a) * far, Math.cos(a) * far, h - 1, Math.sin(a) * far)
      if (i < n) at.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3))
    g.setIndex(at)
    scene.add(new T.Mesh(g, new T.MeshBasicMaterial({ color, fog: false, side: T.DoubleSide })))
  }

  // ---- the rider
  const rider = new T.Group()
  scene.add(rider)
  const { g: bg, half } = boardGeometry()
  const board = new T.Group()
  const plank = new T.Mesh(bg, new T.MeshStandardMaterial({ map: boardTexture(), roughness: 0.5, side: T.DoubleSide }))
  plank.castShadow = true
  board.add(plank)
  rider.add(board)
  const edgeLine = (sign) => { // the metal edge, thick when it is pressed
    const n = 40
    const l = new Loft(n, new T.MeshBasicMaterial({ color: INK.force, transparent: true }))
    const pts = Array.from({ length: n }, (_, i) => { const x = (i / (n - 1) - 0.5) * BOARD.len * 0.8; return V(x, 0.004, BOARD.half + sign * half(x)) })
    l.mesh.renderOrder = 18
    l.mesh.castShadow = false
    board.add(l.mesh)
    let was = -1
    return (r, color, alpha) => {
      l.mesh.visible = alpha > 0.02
      l.mesh.material.opacity = alpha
      l.mesh.material.color.setHex(color)
      if (Math.abs(r - was) > 0.0005) { was = r; l.set(pts, Array(n).fill(r), Array(n).fill(r), V(0, 1, 0)) }
    }
  }
  const heelEdge = edgeLine(-1)
  const toeEdge = edgeLine(1)

  const bootM = solid(LOOK.boot, 0.7)
  const bindM = solid(LOOK.high, 0.6)
  const strapM = solid(0xf0718c, 0.6)
  const feet = [BOARD.front, BOARD.back].map((deg, i) => { // fixed to the board, as in real life
    const g = new T.Group()
    g.position.set((i ? -1 : 1) * BOARD.stance, 0.014, BOARD.ankleIn)
    g.rotation.y = (deg * Math.PI) / 180
    const disc = new T.Mesh(new T.BoxGeometry(0.13, 0.018, 0.25), bindM)
    disc.position.set(0, 0.01, 0.06)
    const sole = new T.Mesh(new T.SphereGeometry(1, 22, 16), bootM)
    sole.scale.set(0.058, 0.052, 0.155)
    sole.position.set(0, 0.062, 0.062)
    const heel = new T.Mesh(new T.SphereGeometry(1, 18, 14), bootM)
    heel.scale.set(0.054, 0.066, 0.07)
    heel.position.set(0, 0.07, -0.012)
    const high = new T.Mesh(new T.CylinderGeometry(0.078, 0.062, 0.25, 16, 1, true, Math.PI * 0.62, Math.PI * 0.76), new T.MeshStandardMaterial({ color: LOOK.high, roughness: 0.55, side: T.DoubleSide }))
    high.position.set(0, 0.155, 0.01)
    high.rotation.x = 0.2
    const toe = new T.Mesh(new T.TorusGeometry(0.056, 0.011, 8, 18, Math.PI), strapM)
    toe.position.set(0, 0.06, 0.15)
    toe.rotation.x = -0.25
    const ankle = new T.Mesh(new T.TorusGeometry(0.064, 0.012, 8, 18, Math.PI), strapM)
    ankle.position.set(0, 0.085, 0.045)
    ankle.rotation.x = 0.55
    for (const m of [disc, sole, heel, high, toe, ankle]) { m.castShadow = true; g.add(m) }
    board.add(g)
    return g
  })

  const N = 13
  const legs = [0, 1].map(() => new Loft(N, solid(LOOK.pants, 0.85)))
  const shafts = [0, 1].map(() => new Loft(5, bootM))
  const arms = [0, 1].map(() => new Loft(N, solid(LOOK.sleeve, 0.85)))
  const jacket = new Loft(15, solid(LOOK.jacket, 0.85))
  const seat = new Loft(7, solid(LOOK.pants, 0.85))
  for (const l of [...legs, ...shafts, ...arms, jacket, seat]) rider.add(l.mesh)
  const ball = (r, m, sx = 1, sy = 1, sz = 1) => { const b = new T.Mesh(new T.SphereGeometry(r, 26, 18), m); b.scale.set(sx, sy, sz); b.castShadow = true; rider.add(b); return b }
  const gloveM = solid(LOOK.glove, 0.8)
  const mitts = [0, 1].map(() => ball(0.052, gloveM, 1, 0.8, 1.35))
  const head = new T.Group()
  {
    const shell = new T.Mesh(new T.SphereGeometry(0.128, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.64), solid(LOOK.helmet, 0.45))
    shell.scale.set(0.94, 1.04, 1.1)
    const face = new T.Mesh(new T.SphereGeometry(0.104, 24, 18), solid(LOOK.skin, 0.8))
    face.position.set(0, -0.022, 0.02)
    const frame = new T.Mesh(new T.CylinderGeometry(0.123, 0.123, 0.074, 28, 1, true, -1.15, 2.3), new T.MeshStandardMaterial({ color: LOOK.goggles, roughness: 0.5, side: T.DoubleSide }))
    frame.scale.z = 1.12
    frame.position.set(0, -0.005, 0.01)
    const lens = new T.Mesh(new T.CylinderGeometry(0.126, 0.126, 0.05, 28, 1, true, -0.92, 1.84), new T.MeshStandardMaterial({ color: LOOK.lens, roughness: 0.18, metalness: 0.25, side: T.DoubleSide }))
    lens.scale.z = 1.12
    lens.position.copy(frame.position)
    const scarf = new T.Mesh(new T.TorusGeometry(0.068, 0.036, 10, 22), solid(0xf0718c, 0.95))
    scarf.rotation.x = Math.PI / 2
    scarf.position.set(0, -0.125, 0.0)
    for (const m of [shell, face, frame, lens, scarf]) { m.castShadow = true; head.add(m) }
  }
  rider.add(head)

  // ---- marks
  const marks = new T.Group()
  rider.add(marks)
  const weight = new T.Mesh(new T.SphereGeometry(0.05, 24, 18), new T.MeshBasicMaterial({ color: INK.weight, depthTest: false, transparent: true }))
  const ring = new T.Mesh(new T.SphereGeometry(0.068, 24, 18), new T.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true }))
  ring.renderOrder = 21; weight.renderOrder = 22
  const dots = Array.from({ length: 12 }, () => { const d = new T.Mesh(new T.SphereGeometry(0.0145, 12, 10), weight.material); d.renderOrder = 21; marks.add(d); return d })
  marks.add(ring, weight)
  const press = [arrow(INK.force), arrow(INK.force)]
  const toes = [arrow(INK.toes), arrow(INK.toes)]
  const brake = arrow(INK.force)
  for (const a of [...press, ...toes, brake]) marks.add(a)

  // ---- snow that flies when the edge bites
  const FLAKES = 260
  const fp = new Float32Array(FLAKES * 3).fill(-50)
  const fv = Array.from({ length: FLAKES }, () => ({ v: V(0, 0, 0), life: 0 }))
  const fg = new T.BufferGeometry()
  fg.setAttribute('position', new T.BufferAttribute(fp, 3))
  const flakes = new T.Points(fg, new T.PointsMaterial({ color: 0xffffff, size: 0.034, transparent: true, opacity: 0.95, sizeAttenuation: true }))
  flakes.frustumCulled = false
  rider.add(flakes)
  let next = 0
  function spray(dt, f, v, bite) {
    const count = v > 0.12 ? Math.min(10, Math.round(v * bite * 7 * Math.min(2, dt * 60))) : 0
    for (let i = 0; i < count; i++) {
      const k = (next = (next + 1) % FLAKES)
      const x = (rnd() - 0.5) * 1.25
      const from = add(add(V(x, 0, 0), f.s, 0.01), f.n, 0.015)
      fp[k * 3] = from.x; fp[k * 3 + 1] = from.y; fp[k * 3 + 2] = from.z
      fv[k] = { v: add(add(V((rnd() - 0.5) * 0.5, 0, 0), f.s, v * (0.15 + rnd() * 0.7)), f.n, 0.35 + rnd() * (0.5 + bite * 0.9)), life: 0.55 }
    }
    for (let k = 0; k < FLAKES; k++) {
      const q = fv[k]
      if (q.life <= 0) { fp[k * 3 + 1] = -50; continue }
      q.life -= dt
      q.v.y -= 5.5 * dt
      fp[k * 3] += q.v.x * dt; fp[k * 3 + 1] += q.v.y * dt; fp[k * 3 + 2] += q.v.z * dt
    }
    fg.attributes.position.needsUpdate = true
  }

  const m4 = new T.Matrix4()
  const state = { marks: true, size: [1, 1], view: 'side', fly: null, spots: {} }

  function setPose(p, { v = 0, dist = 0, drift = 0, trail = 4, edgeDeg = 10, toeDir = 0, caught = false, heelPush = 0.6, sides = [0.5, 0.5] } = {}) {
    const f = p.frame
    m4.makeBasis(v3(f.along), v3(f.up), v3(f.across))
    board.quaternion.setFromRotationMatrix(m4)
    board.position.set(0, 0, 0)
    for (const i of [0, 1]) {
      const hip = add(p.hipsP[i], V(0, -0.015, 0))
      const end = add(p.feet[i], unit(sub(p.knees[i], p.feet[i])), 0.1)
      legs[i].set(through(hip, p.knees[i], end, N, 0.26), taper(N, [0.098, 0.094, 0.078, 0.076, 0.072]), taper(N, [0.104, 0.092, 0.08, 0.072, 0.074]), p.aim[i])
      const shin = unit(sub(p.knees[i], p.feet[i]))
      const at = (k) => add(p.feet[i], shin, k)
      shafts[i].set([at(-0.045), at(0), at(0.06), at(0.12), at(0.16)], [0.05, 0.056, 0.061, 0.064, 0.064], [0.058, 0.062, 0.066, 0.068, 0.068], p.aim[i])
      arms[i].set(through(add(add(p.shoulders[i], p.upT, -0.035), V(i ? 1 : -1, 0, 0), 0.05), p.elbows[i], p.hands[i], N, 0.3), taper(N, [0.046, 0.066, 0.057, 0.05, 0.044]), taper(N, [0.05, 0.068, 0.058, 0.05, 0.045]), V(0, 0.25, 1))
      const d = unit(sub(p.hands[i], p.elbows[i]))
      mitts[i].position.copy(v3(add(p.hands[i], d, 0.045)))
      mitts[i].quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), v3(d))
    }
    const low = unit(sub(p.waistP, p.hips))
    seat.set([-0.1, -0.065, -0.03, 0.0, 0.03, 0.05, 0.07].map((k) => add(p.hips, low, k)), [0.085, 0.135, 0.158, 0.162, 0.152, 0.13, 0.1], [0.07, 0.098, 0.114, 0.116, 0.105, 0.09, 0.07], cross(V(1, 0, 0), low))
    const hem = add(p.hips, low, -0.03)
    const collar = add(p.neck, p.upT, 0.035)
    jacket.set(through(hem, mix(p.waistP, mix(hem, p.neck, 0.45), 0.35), collar, 15, 0.45), taper(15, [0.192, 0.18, 0.165, 0.172, 0.19, 0.178, 0.08]), taper(15, [0.146, 0.134, 0.12, 0.122, 0.124, 0.108, 0.072]), p.fwd)
    head.position.copy(v3(add(p.head, p.upT, 0.02)))
    const nod = Math.atan2(p.head.z - p.neck.z, p.head.y - p.neck.y)
    head.rotation.set(nod * 0.55 + 0.1, 0, 0)

    // marks
    const on = state.marks
    marks.visible = on
    const steep = clamp((edgeDeg - 4) / 16, 0, 1)
    heelEdge(0.008 + heelPush * 0.012, INK.force, on && !caught ? 1 : 0)
    toeEdge(0.017, INK.bad, caught ? 1 : 0)
    weight.position.copy(v3(p.com)); ring.position.copy(weight.position)
    dots.forEach((d, i) => d.position.copy(v3(mix(p.com, p.spot, (i + 1.6) / (dots.length + 1)))))
    ring.material.opacity = 0.95
    for (const i of [0, 1]) {
      const out = (i ? -1 : 1) * 0.085
      const heel = add(add(add(p.feet[i], f.across, -BOARD.ankleIn - 0.02), f.up, -0.1), f.along, out)
      press[i].userData.set(add(heel, f.up, 0.14 + heelPush * 0.2 * (sides[i] * 2)), heel, caught ? 0 : 1)
      const tip = add(add(add(p.feet[i], f.across, 0.205), f.up, -0.085), f.along, out * 0.4)
      const k = clamp(Math.abs(toeDir), 0, 1)
      if (toeDir >= 0) toes[i].userData.set(tip, add(tip, f.up, 0.1 + k * 0.18), k > 0.06 ? 1 : 0)
      else toes[i].userData.set(add(tip, f.up, 0.1 + k * 0.18), tip, k > 0.06 ? 1 : 0)
    }
    const slow = clamp(-p.acc / 2.6, 0, 1)
    const b0 = add(add(V(0, 0, 0), f.s, -0.03), f.n, 0.03)
    brake.userData.set(b0, add(b0, f.s, -(0.16 + slow * 0.62)), slow > 0.08 && !caught ? 1 : 0)
    const near = state.near === undefined ? -1 : state.near
    state.spots = {
      weight: p.com, heel: add(add(p.feet[near < 0 ? 1 : near], f.across, -BOARD.ankleIn - 0.02), f.up, 0.1), toes: add(add(p.feet[near < 0 ? 0 : near], f.across, 0.205), f.up, 0.0), nose: add(add(V(0, 0, 0), f.along, 0.66), f.across, 0.12), toeEdge: add(V(0, 0, 0), f.across, 0.25),
      knee: p.knees[0], hips: p.hips, eyes: p.head, brake: add(b0, f.s, -0.4), feet: p.feet, steep,
    }

    // the hill slides past
    tex.offset.y = ((dist / TILE) % 1 + 1) % 1
    tex.offset.x = (((drift * (state.flip ? -1 : 1)) / TILE) % 1 + 1) % 1
    for (const g of moving) { const z = (((g.userData.z - dist + 30) % 60) + 60) % 60 - 30; g.position.set(g.userData.x, 0, z) }
    const long = clamp(trail, 0.02, 20)
    scrape.scale.set(BOARD.len * 0.92, long, 1)
    scrape.position.set(0, 0.004, -long / 2 + 0.01)
  }

  function size() {
    const w = canvas.clientWidth || 1
    const h = canvas.clientHeight || 1
    if (w !== state.size[0] || h !== state.size[1]) {
      state.size = [w, h]
      gl.setSize(w, h, false)
      cam.aspect = w / h
      cam.updateProjectionMatrix()
    }
  }
  const back = () => clamp(1.03 / cam.aspect, 0.92, 1.3) // stand further off when the window is narrow
  function view(name, quick = false) {
    size()
    const g = VIEWS[name]
    state.view = name
    const at = new T.Vector3(...g.at)
    const from = new T.Vector3(...g.from).sub(at).multiplyScalar(back()).add(at)
    if (state.flip && name !== 'side') from.x = -from.x
    if (quick) { cam.position.copy(from); turn.target.copy(at); state.fly = null; turn.update() } else state.fly = { p0: cam.position.clone(), t0: turn.target.clone(), from, at, k: 0 }
  }
  turn.addEventListener('start', () => { state.fly = null; if (state.onTurn) state.onTurn() })

  function declutter() {
    const d = cam.position.x - turn.target.x
    const sideOn = Math.abs(d) > 0.8 * cam.position.distanceTo(turn.target)
    const near = (d > 0) !== Boolean(state.flip) ? 0 : 1
    for (const i of [0, 1]) for (const a of [press[i], toes[i]]) a.scale.setScalar(sideOn && i !== near ? 0.0001 : 1)
    state.near = sideOn ? near : -1
  }
  const probe = new T.Vector3()
  return {
    setPose, view, size, spray, scene, cam, gl, turn,
    marks(on) { state.marks = on },
    mirror(on) { rider.scale.x = on ? -1 : 1; state.flip = on },
    onTurn(f) { state.onTurn = f },
    spots: () => state.spots,
    // where a point of the rider is on the page, for the words beside it
    onPage(p) { probe.set(state.flip ? -p.x : p.x, p.y, p.z).project(cam); return { x: ((probe.x + 1) / 2) * state.size[0], y: ((1 - probe.y) / 2) * state.size[1] } },
    draw(dt) {
      size()
      if (state.fly) {
        const f = state.fly
        f.k = Math.min(1, f.k + dt / 0.6)
        const k = smooth(f.k)
        cam.position.lerpVectors(f.p0, f.from, k)
        const r = f.p0.distanceTo(f.t0) * (1 - k) + f.from.distanceTo(f.at) * k
        turn.target.lerpVectors(f.t0, f.at, k)
        cam.position.sub(turn.target).setLength(r).add(turn.target)
        if (f.k === 1) state.fly = null
      }
      turn.update()
      declutter()
      gl.render(scene, cam)
    },
    close() { turn.dispose(); gl.dispose() },
  }
}
