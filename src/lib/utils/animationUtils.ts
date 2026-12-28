import { Euler, Group, InstancedMesh, Matrix4, Mesh, Object3D, PerspectiveCamera, Vector3 } from 'three'
import type { Spring } from 'math/time'
import type { Vec3 } from 'math'
import type { Transform3 } from '../../types/transform3'
import { spring3 } from 'math/time'
import { validate3DTransform, validateNumeric } from './validation'
import { angleDelta, EPSILON_10e4 } from './numberUtils'

const _scaleSprings = new WeakMap<Mesh | Group, Spring<Vec3>>()
const _scaleTarget: Vec3 = [0, 0, 0]
const _setInstanceRotation_scratchContainer = new Object3D()

function _setScaleSprings(target: Mesh | Group): Spring<Vec3> {
  let state = _scaleSprings.get(target)

  if (state === undefined) {
    state = spring3.create([target.scale.x, target.scale.y, target.scale.z])
    _scaleSprings.set(target, state)
  }
  return state
}

export const eulerDistance = (
  current: Euler | Transform3,
  target: Euler | Transform3
): number => (
  Math.abs(angleDelta(current.x, target.x)) +
  Math.abs(angleDelta(current.y, target.y)) +
  Math.abs(angleDelta(current.z, target.z))
)

export const fitToPerspectiveCameraFrustum = (
  camera: PerspectiveCamera,
  sizeVector: Vector3, // bounding box dimensions of target. 
  scaleVector: Vector3, // scale of target.
  targetObject: Mesh | Group,
  targetScale: number, // multiplier for adjusting scale.
  isCallerReactEffect: boolean = false, // set to true if this function is invoked by a React effect. 
  frameDelta: number = 0.08,
  zOffset?: number,  // optional override for planar depth along camera forward axis
  smoothTime: number = 0.3, // this value is ignored when isCallerReactEffect === true
): void => {

  const cameraDistanceZ: number = validateNumeric(zOffset) ? zOffset : 1
  const maxBoundingBoxDimension: number = Math.max(sizeVector.x, (sizeVector.y > 0 ? sizeVector.y : 1))
  const verticalFOVinRadians: number = (camera.fov * Math.PI) / 180
  const visibleHeight: number = 2 * Math.tan(verticalFOVinRadians / 2) * cameraDistanceZ
  const visibleWidth: number = visibleHeight * camera.aspect
  const targetSize: number = Math.min(visibleHeight, visibleWidth)
  const scaleFactor: number = targetScale * targetSize / (maxBoundingBoxDimension > 0 ? maxBoundingBoxDimension : 1)

  scaleVector.set(scaleFactor, scaleFactor, scaleFactor)

  if (isCallerReactEffect) {
    targetObject.scale.set(scaleFactor, scaleFactor, scaleFactor)
    return
  }

  if (targetObject.scale.distanceTo(scaleVector) > EPSILON_10e4) {
    const state = _setScaleSprings(targetObject)
    _scaleTarget[0] = scaleFactor
    _scaleTarget[1] = scaleFactor
    _scaleTarget[2] = scaleFactor
    spring3.damp(state, _scaleTarget, smoothTime, frameDelta)
    targetObject.scale.set(state.value[0], state.value[1], state.value[2])
  }
}

// Note: a target of type Euler  will only have its .x, .y, .z values set.
export function set3DTransform(
  value: unknown,
  target: Vector3 | Euler | Transform3 | [number, number, number]
): void {
  if (!validate3DTransform(value)) return

  let x: number, y: number, z: number
  if (Array.isArray(value)) {
    x = value[0]
    y = value[1]
    z = value[2]
  }
  else {
    x = value.x
    y = value.y
    z = value.z
  }

  if (target instanceof Vector3 || target instanceof Euler) {
    if (x !== target.x || y !== target.y || z !== target.z) target.set(x, y, z)
    return
  }

  if (Array.isArray(target)) {
    target[0] = x
    target[1] = y
    target[2] = z
    return
  }

  target.x = x
  target.y = y
  target.z = z
}

export function setInstanceRotation(
  instancedMesh: InstancedMesh,
  instanceID: number,
  instanceMatrix: Matrix4,
  axis: Vector3,
  angleAmount: number
): void {
  if (!instancedMesh || !(instancedMesh instanceof InstancedMesh)) return
  if (!axis || !(axis instanceof Vector3)) return
  if (typeof angleAmount !== 'number' || Number.isNaN(angleAmount)) return
  if (typeof instanceID !== 'number' || Number.isNaN(instanceID)) return

  instancedMesh.getMatrixAt(instanceID, instanceMatrix)
  instanceMatrix.decompose(
    _setInstanceRotation_scratchContainer.position,
    _setInstanceRotation_scratchContainer.quaternion,
    _setInstanceRotation_scratchContainer.scale
  )
  _setInstanceRotation_scratchContainer.rotateOnAxis(axis, angleAmount)
  _setInstanceRotation_scratchContainer.updateMatrix()
  instancedMesh.setMatrixAt(instanceID, _setInstanceRotation_scratchContainer.matrix)
  instancedMesh.instanceMatrix.needsUpdate = true
}

