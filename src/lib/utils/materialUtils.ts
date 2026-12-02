import { MeshPhysicalMaterial } from 'three'
import { easing } from 'maath'
import { EPSILON_10e4 } from '../constants/epsilon'

function _copyTextureMaps(
  from: MeshPhysicalMaterial,
  to: MeshPhysicalMaterial, // the material to update
  transmissive: boolean = false
): void {
  if (to?.bumpMap?.uuid && to.bumpMap.uuid !== from.bumpMap?.uuid) {
    to.bumpMap = from?.bumpMap
    to.needsUpdate = true
  }
  if (to?.clearcoatMap?.uuid && to.clearcoatMap.uuid !== from.clearcoatMap?.uuid) {
    to.clearcoatMap = from?.clearcoatMap
    to.needsUpdate = true
  }
  if (to?.clearcoatRoughnessMap?.uuid && to.clearcoatRoughnessMap.uuid !== from.clearcoatRoughnessMap?.uuid) {
    to.clearcoatRoughnessMap = from?.clearcoatRoughnessMap
    to.needsUpdate = true
  }
  if (to?.map?.uuid && to.map.uuid !== from.map?.uuid) {
    to.map = from?.map
    to.needsUpdate = true
  }
  if (to?.roughnessMap?.uuid && to.roughnessMap.uuid !== from.roughnessMap?.uuid) {
    to.roughnessMap = from.roughnessMap
    to.needsUpdate = true
  }
  if (
    transmissive &&
    to?.transmissionMap?.uuid && to.transmissionMap.uuid !== from.transmissionMap?.uuid
  ) {
    to.transmissionMap = from?.transmissionMap
    to.needsUpdate = true
  }
}
// copyShaderDefiningProperties sets a MeshPhysicalMaterial's discrete property values that should trigger shader program recompilation.
// Discrete property values are those of which are booleans, objects (like Texture), or enumeration-like (such as material.side, which can be 1,2,3)
// The function handles triggering and avoids setting needsUpdate = true when both materials properties have the same value.
// For texture map slots, BOTH materials's slots must be non-null and point to different instances of Texture or DataTexture.
// It is assumed that there is no reason to set needsUpdate OR overwrite to.map.uuid when from.map.uuid === to.map.uuid.
// FOR TRANSLUCENT/TRANSMISSIVE MATERIALS (ANY MATERIAL IS INTENTIONALLY NON-OPAQUE)
// Set transmissive = true to mutate to.transmissionMap and to.transparent.
// This function DOES NOT mutate to.transmission. Call easeMaterialProperties instead.
// This function DOES NOT mutate to.transparent when to.transparent === true.
// This function not an on/off switch  for transparency, for now. 
export function copyShaderDefiningProperties(
  from: MeshPhysicalMaterial,
  to: MeshPhysicalMaterial, // the material to update
  transmissive: boolean = false,
): void {
  if (!from || !to) return
  if (!from.isMeshPhysicalMaterial || !to.isMeshPhysicalMaterial) return
  //Side
  if (from.side !== to.side) {
    to.side = from.side
    to.needsUpdate = true
  }
  // Transparency
  if (transmissive && to.transparent === false && from.transparent !== to.transparent) {
    to.transparent = from.transparent
    to.needsUpdate = true
  }
  //Textures
  _copyTextureMaps(from, to, transmissive)
}

// easeMaterialProperties eases continuous material property values.
export function easeMaterialProperties(
  from: MeshPhysicalMaterial,
  to: MeshPhysicalMaterial,
  speed: number,
  frameDelta: number,
  transmissive: boolean = false
) {
  if (!to || !from) return
  if (Math.abs(from.bumpScale - to.bumpScale) > EPSILON_10e4) easing.damp(from, "bumpScale", to.bumpScale, speed, frameDelta)
  if (Math.abs(from.clearcoat - to.clearcoat) > EPSILON_10e4) easing.damp(from, "clearcoat", to.clearcoat, speed, frameDelta)
  if (Math.abs(from.clearcoatRoughness - to.clearcoatRoughness) > EPSILON_10e4) easing.damp(from, "clearcoatRoughness", to.clearcoatRoughness, speed, frameDelta)
  if (!from.color.equals(to.color)) easing.dampC(from.color, to.color, speed, frameDelta)
  if (Math.abs(from.diffuseRoughness - to.diffuseRoughness) > EPSILON_10e4) easing.damp(from, "diffuseRoughness", to.diffuseRoughness, speed, frameDelta)
  if (Math.abs(from.ior - to.ior) > EPSILON_10e4) easing.damp(from, "ior", to.ior, speed, frameDelta)
  if (Math.abs(from.opacity - to.opacity) > EPSILON_10e4) easing.damp(from, "opacity", to.opacity, speed, frameDelta)
  if (Math.abs(from.roughness - to.roughness) > EPSILON_10e4) easing.damp(from, "roughness", to.roughness, speed, frameDelta)
  if (Math.abs(from.thickness - to.thickness) > EPSILON_10e4) easing.damp(from, "thickness", to.thickness, speed, frameDelta)

  if (
    transmissive === true && from.transparent === true &&
    Math.abs(from.transmission - to.transmission) > EPSILON_10e4
  ) {
      easing.damp(from, "transmission", to.transmission, speed, frameDelta)
    }
}