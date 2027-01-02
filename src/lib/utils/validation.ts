import { Euler, Vector3 } from 'three'
import type { TextureKey, StandardMaterialKey } from '../../types/textureKeys'
import type { Transform3 } from '../../types/transform3'

// Returns true if a string is a valid texture map type.
// Compared against all known texture map types for all Materials.
export function validateTextureMapType(value: string): value is TextureKey {
  switch (value) {
    case 'alphaMap':
    case 'anisotropyMap':
    case 'aoMap':
    case 'bumpMap':
    case 'clearcoatMap':
    case 'clearcoatNormalMap':
    case 'clearcoatRoughnessMap':
    case 'diffuseRoughnessMap':
    case 'displacementMap':
    case 'emissiveMap':
    case 'envMap':
    case 'iridescenceMap':
    case 'iridescenceThicknessMap':
    case 'lightMap':
    case 'map':
    case 'metalnessMap':
    case 'normalMap':
    case 'roughnessMap':
    case 'sheenColorMap':
    case 'sheenRoughnessMap':
    case 'specularColorMap':
    case 'specularIntensityMap':
    case 'thicknessMap':
    case 'transmissionMap':
      return true
  }
  return false
}

export function validateStandardTextureMapType(value: string): value is StandardMaterialKey {
  switch (value) {
    case 'map':
    case 'lightMap':
    case 'aoMap':
    case 'emissiveMap':
    case 'bumpMap':
    case 'normalMap':
    case 'displacementMap':
    case 'roughnessMap':
    case 'metalnessMap':
    case 'alphaMap':
    case 'envMap':
      return true
  }
  return false
}

export const validateString = (value: unknown): value is string =>
  !!value && typeof value === 'string' && value.length > 0

// returns true if a value number and not NaN or ±Infinity
export function validateNumeric(value: unknown): value is number {
  return typeof value === 'number' && value - value === 0
}

export function validate3NumberTuple(
  value: unknown
): value is [number, number, number] {
  if (!Array.isArray(value) || value.length !== 3) return false

  const a = value[0]
  const b = value[1]
  const c = value[2]

  return (
    typeof a === 'number' &&
    typeof b === 'number' &&
    typeof c === 'number' &&
    a - a === 0 &&
    b - b === 0 &&
    c - c === 0
  )
}

export function validateVector3Like(value: unknown): value is Transform3 {
  if (!value || typeof value !== 'object') return false

  const { x, y, z } = value as { x?: unknown; y?: unknown; z?: unknown }
  return (
    typeof x === 'number' &&
    typeof y === 'number' &&
    typeof z === 'number' &&
    x - x === 0 &&
    y - y === 0 &&
    z - z === 0
  )
}

export function validate3DTransform(
  value: unknown
): value is Transform3 | Vector3 | Euler | [number, number, number] {
  if (!value || typeof value !== 'object') return false
  return validateVector3Like(value) || validate3NumberTuple(value)
}