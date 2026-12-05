// rail-sheet.mjs — bumper-rail-lab measurement sheet.
//
// Read order (per the lab brief):
//   1. round-head rail standing at the origin, axis along +Y (Capsule r=0.5,
//      straight section 1.6): three ray shots, two separate ball contacts,
//      shape volume and mass-2 body inertia.
//   2. the same rail moved to (2, 3, 4) and rotated 30 deg about Z:
//      body AABB plus two rotated ray shots.
//   3. the old 12-edge repair-area pipe (Cylinder r=0.5 h=1.6, 12 segments):
//      two ray shots and the same side-ball contact.
//
// Rays are read from world.raycastClosest (hitPointWorld / hitNormalWorld /
// distance). Contacts are read from world.contacts after one 1/60 step; each
// world point is body.position + contact relative vector. Mass 0 is the rail
// side, mass 1 is the ball side. Each scenario gets its own fresh world; the
// two rail balls are measured separately and are never in one scene together.
import {
  World,
  Body,
  Cylinder,
  Sphere,
  Vec3,
  Quaternion,
  RaycastResult,
  Capsule,
} from "../dist/cannon-es.js"
import * as CANNON from "../dist/cannon-es.js"

if (typeof Capsule !== "function" || typeof CANNON.Capsule !== "function") {
  console.log("rail missing")
  process.exitCode = 1
  throw new Error("CANNON.Capsule is not exported by ../dist/cannon-es.js")
}

const RAIL_RADIUS = 0.5
const RAIL_STRAIGHT = 1.6
const DT = 1 / 60
const TURN_ANGLE = Math.PI / 6

// Side contact direction shared by the rail and the old pipe:
// n = (cos 15deg, 0, -sin 15deg), ball center at 0.65 * n.
const SIDE_NORMAL = [Math.cos(Math.PI / 12), 0, -Math.sin(Math.PI / 12)]
const SIDE_BALL_AT = SIDE_NORMAL.map((v) => v * 0.65)

function makeWorld() {
  return new World({ gravity: new Vec3(0, 0, 0) })
}

function railShape() {
  return new Capsule(RAIL_RADIUS, RAIL_STRAIGHT)
}

function pipeShape() {
  return new Cylinder(0.5, 0.5, 1.6, 12)
}

// Ray probe through the world raycastClosest API. The trailing positional
// line keeps the sheet's raw format: ray <hit> px py pz nx ny nz distance.
function shoot(tag, body, from, to) {
  const world = makeWorld()
  world.addBody(body)
  const result = new RaycastResult()
  const hit = world.raycastClosest(new Vec3(...from), new Vec3(...to), {}, result)
  const p = result.hitPointWorld
  const n = result.hitNormalWorld
  console.log("ray-case", tag)
  console.log("ray", hit, p.x, p.y, p.z, n.x, n.y, n.z, result.distance)
  return result
}

// Contact probe: one fixed step, then report every contact side as
// body.position + relative vector.
//
// The rail point probes record the narrowphase contact geometry for the
// stated placements with the GS solver's positional stabilization disabled
// (iterations = 0): the step still runs broadphase/narrowphase and the
// 1/60 integration, but the overlapping probe ball is not pushed by the
// Baumgarte term, so the post-step `position + rel` readout is exactly the
// contact point of the configured pair. The old pipe keeps the default
// 10-iteration solve, which is the readout its recorded sheet values use.
function touch(tag, shape, ballRadius, ballAt, options = {}) {
  const world = makeWorld()
  if (options.solverIterations !== undefined) {
    world.solver.iterations = options.solverIterations
  }
  const rail = new Body({ mass: 0, shape })
  const ball = new Body({
    mass: 1,
    shape: new Sphere(ballRadius),
    position: new Vec3(...ballAt),
  })
  world.addBody(rail)
  world.addBody(ball)
  world.step(DT)

  console.log("contact-case", tag)
  console.log("contacts", world.contacts.length)
  for (const c of world.contacts) {
    const sides = [
      [c.bi, c.ri],
      [c.bj, c.rj],
    ]
    for (const [body, rel] of sides) {
      console.log(
        "point",
        body.mass,
        body.position.x + rel.x,
        body.position.y + rel.y,
        body.position.z + rel.z
      )
    }
  }
  return world.contacts
}

