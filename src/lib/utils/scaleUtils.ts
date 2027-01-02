import { Euler, Group, LineSegments, Mesh, PerspectiveCamera, Quaternion, Vector3 } from 'three'
import type { Spring } from 'math/time'
import type { Vec3 } from 'math'
import { spring3 } from 'math/time'
import { validateNumeric } from './validation'
import { EPSILON_1e7 } from './numberUtils'

const _scaleSprings = new WeakMap<Mesh | Group, Spring<Vec3>>()
const _scaleTarget: Vec3 = [0, 0, 0]
const _fitScale = new Vector3()
const _cameraToTarget = new Quaternion()
const _cameraRight = new Vector3()
const _cameraUp = new Vector3()
const _cameraBackward = new Vector3()
const _edgeDirection = new Vector3()

const _setScaleSprings = (target: Mesh | Group): Spring<Vec3> => {
  let state = _scaleSprings.get(target)

  if (state === undefined) {
    state = spring3.create([target.scale.x, target.scale.y, target.scale.z])
    _scaleSprings.set(target, state)
  }
  return state
}

// Returns the largest dot product of direction and any corner of a box that is centered at 0,0,0.
const _getBoxReach = (
  size: Vector3,
  direction: Vector3
): number => (
  ((Math.abs(direction.x) * size.x) + (Math.abs(direction.y) * size.y) + (Math.abs(direction.z) * size.z)) / 2
)

// Sets _cameraRight, _cameraUp and _cameraBackward to the camera's axes, converted to target's own axes.
// A box's size is measured along target's own axes, so both must be in the same axes before they are compared.
const _setCameraAxes = (
  rotation: Quaternion | Euler,
  cameraRotation: Quaternion
): void => {
  if (rotation instanceof Euler) _cameraToTarget.setFromEuler(rotation)
  else _cameraToTarget.copy(rotation)

  _cameraToTarget.invert().multiply(cameraRotation)
  _cameraRight.set(1, 0, 0).applyQuaternion(_cameraToTarget)
  _cameraUp.set(0, 1, 0).applyQuaternion(_cameraToTarget)
  _cameraBackward.set(0, 0, 1).applyQuaternion(_cameraToTarget)
}

// Sets target's scale to the scale at which target fills the smaller of the camera's visible width and height, at the given distance.
// damping === true: moves target.scale one frame closer to that scale.
// damping === false: sets target.scale to that scale immediately.
export const fitToPerspectiveCameraFrustum = (
  camera: PerspectiveCamera,
  size: Vector3, // bounding box dimensions of target. 
  target: Mesh | Group | LineSegments,
  multiplier: number, // multiplier for adjusting scale.
  damping: boolean = false,
  frameDelta: number = 0.08, // ignored when damping === false
  distance: number,  // distance from the camera, along its forward axis, at which target is fitted.
  smoothTime: number = 0.3, // ignored when damping === false
): void => {
  if (!validateNumeric(distance) || distance <= camera.near || distance >= camera.far) {
    console.warn(`fitToPerspectiveCameraFrustum: distance must be ${camera.near} < distance < ${camera.far}. Received: ${distance}`)
    return
  }

  const maxBoundingBoxDimension: number = Math.max(size.x, size.y)
  const verticalFOVinRadians: number = (camera.fov * Math.PI) / 180
  const visibleHeight: number = 2 * Math.tan(verticalFOVinRadians / 2) * distance
  const visibleWidth: number = visibleHeight * camera.aspect
  const minFrustumDimension: number = Math.min(visibleHeight, visibleWidth)
  const scaleFactor: number = multiplier * minFrustumDimension / (maxBoundingBoxDimension > 0 ? maxBoundingBoxDimension : 1)

  _fitScale.set(scaleFactor, scaleFactor, scaleFactor)

  if (target.scale.distanceTo(_fitScale) > EPSILON_1e7 && !(target instanceof LineSegments)) {
    const state = _setScaleSprings(target)

    if (damping) {
      _scaleTarget[0] = _scaleTarget[1] = _scaleTarget[2] = scaleFactor
      spring3.damp(state, _scaleTarget, smoothTime, frameDelta)
    }
    else {
      state.value[0] = state.value[1] = state.value[2] = scaleFactor
      state.velocity[0] = state.velocity[1] = state.velocity[2] = 0
    }
    target.scale.set(state.value[0], state.value[1], state.value[2])
  }
}

