import { DataTexture, MeshStandardMaterial, MeshPhysicalMaterial, Side, Texture, Vector2 } from 'three'
import type { TextureKey } from './textureKey'

export type TextureRecords = Partial<Record<TextureKey, string>>;

export interface MaterialRecord {
  displayName: string
  tailwindColor: string
  material: MeshStandardMaterial | MeshPhysicalMaterial
  textures?: TextureRecords
}
export interface MaterialProperties {
  color: string
  flatShading: boolean
  name: string
  side: Side
  bumpMap?: DataTexture | Texture
  bumpScale?: number
  clearcoat?: number
  clearcoatRoughness?: number
  diffuseRoughness?: number
  ior?: number
  map?: DataTexture | Texture
  metalness?: number
  normalMap?: DataTexture | Texture
  normalScale?: Vector2
  roughness?: number
  roughnessMap?: DataTexture | Texture
}