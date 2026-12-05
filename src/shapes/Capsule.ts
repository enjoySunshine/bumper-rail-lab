import { Shape, SHAPE_TYPES } from './Shape'
import { Vec3 } from '../math/Vec3'
import type { Quaternion } from '../math/Quaternion'

/**
 * Capsule (round-head rail / 圆头护栏).
 *
 * The shape is the Minkowski sum of a straight segment along the local Y axis
 * and a sphere of radius {@link radius}. The straight cylindrical section has
 * length {@link height} (the distance between the two cap centers), and the two
 * hemispherical heads have the same radius and are centered at y = +/- height/2.
 *
 * With `new Capsule(0.5, 1.6)` the straight section is 1.6 long, the head
 * radius is 0.5, and the total half extent along Y is 1.3 (top pole at y = 1.3).
 */
export class Capsule extends Shape {
  /** Radius of the cylindrical section and of both round heads. */
  radius: number
  /** Length of the straight cylindrical section (distance between the cap centers). */
  height: number

  /**
   * @param radius Head / cylinder radius.
   * @param height Length of the straight section (not counting the round heads).
   */
  constructor(radius = 0.5, height = 1.6) {
    super({ type: SHAPE_TYPES.CAPSULE })
    this.radius = radius
    this.height = height
    this.updateBoundingSphereRadius()
  }

  override updateBoundingSphereRadius(): void {
    // Enclosing sphere centered at the capsule midpoint reaches the cap poles.
    this.boundingSphereRadius = this.radius + this.height / 2
  }

  /**
   * Volume = cylinder (pi r^2 h) + one full sphere (two hemispherical heads, 4/3 pi r^3).
   * For r = 0.5, h = 1.6 this is 17*pi/30 = 1.780235837034216.
   */
  override volume(): number {
    const r = this.radius
    const h = this.height
    return Math.PI * r * r * h + (4 / 3) * Math.PI * r * r * r
  }

  /**
   * Local diagonal inertia of the uniform-density composite capsule.
   *
   * Note: this engine's {@link Body.updateMassProperties} approximates body
   * inertia from the world AABB half extents via {@link Box.calculateInertia},
   * so `body.inertia` for the sheet's mass-2 rail is the AABB-box value
   * (1.2933333333333334, 0.3333333333333333, 1.2933333333333334).
   */
  override calculateLocalInertia(mass: number, target: Vec3 = new Vec3()): Vec3 {
    const r = this.radius
    const h = this.height
    const vCylinder = Math.PI * r * r * h
    const vCaps = (4 / 3) * Math.PI * r * r * r
    const vTotal = vCylinder + vCaps
    const mCylinder = (mass * vCylinder) / vTotal
    const mCaps = (mass * vCaps) / vTotal

    // Straight cylinder, axis along Y.
    const iyCylinder = 0.5 * mCylinder * r * r
    const ixzCylinder = (mCylinder * (3 * r * r + h * h)) / 12

    // Two hemispherical heads together behave (for inertia about the origin)
    // like two half spheres centered at y = +/- h/2.
    const iyCaps = 0.4 * mCaps * r * r
    const ixzCaps = mCaps * (0.4 * r * r + (3 * r * h) / 16 + (h * h) / 4)

    target.set(ixzCylinder + ixzCaps, iyCylinder + iyCaps, ixzCylinder + ixzCaps)
    return target
  }

  /**
   * World AABB of the capsule.
   *
   * The capsule is the segment from (0, -h/2, 0) to (0, h/2, 0) dilated by a
   * ball of radius r. The support half extent along world axis k is therefore
   * `(h/2) * |axisWorld.k| + r`, where `axisWorld` is the local Y axis rotated
   * into world space. This is exact for the smooth capsule (not a faceted
   * tessellation), so a Z rotation of 30 degrees gives the sheet's bounds.
   */
  override calculateWorldAABB(position: Vec3, quaternion: Quaternion, min: Vec3, max: Vec3): void {
    const r = this.radius
    const halfStraight = this.height / 2

    const axis = new Vec3(0, 1, 0)
    quaternion.vmult(axis, axis)

    const ex = halfStraight * Math.abs(axis.x) + r
    const ey = halfStraight * Math.abs(axis.y) + r
    const ez = halfStraight * Math.abs(axis.z) + r

    min.set(position.x - ex, position.y - ey, position.z - ez)
    max.set(position.x + ex, position.y + ey, position.z + ez)
  }
}