// Returns the uniform scale at which an object of the given size fills the smaller of the camera's visible width and height, at the given distance.
// Returns null when distance is not between camera.near and camera.far.
export const getFrustumFitScale = (
  camera: PerspectiveCamera,
  size: Vector3, // bounding box dimensions of target. 
  multiplier: number, // multiplier for adjusting scale.
  distance: number,  // distance from the camera, along its forward axis, at which target is fitted.
): number | null => {
  if (!validateNumeric(distance) || distance <= camera.near || distance >= camera.far) {
    console.warn(`getFrustumFitScale(): distance must be ${camera.near} < distance < ${camera.far}. Received: ${distance}`)
    return null
  }

  const maxBoundingBoxDimension: number = Math.max(size.x, size.y)
  const verticalFOVinRadians: number = (camera.fov * Math.PI) / 180
  const visibleHeight: number = 2 * Math.tan(verticalFOVinRadians / 2) * distance
  const visibleWidth: number = visibleHeight * camera.aspect
  const minFrustumDimension: number = Math.min(visibleHeight, visibleWidth)

  return multiplier * minFrustumDimension / (maxBoundingBoxDimension > 0 ? maxBoundingBoxDimension : 1)
}

// Returns the largest uniform scale at which a rotated box is entirely inside the camera's frustum, times multiplier.
// The box's center is assumed to be on the camera's forward axis, at the given distance.
// The returned scale depends on rotation, cameraRotation and distance.
// To keep the scale constant while target or the camera moves, pass values that do not change: their resting rotations and a fixed distance.
// Returns null when distance is not between camera.near and camera.far, or when size is 0,0,0 or not numeric.
export const getOrientedFrustumFitScale = (
  camera: PerspectiveCamera,
  size: Vector3, // dimensions of target's bounding box along target's own axes, before rotation and scale are applied.
  rotation: Quaternion | Euler, // rotation of target in world space.
  cameraRotation: Quaternion, // rotation of the camera in world space.
  multiplier: number, // multiplier for adjusting scale.
  distance: number, // distance from the camera to the center of the box, along the camera's forward axis.
): number | null => {
  if (!validateNumeric(distance) || distance <= camera.near || distance >= camera.far) {
    console.warn(`getOrientedFrustumFitScale(): distance must be ${camera.near} < distance < ${camera.far}. Received: ${distance}`)
    return null
  }

  _setCameraAxes(rotation, cameraRotation)

  // Half of the visible height and width at a distance of 1.
  const halfHeight: number = Math.tan((camera.fov * Math.PI) / 360)
  const halfWidth: number = halfHeight * camera.aspect

  // A corner that is x to the right of the box's center and z closer to the camera is inside the right edge of the view when
  // scale * x <= (distance - scale * z) * halfWidth, which is the same as scale <= distance / (x / halfWidth + z).
  // edgeReach is the largest (x / halfWidth + z) of any corner, for whichever of the right, left, top and bottom edges is reached first.
  const edgeReach: number = Math.max(
    _getBoxReach(size, _edgeDirection.copy(_cameraBackward).addScaledVector(_cameraRight, 1 / halfWidth)),
    _getBoxReach(size, _edgeDirection.copy(_cameraBackward).addScaledVector(_cameraRight, -1 / halfWidth)),
    _getBoxReach(size, _edgeDirection.copy(_cameraBackward).addScaledVector(_cameraUp, 1 / halfHeight)),
    _getBoxReach(size, _edgeDirection.copy(_cameraBackward).addScaledVector(_cameraUp, -1 / halfHeight))
  )
  if (!validateNumeric(edgeReach) || edgeReach <= 0) {
    console.warn(`getOrientedFrustumFitScale(): invalid size or rotation. Received size: ${size.x}, ${size.y}, ${size.z}`)
    return null
  }

  // The front and back of the box must also stay between camera.near and camera.far.
  const depthReach: number = _getBoxReach(size, _cameraBackward)
  const maxDepthReach: number = Math.min(distance - camera.near, camera.far - distance)

  return multiplier * Math.min(distance / edgeReach, maxDepthReach / depthReach)
}

