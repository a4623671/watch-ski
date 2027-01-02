// How the hill goes past a rider who stays in the middle of the picture: always the opposite way, as far as the rider went.
export const TILE = 2.4 // m of snow in one picture of it
const turn = (v) => ((v % 1) + 1) % 1
const wrap = (v, half) => (((v + half) % (2 * half)) + 2 * half) % (2 * half) - half

/** Where the picture of the snow starts. go: metres the rider went across (x) and down (s). Up in the picture is up the hill. */
export const snowAt = (go) => ({ u: turn(go.x / TILE), v: turn(-go.s / TILE) })
/** Where a tree that stood at x, z (z: down the hill) is now. */
export const treeAt = (q, go) => ({ x: q.x - wrap(go.x, 400), z: wrap(q.z - go.s, 30) })
