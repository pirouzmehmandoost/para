import { MeshPhysicalMaterial, Texture} from 'three'
import type { KeysOfType } from './keysOfType'

// Union of all keys of type Texture on MeshStandardMaterial and MeshPhysicalMaterial
// The union: 'map' | 'lightMap' | 'aoMap' | 'emissiveMap' | 'bumpMap' | 'normalMap' | 'displacementMap' | 'roughnessMap' | 'metalnessMap' | 'alphaMap' | 'envMap' | 'anisotropyMap' | 'clearcoatMap' | 'clearcoatRoughnessMap' | 'clearcoatNormalMap' | 'diffuseRoughnessMap' | 'iridescenceMap' | 'iridescenceThicknessMap' | 'sheenColorMap' | 'sheenRoughnessMap' | 'transmissionMap' | 'thicknessMap' | 'specularIntensityMap' | 'specularColorMap'
export type TextureKey = KeysOfType<MeshPhysicalMaterial, Texture>

