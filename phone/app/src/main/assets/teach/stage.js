// Draws the rider, the board and the slope, and the marks that show where the force goes.
import * as T from '../lib/three.js'
import { BOARD, SKI, vec } from './body.js'
import { TILE, snowAt, treeAt } from './past.js'

const { V, add, sub, unit, mix, cross, dot, sum } = vec
export const INK = { weight: 0x1f6bff, force: 0xff5a1f, toes: 0x0f9d58, bad: 0xe01b3c }
const FLAT = 14 * (Math.PI / 180) // the slope the scene is built on; each lesson tips it to its own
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
  // the grooves a piste machine leaves run down the hill. No two are alike: even stripes seem to run backwards when they pass fast
  for (let x = 0; x < 512; x += 32) {
    const k = 0.3 + rnd() * 0.9
    g.fillStyle = `rgba(128,160,205,${(0.17 * k).toFixed(3)})`
    g.fillRect(x, 0, 7 + rnd() * 8, 512)
    g.fillStyle = `rgba(255,255,255,${(0.7 * k).toFixed(3)})`
    g.fillRect(x + 16, 0, 5 + rnd() * 4, 512)
  }
  const spot = (x, y, a, b, turn) => { for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) { g.beginPath(); g.ellipse(x + dx, y + dy, a, b, turn, 0, 7); g.fill() } } // goes on at the other side
  for (let i = 0; i < 15; i++) { // lumps and hollows as large as a boot, which the eye can follow
    const [x, y, a, b, turn] = [rnd() * 512, rnd() * 512, 12 + rnd() * 16, 5 + rnd() * 7, rnd() * 3]
    for (const [k, o] of [[1.25, 0.13], [1, 0.2], [0.7, 0.2]]) { g.fillStyle = `rgba(122,152,200,${o})`; spot(x, y, a * k, b * k, turn) }
    g.fillStyle = 'rgba(255,255,255,.85)'
    spot(x - 3, y - 4, a * 0.75, b * 0.5, turn)
  }
  for (let i = 0; i < 700; i++) { // crumbs
    const r = 1 + rnd() * 3.4
    g.fillStyle = rnd() > 0.45 ? `rgba(110,140,190,${0.12 + rnd() * 0.22})` : 'rgba(255,255,255,.9)'
    spot(rnd() * 512, rnd() * 512, r * 1.5, r, 0)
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
    pos.push(x, rise(x) + top, half(x) * ((k / nz) * 2 - 1))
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
  for (let i = 0; i < pos.length / 3; i++) uv.push(pos[i * 3] / BOARD.len + 0.5, (pos[i * 3 + 2] / 0.32 + 0.5) * 0.5 + (i >= pos.length / 6 ? 0 : 0.5))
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

function skiGeometry() { // a narrow plank with a tip that turns up
  const n = 40
  const pos = []
  const at = []
  const L = SKI.len
  const half = (u) => SKI.half * (1 + 0.28 * (2 * u - 1) ** 2) * (u > 0.9 ? Math.sqrt(Math.max(0, 1 - ((u - 0.9) / 0.1) ** 2)) : 1)
  const rise = (u) => (u > 0.84 ? 0.1 * ((u - 0.84) / 0.16) ** 1.8 : 0)
  for (const top of [0.018, 0.001]) for (let i = 0; i <= n; i++) for (const k of [-1, 0, 1]) { const u = i / n; pos.push((u - 0.46) * L, rise(u) + top, k * half(u)) }
  const base = (n + 1) * 3
  for (let i = 0; i < n; i++) {
    for (const k of [0, 1]) { const a = i * 3 + k; at.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, base + a, base + a + 3, base + a + 1, base + a + 1, base + a + 3, base + a + 4) }
    for (const k of [0, 2]) { const a = i * 3 + k; const b = a + 3; if (k) at.push(a, base + a, b, b, base + a, base + b); else at.push(a, b, base + a, b, base + b, base + a) }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3))
  g.setIndex(at)
  g.computeVertexNormals()
  return g
}

