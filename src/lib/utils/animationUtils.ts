import { Euler, InstancedMesh, Matrix4, Object3D, Vector3 } from 'three'
import type { Transform3 } from '../../types/transform3'
import { validate3DTransform, validateNumeric } from './validation'
import { angleDelta } from './numberUtils'

const _setInstanceRotation_scratchContainer = new Object3D()

export const eulerDistance = (
  current: Euler | Transform3,
  target: Euler | Transform3
): number => (
  Math.abs(angleDelta(current.x, target.x)) +
  Math.abs(angleDelta(current.y, target.y)) +
  Math.abs(angleDelta(current.z, target.z))
)

// Note: a target of type Euler  will only have its .x, .y, .z values set.
export const set3DTransform = (
  value: unknown,
  target: Vector3 | Euler | Transform3 | [number, number, number]
): void => {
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

export const setInstanceRotation = (
  instancedMesh: InstancedMesh,
  instanceID: number,
  instanceMatrix: Matrix4,
  axis: Vector3,
  angleAmount: number
): void => {
  if (!instancedMesh || !(instancedMesh instanceof InstancedMesh)) return
  if (!axis || !(axis instanceof Vector3)) return
  if (!validateNumeric(angleAmount)) return
  if (!validateNumeric(instanceID)) return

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