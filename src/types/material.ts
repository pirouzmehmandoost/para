import { DataTexture, MeshStandardMaterial, MeshPhysicalMaterial, Side, Texture, Vector2 } from 'three'
import type { TextureKey } from './textureKeys'

export type TextureRecords = Partial<Record<TextureKey, string>>;

export interface MaterialRecord {
  displayName: string
  tailwindColor: string
  material: MeshStandardMaterial | MeshPhysicalMaterial
  textures?: TextureRecords
}
export interface MaterialProperties {
  bumpMap?: DataTexture | Texture
  bumpScale?: number
  clearcoat?: number
  clearcoatMap?: DataTexture | Texture
  clearcoatNormalMap?: DataTexture | Texture
  clearcoatNormalScale?: Vector2
  clearcoatRoughness?: number
  clearcoatRoughnessMap?: DataTexture | Texture
  color: string | number
  diffuseRoughness?: number
  diffuseRoughnessMap?: DataTexture | Texture
  flatShading: boolean
  ior?: number
  map?: DataTexture | Texture
  metalness?: number
  name: string
  normalMap?: DataTexture | Texture
  normalScale?: Vector2
  roughness?: number
  roughnessMap?: DataTexture | Texture
  side: Side
  userData: {
    requiresTextures: boolean
    texturesInitialized: boolean
    bumpMap?: string
    clearcoatMap?: string
    clearcoatNormalMap?: string
    clearcoatRoughnessMap?: string
    diffuseRoughnessMap?: string
    map?: string
    normalMap?: string
    roughnessMap?: string
  }
}