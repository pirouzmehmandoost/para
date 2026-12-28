import { DataTexture, LinearSRGBColorSpace, NoColorSpace, SRGBColorSpace } from 'three'

// Returns the color space for a valid texture map type.
// Compares a string value against all known texture map types for all Materials.
// Defaults to NoColorSpace.
export function getColorSpace(property: string): string {
  switch (property) {
    case 'map':
    case 'emissiveMap':
    case 'sheenColorMap':
    case 'specularColorMap':
      return SRGBColorSpace
    case 'envMap':
    case 'lightMap':
      return LinearSRGBColorSpace
    case 'alphaMap':
    case 'anisotropyMap':
    case 'aoMap':
    case 'bumpMap':
    case 'clearcoatMap':
    case 'clearcoatNormalMap':
    case 'clearcoatRoughnessMap':
    case 'diffuseRoughnessMap':
    case 'displacementMap':
    case 'iridescenceMap':
    case 'iridescenceThicknessMap':
    case 'metalnessMap':
    case 'normalMap':
    case 'roughnessMap':
    case 'sheenRoughnessMap':
    case 'specularIntensityMap':
    case 'thicknessMap':
    case 'transmissionMap':
    default:
      return NoColorSpace
  }
}

// Texels that leave each texture map's shader formula unchanged.
// bumpMap and displacementMap only read R; their alpha is unused.
export const NEUTRAL_TEXELS = {
  bumpMap: [0, 0, 0, 255],
  clearcoatMap: [0, 0, 0, 255],
  clearcoatNormalMap: [128, 128, 255, 255],
  clearcoatRoughnessMap: [255, 255, 255, 255],
  roughnessMap: [255, 255, 255, 255],
  diffuseRoughnessMap: [255, 255, 255, 255],
  displacementMap: [0, 0, 0, 255],
  map: [255, 255, 255, 255],
  normalMap: [128, 128, 255, 255],
} as const

export type PlaceholderMapType = keyof typeof NEUTRAL_TEXELS

// Returns a 1x1 RGBA texture holding the neutral texel for mapType.
export function createPlaceholderTexture(mapType: PlaceholderMapType): DataTexture {
  const texture = new DataTexture(new Uint8Array(NEUTRAL_TEXELS[mapType]), 1, 1)
  texture.colorSpace = getColorSpace(mapType)
  texture.name = `ass_${mapType}Placeholder`
  texture.needsUpdate = true
  return texture
}