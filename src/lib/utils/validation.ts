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
  return (typeof value === 'number') && (!Number.isNaN(value)) && (value !== Infinity && value !== -Infinity)
}

// returns true when an array of length 3 holds valid numeric values (not NaN or ±Infinity)
export function validate3Tuple(value: unknown): value is number[] {
  if (typeof value !== 'object' || !Array.isArray(value) || value.length !== 3) return false
  return validateNumeric(value[0]) && validateNumeric(value[1]) && validateNumeric(value[2])
}

// Returns true if an object has x, y, and z properties directly on itself, the values are of type number, and all 3 pass validation.
// Returns false if an object only inherits them (i.e. this function isnt meant to validate instances of Euler).
export function validateTransform3(value: unknown): value is Transform3 {
  if (!!!value || typeof value !== 'object') return false
  if (Object.hasOwn(value, 'x') && Object.hasOwn(value, 'y') && Object.hasOwn(value, 'z')) {
    if (
      'x' in value && validateNumeric((value as Transform3).x) &&
      'y' in value && validateNumeric((value as Transform3).y) &&
      'z' in value && validateNumeric((value as Transform3).z)
    ) return true
  }
  return false
}

import { Euler, Vector3 } from 'three'

// Returns true if an object is a Vector3, Euler, Transform3, or 3-tuple with values that pass validation.
export function validate3DTransform(value: unknown): value is Transform3 | Vector3 | Euler | [number, number, number] {
  if (!!!value || typeof value !== 'object') return false
  if (validate3Tuple(value)) return true
  if (value instanceof Euler || value instanceof Vector3) return validateNumeric(value.x) && validateNumeric(value.y) && validateNumeric(value.z)
  if (validateTransform3(value)) return true
  return false
}