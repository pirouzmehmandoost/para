import { MeshPhysicalMaterial, MeshStandardMaterial } from 'three'
import { validateTextureMapType, validateStandardTextureMapType } from './validation'
import type { TextureKey, StandardMaterialKey } from '../../types/textureKeys'
import { EPSILON_10e4, EPSILON_1e7, wrapNumber } from './numberUtils'
import { easing } from 'maath'

// Copies a texture map from one Material into another and sets to.needsUpdate = true
// to[slot] and from[slot] must be non-null and point to different instances of Texture or DataTexture.
const _copyMaterialTexture = (
  from: MeshPhysicalMaterial | MeshStandardMaterial,
  to: MeshPhysicalMaterial | MeshStandardMaterial, // the material to update
  slot: string
): void => {
  if (!validateTextureMapType(slot) || !to || !from) return
  if (to instanceof MeshPhysicalMaterial && from instanceof MeshPhysicalMaterial) {
    const key1 = slot satisfies TextureKey
    if (key1 in to && key1 in from && to[key1]?.uuid?.length && to[key1].uuid !== from[key1]?.uuid) {
      to[key1] = from?.[key1]
      to.needsUpdate = true
      return
    }
  }
  if (validateStandardTextureMapType(slot)) {
    const key2 = slot satisfies StandardMaterialKey
    if (key2 in to && key2 in from && to[key2]?.uuid?.length && to[key2].uuid !== from[key2]?.uuid) {
      to[key2] = from?.[key2]
      to.needsUpdate = true
      return
    }
  }
}

// Note that these map slots are never null for any material owned by materialStore. See `src/app/stores/materialStore.ts`
const _copyMaterialTextures = (
  from: MeshPhysicalMaterial | MeshStandardMaterial,
  to: MeshPhysicalMaterial | MeshStandardMaterial, // the material to update
  transmissive: boolean = false
): void => {
  if (!to || !from) return
  _copyMaterialTexture(from, to, 'bumpMap')
  _copyMaterialTexture(from, to, 'clearcoatMap')
  _copyMaterialTexture(from, to, 'clearcoatRoughnessMap')
  _copyMaterialTexture(from, to, 'map')
  _copyMaterialTexture(from, to, 'roughnessMap')
  _copyMaterialTexture(from, to, 'normalMap')
  if (
    transmissive && to instanceof MeshPhysicalMaterial && from instanceof MeshPhysicalMaterial
  ) _copyMaterialTexture(from, to, 'transmissionMap')
}

// copyShaderDefiningProperties sets properties that should trigger shader program recompilation when they are changed.
// It does not set properties with values that are continuous and can be eased over time.
// transparent must be true in order to set to.transparent = true.
// Note that this function does not flip to.transparent to false.
export const copyShaderDefiningProperties = (
  from: MeshPhysicalMaterial | MeshStandardMaterial,
  to: MeshPhysicalMaterial | MeshStandardMaterial, // the material to update
  transparent: boolean = false,
): void => {
  if (!from || !to) return
  if (from.side !== to.side) {
    to.side = from.side
    to.needsUpdate = true
  }
  if (transparent === true && to.transparent === false && from.transparent !== to.transparent) {
    to.transparent = true
    to.needsUpdate = true
  }
  _copyMaterialTextures(from, to, transparent)
}

// easeMaterialProperties damps continuous material property values.
export const easeMaterialProperties = (
  from: MeshPhysicalMaterial | MeshStandardMaterial, // the material to update
  to: MeshPhysicalMaterial | MeshStandardMaterial,  // the material with goal property values
  speed: number,
  frameDelta: number,
): void => {
  if (!to || !from) return
  if (Math.abs(from.bumpScale - to.bumpScale) > EPSILON_10e4) easing.damp(from, 'bumpScale', to.bumpScale, speed, frameDelta)
  if (!from.color.equals(to.color)) easing.dampC(from.color, to.color, speed, frameDelta)
  if (Math.abs(from.metalness - to.metalness) > EPSILON_10e4) easing.damp(from, 'metalness', to.metalness, speed, frameDelta)
  if (Math.abs(from.roughness - to.roughness) > EPSILON_10e4) easing.damp(from, 'roughness', to.roughness, speed, frameDelta)
  if (Math.abs(from.opacity - to.opacity) > EPSILON_10e4) easing.damp(from, 'opacity', to.opacity, speed, frameDelta)

  if (!(to instanceof MeshPhysicalMaterial && from instanceof MeshPhysicalMaterial)) return

  if (Math.abs(from.clearcoat - to.clearcoat) > EPSILON_10e4) easing.damp(from, 'clearcoat', to.clearcoat, speed, frameDelta)
  if (Math.abs(from.clearcoatRoughness - to.clearcoatRoughness) > EPSILON_10e4) easing.damp(from, 'clearcoatRoughness', to.clearcoatRoughness, speed, frameDelta)
  if (Math.abs(from.diffuseRoughness - to.diffuseRoughness) > EPSILON_10e4) easing.damp(from, 'diffuseRoughness', to.diffuseRoughness, speed, frameDelta)
  if (Math.abs(from.ior - to.ior) > EPSILON_10e4) easing.damp(from, 'ior', to.ior, speed, frameDelta)
  if (Math.abs(from.thickness - to.thickness) > EPSILON_10e4) easing.damp(from, 'thickness', to.thickness, speed, frameDelta)
  if (
    from.transparent === true && from.transmission > EPSILON_1e7 &&
    (Math.abs(from.transmission - to.transmission) > EPSILON_10e4)
  ) {
    // clamp goal transition value between 1e7 and 1 in case to.transmission is 0.
    const goalValue = wrapNumber(to.transmission, EPSILON_1e7, 1)
    easing.damp(from, 'transmission', goalValue, speed, frameDelta)
  }
}