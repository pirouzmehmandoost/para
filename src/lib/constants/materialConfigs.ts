import { FrontSide, Vector2 } from 'three'
import { EPSILON_1e7 } from '@utils/numberUtils'
import type { MaterialProperties } from '../../types/material'
import { createPlaceholderTexture } from '@utils/textureUtils'

const _defaultTextures = {
  bumpMap: createPlaceholderTexture('bumpMap'),
  map: createPlaceholderTexture('map'),
  normalMap: createPlaceholderTexture('normalMap'),
  roughnessMap: createPlaceholderTexture('roughnessMap')
}

export const physicalMaterialConfig: MaterialProperties = {
  bumpMap: _defaultTextures.bumpMap,
  color: '#2f2f2f',
  clearcoat: EPSILON_1e7,
  clearcoatRoughness: 1,
  diffuseRoughness: EPSILON_1e7,
  flatShading: false,
  ior: 1.5,
  map: _defaultTextures.map,
  name: 'default_physical_material',
  roughnessMap: _defaultTextures.roughnessMap,
  side: FrontSide,
  userData: { texturesInitialized: false }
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
  userData: { texturesInitialized: false }
}

const materialConfigs = { physicalMaterialConfig, standardMaterialConfig }

export default materialConfigs