// Returns the smallest uniform scale at which a background covers the camera's whole view, times multiplier.
// The view is measured at distance, where it is widest. Pass the largest distance at which target's borders can still be seen, such as fog.far.
// The camera can move sideways, so target must also cover the view when the view's center is not at target's center.
// Returns null when distance is not between camera.near and camera.far, or when the scale is not a number greater than 0.
export const getFrustumCoverScale = (
  camera: PerspectiveCamera,
  size: Vector3, // dimensions of target's bounding box along target's own axes, before rotation and scale are applied.
  rotation: Quaternion | Euler, // rotation of target in world space.
  cameraRotation: Quaternion, // resting rotation of the camera in world space.
  viewOffsetX: number, // the farthest the view's center moves from target's center along the camera's right axis, measured at distance.
  viewOffsetY: number, // the farthest the view's center moves from target's center along the camera's up axis, measured at distance.
  multiplier: number, // multiplier for adjusting scale.
  distance: number, // distance from the camera, along its forward axis, at which the view must be covered.
): number | null => {
  if (!validateNumeric(distance) || distance <= camera.near || distance >= camera.far) {
    console.warn(`getFrustumCoverScale(): distance must be ${camera.near} < distance < ${camera.far}. Received: ${distance}`)
    return null
  }

  _setCameraAxes(rotation, cameraRotation)

  const halfVisibleHeight: number = Math.tan((camera.fov * Math.PI) / 360) * distance
  const halfVisibleWidth: number = halfVisibleHeight * camera.aspect

  // Target must cover both the width and the height, so the larger of the two scales is used.
  const scale: number = multiplier * Math.max(
    (viewOffsetX + halfVisibleWidth) / _getBoxReach(size, _cameraRight),
    (viewOffsetY + halfVisibleHeight) / _getBoxReach(size, _cameraUp)
  )
  if (!validateNumeric(scale) || scale <= 0) {
    console.warn(`getFrustumCoverScale(): invalid size, rotation, offset or multiplier. Received size: ${size.x}, ${size.y}, ${size.z}`)
    return null
  }
  return scale
}

// Sets the uniform scale of the target.
// damping === true: moves target.scale one frame closer to scale. Call it every frame.
// damping === false: sets target.scale to scale immediately.
export const setUniformScale = (
  target: Mesh | Group,
  scale: number,
  damping: boolean = false,
  smoothTime: number = 0.3, // ignored when damping === false
  frameDelta: number = 0.08, // ignored when damping === false
): void => {

  if (!validateNumeric(scale)) {
    console.warn(`setUniformScale() received invalid scale: ${scale}`)
    return
  }

  _fitScale.set(scale, scale, scale)

  if (target.scale.distanceTo(_fitScale) > EPSILON_1e7) {
    const state = _setScaleSprings(target)

    if (damping) {
      _scaleTarget[0] = _scaleTarget[1] = _scaleTarget[2] = scale
      spring3.damp(state, _scaleTarget, smoothTime, frameDelta)
    }
    else {
      state.value[0] = state.value[1] = state.value[2] = scale
      state.velocity[0] = state.velocity[1] = state.velocity[2] = 0
    }
    target.scale.set(state.value[0], state.value[1], state.value[2])
  }
}