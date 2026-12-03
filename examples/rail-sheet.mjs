import {
  World,
  Body,
  Cylinder,
  Sphere,
  Vec3,
  Quaternion,
  RaycastResult,
} from "../dist/cannon-es.js"
import * as CANNON from "../dist/cannon-es.js"

function makeWorld() {
  return new World({ gravity: new Vec3(0, 0, 0) })
}

function shoot(body, from, to) {
  const w = makeWorld()
  w.addBody(body)
  const result = new RaycastResult()
  const hit = w.raycastClosest(new Vec3(...from), new Vec3(...to), {}, result)
  const p = result.hitPointWorld
  const n = result.hitNormalWorld
  console.log("ray", hit, p.x, p.y, p.z, n.x, n.y, n.z, result.distance)
}

function touch(shape, radius, at) {
  const w = makeWorld()
  const rail = new Body({ mass: 0, shape })
  const ball = new Body({
    mass: 1,
    shape: new Sphere(radius),
    position: new Vec3(...at),
  })
  w.addBody(rail)
  w.addBody(ball)
  w.step(1 / 60)
  console.log("contacts", w.contacts.length)
  for (const c of w.contacts) {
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
}

function pipe() {
  return new Cylinder(0.5, 0.5, 1.6, 12)
}

const face = [Math.cos(Math.PI / 12), 0, -Math.sin(Math.PI / 12)].map((v) => v * 0.65)

console.log("pipe")
shoot(new Body({ mass: 0, shape: pipe() }), [2, 0, 0], [-2, 0, 0])
shoot(new Body({ mass: 0, shape: pipe() }), [0, 3, 0], [0, -3, 0])
touch(pipe(), 0.2, face)

const Capsule = CANNON.Capsule
if (typeof Capsule !== "function") {
  console.log("rail missing")
} else {
  console.log("rail")
  const rail = () => new Capsule(0.5, 1.6)
  shoot(new Body({ mass: 0, shape: rail() }), [2, 0, 0], [-2, 0, 0])
  shoot(new Body({ mass: 0, shape: rail() }), [0, 3, 0], [0, -3, 0])
  shoot(new Body({ mass: 0, shape: rail() }), [0.4, 3, 0], [0.4, 0, 0])
  touch(rail(), 0.2, face)
  touch(rail(), 0.25, [0.55, 1, 0])
  console.log("volume", rail().volume())
  const heavy = new Body({ mass: 2, shape: rail() })
  console.log("inertia", heavy.inertia.x, heavy.inertia.y, heavy.inertia.z)
  const q = () => new Quaternion().setFromAxisAngle(new Vec3(0, 0, 1), Math.PI / 6)
  const turned = new Body({
    mass: 0,
    position: new Vec3(2, 3, 4),
    quaternion: q(),
    shape: rail(),
  })
  const box = turned.aabb
  console.log(
    "aabb",
    box.lowerBound.x,
    box.lowerBound.y,
    box.lowerBound.z,
    box.upperBound.x,
    box.upperBound.y,
    box.upperBound.z
  )
  shoot(turned, [3.732050807568877, 4, 4], [1.1339745962155612, 2.5, 4])
  const turned2 = new Body({
    mass: 0,
    position: new Vec3(2, 3, 4),
    quaternion: q(),
    shape: rail(),
  })
  shoot(
    turned2,
    [0.7500000000000002, 5.165063509461097, 4],
    [1.95, 3.086602540378444, 4]
  )
}