const VIEWS = {
  side: { from: [-5.2, 1.5, 0.5], at: [0, 0.64, 0.02] },
  back: { from: [-1.0, 2.3, -5.0], at: [0, 0.62, 0.05] },
  front: { from: [1.5, 1.0, 5.0], at: [0, 0.64, 0] },
  top: { from: [-0.5, 5.6, -1.3], at: [0, 0.4, 0.0] },
  toes: { from: [-3.3, 1.45, 3.9], at: [0, 0.6, 0] }, // from below, on the side the toes point to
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
  hill.rotation.x = FLAT
  scene.add(hill)
  const tex = snowTexture()
  tex.repeat.set(70 / TILE, 90 / TILE)
  const ground = new T.Mesh(new T.PlaneGeometry(70, 90), new T.MeshStandardMaterial({ map: tex, roughness: 0.95 }))
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  hill.add(ground)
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
    g.rotation.x = -FLAT
    hill.add(g)
    moving.push(g)
  }
  for (let i = 0; i < 12; i++) {
    const g = new T.Group()
    const pole = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 1.2, 8), solid(i % 2 ? 0xe01b3c : 0x1f6bff))
    pole.position.y = 0.6
    g.add(pole)
    g.userData = { x: i % 2 ? 4.6 : -5.2, z: i * 5 }
    g.rotation.x = -FLAT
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
  const basis = new T.Matrix4()
  const place = (g, at, x, y, z) => { g.position.set(at.x, at.y, at.z); g.quaternion.setFromRotationMatrix(basis.makeBasis(v3(x), v3(y), v3(z))) }
  const edgeLine = (parent, from, to, shape) => { // the metal edge, thick when it is pressed
    const n = 40
    const l = new Loft(n, new T.MeshBasicMaterial({ color: INK.force, transparent: true }))
    const pts = Array.from({ length: n }, (_, i) => { const x = from + ((to - from) * i) / (n - 1); return V(x, 0.004, shape(x)) })
    l.mesh.renderOrder = 18
    l.mesh.castShadow = false
    parent.add(l.mesh)
    let was = -1
    return (r, color, alpha) => {
      l.mesh.visible = alpha > 0.02 && r > 0.001
      if (!l.mesh.visible) return
      l.mesh.material.opacity = alpha
      l.mesh.material.color.setHex(color)
      if (Math.abs(r - was) > 0.0005) { was = r; l.set(pts, Array(n).fill(r), Array(n).fill(r), V(0, 1, 0)) }
    }
  }
  // the board and its bindings
  const { g: bg, half } = boardGeometry()
  const board = new T.Group()
  const plank = new T.Mesh(bg, new T.MeshStandardMaterial({ map: boardTexture(), roughness: 0.5, side: T.DoubleSide }))
  plank.castShadow = true
  board.add(plank)
  rider.add(board)
  const boardEdges = [edgeLine(board, -BOARD.len * 0.4, BOARD.len * 0.4, (x) => -half(x)), edgeLine(board, -BOARD.len * 0.4, BOARD.len * 0.4, half)] // heel, toe

  const bootM = solid(LOOK.boot, 0.7)
  const bindM = solid(LOOK.high, 0.6)
  const strapM = solid(0xf0718c, 0.6)
  const shell = solid(0xd9512c, 0.5)
  const footM = [bootM, bootM.clone()] // each boot by itself, so that one can light up
  const straps = [BOARD.front, BOARD.back].map((deg, i) => { // fixed to the board, as in real life
    const g = new T.Group()
    g.position.set((i ? -1 : 1) * BOARD.stance, 0.014, -0.065 + BOARD.half)
    g.rotation.y = (deg * Math.PI) / 180
    const disc = new T.Mesh(new T.BoxGeometry(0.13, 0.018, 0.25), bindM)
    disc.position.set(0, 0.01, 0.06)
    const high = new T.Mesh(new T.CylinderGeometry(0.078, 0.062, 0.25, 16, 1, true, Math.PI * 0.62, Math.PI * 0.76), new T.MeshStandardMaterial({ color: LOOK.high, roughness: 0.55, side: T.DoubleSide }))
    high.position.set(0, 0.155, -0.004)
    high.rotation.x = 0.2
    const toe = new T.Mesh(new T.TorusGeometry(0.056, 0.011, 8, 18, Math.PI), strapM)
    toe.position.set(0, 0.06, 0.15)
    toe.rotation.x = -0.25
    const ankle = new T.Mesh(new T.TorusGeometry(0.064, 0.012, 8, 18, Math.PI), strapM)
    ankle.position.set(0, 0.085, 0.045)
    ankle.rotation.x = 0.55
    for (const m of [disc, high, toe, ankle]) { m.castShadow = true; g.add(m) }
    const hinge = new T.Group()
    hinge.position.z = -BOARD.half
    hinge.add(g)
    board.add(hinge)
    return Object.assign([toe, ankle], { hinge })
  })
  // A board gives way between the feet: when only one foot pulls its toes up, that half stands on its edge first.
  const plain = bg.attributes.position.array.slice()
  let bent = [0, 0]
  function bend([a, b]) { // degrees more than the whole board, front half and back half, round the heel edge
    if (Math.abs(a - bent[0]) + Math.abs(b - bent[1]) < 1e-3) return
    bent = [a, b]
    const q = bg.attributes.position.array
    for (let i = 0; i < q.length; i += 3) {
      const k = smooth(clamp((plain[i] + BOARD.stance * 0.7) / (BOARD.stance * 1.4), 0, 1))
      const t = ((b + (a - b) * k) * Math.PI) / 180
      const z = plain[i + 2] + BOARD.half
      q[i + 1] = plain[i + 1] * Math.cos(t) + z * Math.sin(t)
      q[i + 2] = z * Math.cos(t) - plain[i + 1] * Math.sin(t) - BOARD.half
    }
    bg.attributes.position.needsUpdate = true
    bg.computeVertexNormals()
    straps.forEach((s, i) => { s.hinge.rotation.x = (-(i ? b : a) * Math.PI) / 180 })
  }
  function bentFoot(f, p, deg) { // the foot goes with its half of the board
    const t = (deg * Math.PI) / 180
    const { mid, across, up } = p.frame
    const pivot = add(mid, across, -BOARD.half)
    const d = sub(f.p, pivot)
    const swing = (v) => { const c = dot(v, across); const u = dot(v, up); return sum([v, 1], [across, c * (Math.cos(t) - 1) - u * Math.sin(t)], [up, u * (Math.cos(t) - 1) + c * Math.sin(t)]) }
    return { ...f, p: add(pivot, swing(d)), aim: swing(f.aim), up: swing(f.up) }
  }

  const boots = [0, 1].map((n) => { // soft boots, the sole's middle under the ankle
    const g = new T.Group()
    const sole = new T.Mesh(new T.SphereGeometry(1, 22, 16), footM[n])
    sole.scale.set(0.058, 0.052, 0.155)
    sole.position.set(0, -0.073, 0.062)
    const heel = new T.Mesh(new T.SphereGeometry(1, 18, 14), footM[n])
    heel.scale.set(0.054, 0.066, 0.07)
    heel.position.set(0, -0.065, -0.012)
    for (const m of [sole, heel]) { m.castShadow = true; g.add(m) }
    rider.add(g)
    return g
  })
  // the skis, each with a stiff boot
  const skiM = [solid(0x17858b, 0.45), solid(0x17858b, 0.45)]
  const skis = [0, 1].map((i) => {
    const g = new T.Group()
    const plank2 = new T.Mesh(skiGeometry(), skiM[i])
    skiM[i].side = T.DoubleSide
    plank2.castShadow = true
    g.add(plank2)
    const stripe = new T.Mesh(new T.BoxGeometry(0.34, 0.004, SKI.half * 1.5), solid(0xffcf4a, 0.5))
    stripe.position.set(0.36, 0.02, 0)
    const plate = new T.Mesh(new T.BoxGeometry(0.34, 0.03, 0.06), bindM)
    plate.position.set(-0.01, 0.032, 0)
    const foot = new T.Mesh(new T.SphereGeometry(1, 22, 16), shell)
    foot.scale.set(0.158, 0.056, 0.054)
    foot.position.set(0.03, 0.09, 0)
    const back = new T.Mesh(new T.SphereGeometry(1, 18, 14), shell)
    back.scale.set(0.07, 0.075, 0.055)
    back.position.set(-0.05, 0.1, 0)
    for (const m of [stripe, plate, foot, back]) { m.castShadow = true; g.add(m) }
    rider.add(g)
    return { g, edges: [edgeLine(g, -SKI.len * 0.42, SKI.len * 0.38, () => -SKI.half), edgeLine(g, -SKI.len * 0.42, SKI.len * 0.38, () => SKI.half)] } // left, right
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
  const poles = [0, 1].map(() => { const g = new T.Group(); const m = new T.Mesh(new T.CylinderGeometry(0.0085, 0.0065, 1, 8), solid(0x2c3654, 0.4)); m.position.y = -0.5; m.castShadow = true; const b = new T.Mesh(new T.CylinderGeometry(0.04, 0.05, 0.012, 12), solid(0xf0718c, 0.6)); b.position.y = -0.94; g.add(m, b); rider.add(g); return g })
  const head = new T.Group()
  {
    const shellH = new T.Mesh(new T.SphereGeometry(0.128, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.64), solid(LOOK.helmet, 0.45))
    shellH.scale.set(0.94, 1.04, 1.1)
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
    for (const m of [shellH, face, frame, lens, scarf]) { m.castShadow = true; head.add(m) }
  }
  rider.add(head)

  // ---- what the board or the skis have swept, drawn from where they have been
  const PAST = 110
  const tracks = [0, 1].map(() => {
    const pos = new Float32Array((PAST + 1) * 6)
    const at = []
    for (let i = 0; i < PAST; i++) { const a = i * 2; at.push(a, a + 1, a + 2, a + 1, a + 3, a + 2, a, a + 2, a + 1, a + 1, a + 2, a + 3) } // both ways round, so that it is lit from above however it curls
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(pos, 3))
    g.setAttribute('normal', new T.BufferAttribute(new Float32Array(pos.length), 3))
    g.setIndex(at)
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: 0xd0deef, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))
    m.frustumCulled = false
    m.receiveShadow = true
    rider.add(m)
    return { pos, g, m }
  })
  function paintTrack(k, list, f) { // list: [[a, b], ...] newest first, points in the snow
    const t = tracks[k]
    t.m.visible = list.length > 1
    if (!t.m.visible) return
    const nn = t.g.attributes.normal.array
    for (let i = 0; i <= PAST; i++) {
      const q = list[Math.min(i, list.length - 1)]
      for (const e of [0, 1]) { const p = add(q[e], f.n, 0.003); const o = i * 6 + e * 3; t.pos[o] = p.x; t.pos[o + 1] = p.y; t.pos[o + 2] = p.z; nn[o] = f.n.x; nn[o + 1] = f.n.y; nn[o + 2] = f.n.z }
    }
    t.g.attributes.position.needsUpdate = true
    t.g.attributes.normal.needsUpdate = true
  }

  // ---- a chair of the lift
  const chair = new T.Group()
  {
    const metal = solid(0x5b6b86, 0.5)
    const pad = solid(0x2c3654, 0.8)
    const put = (g, x, y, z, rx = 0) => { const m = new T.Mesh(g, rx === null ? metal : pad); m.position.set(x, y, z); if (rx) m.rotation.x = rx; m.castShadow = true; chair.add(m) }
    put(new T.BoxGeometry(1.15, 0.05, 0.44), 0, 0, 0.02, 0.0001)
    put(new T.BoxGeometry(1.15, 0.42, 0.05), 0, 0.26, -0.22, -0.16)
    for (const x of [-0.6, 0.6]) put(new T.BoxGeometry(0.035, 0.95, 0.035), x, 0.44, -0.2, null)
    put(new T.BoxGeometry(1.24, 0.035, 0.035), 0, 0.92, -0.2, null)
    put(new T.BoxGeometry(0.05, 1.5, 0.05), 0, 1.65, -0.2, null)
  }
  chair.visible = false
  rider.add(chair)

  // ---- marks
  const marks = new T.Group()
  rider.add(marks)
  const weight = new T.Mesh(new T.SphereGeometry(0.05, 24, 18), new T.MeshBasicMaterial({ color: INK.weight, depthTest: false, transparent: true }))
  const ring = new T.Mesh(new T.SphereGeometry(0.068, 24, 18), new T.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true }))
  ring.renderOrder = 21; weight.renderOrder = 22
  const dots = Array.from({ length: 12 }, () => { const d = new T.Mesh(new T.SphereGeometry(0.0145, 12, 10), weight.material); d.renderOrder = 21; marks.add(d); return d })
  marks.add(ring, weight)
  const pool = Object.fromEntries(Object.keys(INK).map((k) => [k, Array.from({ length: 4 }, () => { const a = arrow(INK[k]); marks.add(a); a.visible = false; return a })]))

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
  // lines: where the snow is pushed, [[a, b], ...]; push: how the rider moves, in m/s. Flakes leave the edge about as fast
  // as the rider, then the rider goes on and they lie still in the snow, so they end up behind like everything else.
  function spray(dt, f, lines, push, bite) {
    const v = Math.sqrt(dot(push, push))
    const count = v > 0.12 && lines.length ? Math.min(10, Math.round(v * bite * 7 * Math.min(2, dt * 60))) : 0
    for (let i = 0; i < count; i++) {
      const k = (next = (next + 1) % FLAKES)
      const l = lines[i % lines.length]
      const from = add(mix(l[0], l[1], rnd()), f.n, 0.015)
      fp[k * 3] = from.x; fp[k * 3 + 1] = from.y; fp[k * 3 + 2] = from.z
      fv[k] = { v: sum([push, 0.55 + rnd() * 0.6], [V(rnd() - 0.5, 0, rnd() - 0.5), 0.4], [f.n, 0.35 + rnd() * (0.5 + bite * 0.9)]), life: 0.7, lies: false }
    }
    for (let k = 0; k < FLAKES; k++) {
      const q = fv[k]
      if (q.life <= 0) { fp[k * 3 + 1] = -50; continue }
      q.life -= dt
      if (!q.lies) {
        q.v.y -= 5.5 * dt
        if (fp[k * 3] * f.n.x + fp[k * 3 + 1] * f.n.y + fp[k * 3 + 2] * f.n.z < 0.006 && dot(q.v, f.n) < 0) { q.lies = true; q.v = V(0, 0, 0) }
      }
      fp[k * 3] += (q.v.x - push.x) * dt; fp[k * 3 + 1] += (q.v.y - push.y) * dt; fp[k * 3 + 2] += (q.v.z - push.z) * dt
    }
    fg.attributes.position.needsUpdate = true
  }

  const state = { marks: true, size: [1, 1], view: 'side', fly: null, arrows: [], body: [], slope: null }

  function slope(theta) { // the trees stay upright whatever the hill does
    if (Math.abs(theta - state.slope) < 1e-6) return
    state.slope = theta
    hill.rotation.x = theta
    for (const g of moving) g.rotation.x = -theta
  }

  /**
   * p: the body. go: { x, s } metres travelled across and down. lines: how hard each edge is pressed,
   * board: { heel, toe, bad }, ski: [{ l, r }, { l, r }]. arrows: [{ from, to, ink, foot }]. tracks: see paintTrack.
   */
  function setPose(p0, { go = { x: 0, s: 0 }, lines = {}, arrows = [], swept = [], seat: bench = null, ball: dot0 = true, bend: more = [0, 0], glow = [0, 0] } = {}) {
    const isBoard = p0.kind === 'board'
    const p = isBoard && (more[0] || more[1]) ? { ...p0, feet: p0.feet.map((f, i) => bentFoot(f, p0, more[i])) } : p0
    slope(p.theta)
    bend(more)
    footM.forEach((m, i) => { m.emissive.setHex(glow[i] || 0); m.emissiveIntensity = 0.75 })
    state.pose = p
    board.visible = isBoard
    for (const s of skis) s.g.visible = !isBoard
    for (const s of poles) s.visible = !isBoard && !p.noPoles
    if (isBoard) {
      place(board, p.frame.mid, p.frame.along, p.frame.up, p.frame.across)
      straps[1].forEach((m) => { m.visible = Boolean(p.feet[1].strapped) })
      boardEdges[0](0.008 + (lines.heel || 0) * 0.012, lines.bad === 'heel' ? INK.bad : INK.force, state.marks && lines.heel > 0.05 ? 1 : 0)
      boardEdges[1](0.008 + (lines.toe || 0) * 0.012, lines.bad === 'toe' ? INK.bad : INK.force, state.marks && lines.toe > 0.05 ? 1 : 0)
    } else {
      p.skis.forEach((k, i) => {
        place(skis[i].g, k.mid, k.along, k.up, cross(k.along, k.up))
        const e = (lines.ski && lines.ski[i]) || {}
        skis[i].edges[0](0.006 + (e.l || 0) * 0.012, e.bad ? INK.bad : INK.force, state.marks && e.l > 0.05 ? 1 : 0)
        skis[i].edges[1](0.006 + (e.r || 0) * 0.012, e.bad ? INK.bad : INK.force, state.marks && e.r > 0.05 ? 1 : 0)
      })
    }
    for (const i of [0, 1]) {
      const f = p.feet[i]
      boots[i].visible = isBoard
      if (isBoard) { const z = unit(add(f.aim, f.up, -dot(f.aim, f.up))); place(boots[i], f.p, cross(f.up, z), f.up, z) }
      const hip = add(p.hipsP[i], p.low, -0.015)
      const shin = unit(sub(p.knees[i], f.p))
      const end = add(f.p, shin, isBoard ? 0.1 : 0.17)
      const ahead = unit(sum([f.aim, 1], [p.pelvis.f, 0.3]))
      legs[i].set(through(hip, p.knees[i], end, N, 0.26), taper(N, [0.098, 0.094, 0.078, 0.076, 0.072]), taper(N, [0.104, 0.092, 0.08, 0.072, 0.074]), ahead)
      const at = (k) => add(f.p, shin, k)
      shafts[i].mesh.material = isBoard ? footM[i] : shell
      const tall = isBoard ? [-0.045, 0, 0.06, 0.12, 0.16] : [-0.05, 0.02, 0.09, 0.17, 0.22]
      shafts[i].set(tall.map(at), isBoard ? [0.05, 0.056, 0.061, 0.064, 0.064] : [0.052, 0.058, 0.062, 0.066, 0.064], isBoard ? [0.058, 0.062, 0.066, 0.068, 0.068] : [0.064, 0.068, 0.07, 0.072, 0.07], f.aim)
      const inward = i ? 1 : -1
      arms[i].set(through(sum([p.shoulders[i], 1], [p.upT, -0.035], [p.side, inward * 0.05]), p.elbows[i], p.hands[i], N, 0.3), taper(N, [0.046, 0.066, 0.057, 0.05, 0.044]), taper(N, [0.05, 0.068, 0.058, 0.05, 0.045]), sum([p.fwd, 1], [p.upT, 0.25]))
      const d = unit(sub(p.hands[i], p.elbows[i]))
      mitts[i].position.copy(v3(add(p.hands[i], d, 0.045)))
      mitts[i].quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), v3(d))
      if (poles[i].visible) {
        const grip = add(p.hands[i], d, 0.05)
        const tip = p.poleTips ? p.poleTips[i] : sum([p.feet[i].p, 1], [p.frame.along, -0.62], [p.frame.side, (i ? -1 : 1) * 0.3], [p.frame.n, 0.05 - SKI.ankleUp])
        const way = unit(sub(grip, tip))
        poles[i].position.copy(v3(grip))
        poles[i].quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v3(way))
        poles[i].scale.set(1, p.poleTips ? Math.max(0.4, Math.sqrt(dot(sub(grip, tip), sub(grip, tip)))) : 1.12, 1)
      }
    }
    const low = p.low
    seat.set([-0.1, -0.065, -0.03, 0.0, 0.03, 0.05, 0.07].map((k) => add(p.hips, low, k)), [0.085, 0.135, 0.158, 0.162, 0.152, 0.13, 0.1], [0.07, 0.098, 0.114, 0.116, 0.105, 0.09, 0.07], p.pelvis.f)
    const hem = add(p.hips, low, -0.03)
    const collar = add(p.neck, p.upT, 0.035)
    jacket.set(through(hem, mix(p.waistP, mix(hem, p.neck, 0.45), 0.35), collar, 15, 0.45), taper(15, [0.192, 0.18, 0.165, 0.172, 0.19, 0.178, 0.08]), taper(15, [0.146, 0.134, 0.12, 0.122, 0.124, 0.108, 0.072]), unit(sum([p.fwd, 1], [p.pelvis.f, 0.6])))
    const skull = cross(p.face.f, p.face.l)
    place(head, add(p.head, skull, 0.02), p.face.l, skull, p.face.f)
    chair.visible = Boolean(bench)
    if (bench) place(chair, bench.at, cross(V(0, 1, 0), bench.ahead), V(0, 1, 0), bench.ahead)

    // marks
    const on = state.marks
    marks.visible = on
    for (const m of [weight, ring, ...dots]) m.visible = dot0
    weight.position.copy(v3(p.com)); ring.position.copy(weight.position)
    dots.forEach((d, i) => d.position.copy(v3(mix(p.com, p.spot, (i + 1.6) / (dots.length + 1)))))
    ring.material.opacity = 0.95
    const used = { weight: 0, force: 0, toes: 0, bad: 0 }
    for (const k of Object.keys(pool)) for (const a of pool[k]) a.visible = false
    state.arrows = []
    for (const a of arrows) {
      const g = pool[a.ink][used[a.ink]++]
      if (!g || (a.foot !== undefined && state.near !== undefined && state.near >= 0 && a.foot !== state.near)) continue
      g.userData.set(a.from, a.to, 1)
      if (g.visible && on) state.arrows.push(a)
    }
    state.body = [p.head, mix(p.head, p.neck, 0.6), ...p.shoulders, p.waistP, p.hips, ...p.knees, ...p.feet.map((f) => f.p), ...p.hands, ...p.elbows]
    state.joints = p
    for (const k of [0, 1]) paintTrack(k, swept[k] || [], p.frame)

    // the hill slides past
    const gone = { x: state.flip ? -go.x : go.x, s: go.s }
    const snowy = snowAt(gone)
    tex.offset.set(snowy.u, snowy.v)
    const near2 = (q) => (q.x - cam.position.x) ** 2 + (q.z - cam.position.z) ** 2 // nothing may stand right before the eye
    for (const g of moving) { const q = treeAt(g.userData, gone); g.position.set(q.x, 0, q.z); g.visible = near2(g.position) > 30 }
  }

  function size() {
    const w = canvas.clientWidth || 1
    const h = canvas.clientHeight || 1
    if (w !== state.size[0] || h !== state.size[1]) {
      state.size = [w, h]
      gl.setSize(w, h, false)
      cam.aspect = w / h
      if (state.shift) cam.setViewOffset(w, h, -state.shift, 0, w, h); else cam.clearViewOffset()
      cam.updateProjectionMatrix()
    }
  }
  const back = () => clamp(1.03 / cam.aspect, 0.92, 1.3) // stand further off when the window is narrow
  function view(name, quick = false) {
    size()
    const g = VIEWS[name]
    state.view = name
    const at = new T.Vector3(...g.at)
    at.y += state.up || 0
    at.z += state.pan || 0
    const from = new T.Vector3(g.from[0], g.from[1] + (state.up || 0), g.from[2] + (state.pan || 0)).sub(at).multiplyScalar(back() * (state.zoom || 1)).add(at)
    if (state.flip && name !== 'side') from.x = -from.x
    if (quick) { cam.position.copy(from); turn.target.copy(at); state.fly = null; turn.update() } else state.fly = { p0: cam.position.clone(), t0: turn.target.clone(), from, at, k: 0 }
  }
  turn.addEventListener('start', () => { state.fly = null; if (state.onTurn) state.onTurn() })

  const probe = new T.Vector3()
  const toCam = new T.Vector3()
  function declutter() { // from the side the two feet cover each other: only the nearer one carries arrows
    state.near = -1
    const p = state.joints
    if (!p) return
    const line = sub(p.feet[0].p, p.feet[1].p)
    toCam.copy(cam.position).sub(turn.target).normalize()
    if (state.flip) toCam.x = -toCam.x
    const k = (line.x * toCam.x + line.y * toCam.y + line.z * toCam.z) / (Math.sqrt(dot(line, line)) || 1)
    if (Math.abs(k) > 0.8) state.near = k > 0 ? 0 : 1
  }
  // ---- a second, small window on the same scene: both feet from the front. yaw 0 = straight from where the toes point
  const near = { el: null, yaw: 0, pitch: 0, far: 1.5, rect: null }
  const cam2 = new T.PerspectiveCamera(27, 1, 0.05, 60)
  function close() {
    if (!near.el || !state.pose || state.pose.kind !== 'board') return
    const b = near.el
    const q = { x: b.offsetLeft + b.clientLeft, y: b.offsetTop + b.clientTop, w: b.clientWidth, h: b.clientHeight }
    if (!q.w) return
    const { frame, feet } = state.pose
    const flat = unit(V(frame.across.x, 0, frame.across.z))
    const nose = unit(V(frame.along.x, 0, frame.along.z))
    const at = add(mix(feet[0].p, feet[1].p, 0.5), V(0, 1, 0), near.up || 0)
    const c = Math.cos(near.pitch) * near.far
    const from = sum([at, 1], [flat, Math.cos(near.yaw) * c], [nose, Math.sin(near.yaw) * c], [V(0, 1, 0), Math.sin(near.pitch) * near.far])
    const m = state.flip ? -1 : 1
    cam2.position.set(from.x * m, from.y, from.z)
    cam2.aspect = q.w / q.h
    cam2.updateProjectionMatrix()
    cam2.lookAt(at.x * m, at.y, at.z)
    near.rect = q
    const y = state.size[1] - q.y - q.h
    gl.setScissorTest(true)
    gl.setScissor(q.x, y, q.w, q.h)
    gl.setViewport(q.x, y, q.w, q.h)
    gl.shadowMap.autoUpdate = false
    flakes.visible = false // so near they are only squares
    gl.render(scene, cam2)
    flakes.visible = true
    gl.shadowMap.autoUpdate = true
    gl.setScissorTest(false)
    gl.setViewport(0, 0, state.size[0], state.size[1])
  }
  const inWindow = (p) => { probe.set(state.flip ? -p.x : p.x, p.y, p.z).project(cam2); return { x: ((probe.x + 1) / 2) * near.rect.w, y: ((1 - probe.y) / 2) * near.rect.h, deep: probe.z } }
  const onPage = (p) => { probe.set(state.flip ? -p.x : p.x, p.y, p.z).project(cam); return { x: ((probe.x + 1) / 2) * state.size[0], y: ((1 - probe.y) / 2) * state.size[1] } }
  return {
    setPose, view, size, spray, scene, cam, gl, turn, onPage,
    marks(on) { state.marks = on },
    mirror(on) { rider.scale.x = on ? -1 : 1; state.flip = on },
    frame(o) { state.zoom = o && o.zoom; state.up = (o && o.up) || 0; state.pan = (o && o.z) || 0 },
    onTurn(f) { state.onTurn = f },
    get near() { return state.near === undefined ? -1 : state.near },
    // everything a word must not cover, as circles on the page
    busy() {
      const out = []
      for (const a of state.arrows) for (let k = 0; k <= 6; k++) { const q = onPage(mix(a.from, a.to, k / 6)); out.push({ ...q, r: k > 3 ? 13 : 8, hard: 1 }) }
      for (const p of state.body) out.push({ ...onPage(p), r: 15, hard: 0 })
      return out
    },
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
      close()
    },
    near2: near,
    feetInWindow: () => (near.rect && state.pose ? state.pose.feet.map((f) => inWindow(f.p)) : null),
    shift(px) { state.shift = px; state.size = [0, 0] }, // the rider stands beside the small window
    close() { turn.dispose(); gl.dispose() },
  }
}
