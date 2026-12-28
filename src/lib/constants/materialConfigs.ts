import { FrontSide, Vector2 } from 'three'
import { EPSILON_1e7 } from '@utils/numberUtils'
import type { MaterialProperties } from '../../types/material'
import { createPlaceholderTexture } from '@utils/textureUtils'

const _defaultTextures = {
  bumpMap: createPlaceholderTexture('bumpMap'),
  clearcoatMap: createPlaceholderTexture('clearcoatMap'),
  clearcoatNormalMap: createPlaceholderTexture('normalMap'),
  clearcoatRoughnessMap: createPlaceholderTexture('clearcoatRoughnessMap'),
  map: createPlaceholderTexture('map'),
  normalMap: createPlaceholderTexture('normalMap'),
  roughnessMap: createPlaceholderTexture('roughnessMap'),
}

export const physicalMaterialConfig: MaterialProperties = {
  bumpMap: _defaultTextures.bumpMap,
  color: '#2f2f2f',
  clearcoat: EPSILON_1e7,
  clearcoatRoughness: 1,
  clearcoatMap: _defaultTextures.clearcoatMap,
  clearcoatRoughnessMap: _defaultTextures.clearcoatRoughnessMap,
  clearcoatNormalMap: _defaultTextures.clearcoatNormalMap,
  diffuseRoughness: EPSILON_1e7,
  flatShading: false,
  ior: 1.5,
  map: _defaultTextures.map,
  name: 'default_physical_material',
  normalMap: _defaultTextures.normalMap,
  roughnessMap: _defaultTextures.roughnessMap,
  side: FrontSide,
  userData: {
    requiresTextures: false, 
    texturesInitialized: true,
  },
}

export const standardMaterialConfig: MaterialProperties = {
  color: '#101010',
  flatShading: false,
  metalness: 0.8,
  name: 'default_standard_material',
  normalScale: new Vector2(1, -1),
  roughness: 1,
  side: FrontSide,
  normalMap: _defaultTextures.normalMap,
  userData: {
    requiresTextures: false,
    texturesInitialized: true,
  },
}

const materialConfigs = { physicalMaterialConfig, standardMaterialConfig }

export default materialConfigs