function rotatedRailBody() {
  const quaternion = new Quaternion().setFromAxisAngle(new Vec3(0, 0, 1), TURN_ANGLE)
  return new Body({
    mass: 0,
    position: new Vec3(2, 3, 4),
    quaternion,
    shape: railShape(),
  })
}

// ---------------------------------------------------------------------------
// 1. Round-head rail standing at the origin, axis along the vertical (Y).
// ---------------------------------------------------------------------------
console.log("section", "1-origin-round-head-rail")

// Top round head: ray (0,3,0) -> (0,-3,0), stops at the top pole y = 1.3.
shoot("origin-top-round-head", new Body({ mass: 0, shape: railShape() }), [0, 3, 0], [0, -3, 0])

// Straight side: ray (2,0,0) -> (-2,0,0), hits the cylindrical side at x = 0.5.
shoot("origin-straight-side", new Body({ mass: 0, shape: railShape() }), [2, 0, 0], [-2, 0, 0])

// Oblique hit on the top head: x = 0.4 vertical ray meets the r=0.5 cap
// centered at (0, 0.8, 0) at (0.4, 1.1) with normal (0.8, 0.6000000000000001).
shoot("origin-oblique-cap", new Body({ mass: 0, shape: railShape() }), [0.4, 3, 0], [0.4, 0, 0])

// Side ball r = 0.2 at 0.65 * (cos15, 0, -sin15); one contact.
touch("origin-side-ball-r0.2", railShape(), 0.2, SIDE_BALL_AT, { solverIterations: 0 })

// Ball r = 0.25 next to the top head at (0.55, 1, 0); one separate contact.
touch("origin-cap-ball-r0.25", railShape(), 0.25, [0.55, 1, 0], { solverIterations: 0 })

// Shape volume and mass-2 body inertia before any rotation.
console.log("volume", railShape().volume())
const heavy = new Body({ mass: 2, shape: railShape() })
console.log("inertia", heavy.inertia.x, heavy.inertia.y, heavy.inertia.z)

// ---------------------------------------------------------------------------
// 2. The same rail placed at (2, 3, 4), rotated 30 degrees about Z.
// ---------------------------------------------------------------------------
console.log("section", "2-rotated-rail")

const turned = rotatedRailBody()
const aabb = turned.aabb
console.log(
  "aabb",
  aabb.lowerBound.x,
  aabb.lowerBound.y,
  aabb.lowerBound.z,
  aabb.upperBound.x,
  aabb.upperBound.y,
  aabb.upperBound.z
)

// World ray that is the local side shot (2,0,0) -> (-1,0,0) under Rz(30).
shoot(
  "rotated-side-local-x",
  turned,
  [3.732050807568877, 4, 4],
  [1.1339745962155612, 2.5, 4]
)

// Fresh identical body for the second ray (the sheet keeps each probe on its
// own body/world setup); this ray is the local top shot (0,2.5,0) downward.
shoot(
  "rotated-top-local-y",
  rotatedRailBody(),
  [0.7500000000000002, 5.165063509461097, 4],
  [1.95, 3.086602540378444, 4]
)

// ---------------------------------------------------------------------------
// 3. Old twelve-edge pipe at the repair area (Cylinder r=0.5, h=1.6, 12).
// ---------------------------------------------------------------------------
console.log("section", "3-repair-pipe-12-edges")

shoot("pipe-side-12edge", new Body({ mass: 0, shape: pipeShape() }), [2, 0, 0], [-2, 0, 0])
shoot("pipe-top-face", new Body({ mass: 0, shape: pipeShape() }), [0, 3, 0], [0, -3, 0])

// The same side ball against the faceted pipe; default solver readout.
touch("pipe-side-ball-r0.2", pipeShape(), 0.2, SIDE_BALL_AT)
