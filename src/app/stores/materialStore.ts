import { create } from 'zustand'
import type { ExtractState } from 'zustand'
import { FrontSide, MeshPhysicalMaterial, MeshStandardMaterial, Texture, Vector2 } from 'three'
import type { TextureKey } from '../../types/textureKeys'
import type { MaterialProperties, MaterialRecord } from '../../types/material'
import { EPSILON_1e7 } from '@utils/numberUtils'
import { validateTextureMapType, validateString } from '@utils/validation'
import { getColorSpace, createPlaceholderTexture } from '@utils/textureUtils'

// The union of all keys of material records in the store.
type MaterialKey = 'gloss_black' | 'matte_black' | 'stained_matte_black' | 'terrain'

type SelectedMaterial = MeshPhysicalMaterial | MeshStandardMaterial
type SelectedMaterials = Record<string, MeshPhysicalMaterial | MeshStandardMaterial>

interface StagedUpdate {
  material: SelectedMaterial
  key: TextureKey
  texture: Texture
}

type MaterialStoreValues = {
  materials: Record<string, MaterialRecord>
  texturesInitialized: string
}

type MaterialStoreActions = {
  getSelectedMaterials: (materialIDs: string[]) => SelectedMaterials
  setMaterialTextures: (textures: Record<string, Texture>) => void
  getMaterial: (materialID: string) => SelectedMaterial | null
  queryStore: (materialID: unknown, predicate?: (material: SelectedMaterial) => boolean) => boolean
}

type MaterialState = MaterialStoreValues & MaterialStoreActions

const _buildCacheKey = (obj: string[] | Record<string, any>): string => {
  return (Array.isArray(obj)) ? obj.join('|') : Object.keys(obj).sort().join('|')
}

const _generateMaterial = (materialProps: MaterialProperties): MeshPhysicalMaterial => {
  return new MeshPhysicalMaterial({ ...materialProps })
}
const _placeholderTextures = {
  bumpMap: createPlaceholderTexture('bumpMap'),
  map: createPlaceholderTexture('map'),
  normalMap: createPlaceholderTexture('normalMap'),
  roughnessMap: createPlaceholderTexture('roughnessMap'),
  clearcoatMap: createPlaceholderTexture('clearcoatMap'),
  clearcoatRoughnessMap: createPlaceholderTexture('clearcoatRoughnessMap'),
}

const _selectedMaterialsCache: Map<string, SelectedMaterials> = new Map()

const _storeMaterialProperties: Record<MaterialKey, MaterialProperties> = {
  [`gloss_black`]: {
    bumpScale: 1,
    clearcoat: EPSILON_1e7,
    clearcoatMap: _placeholderTextures.clearcoatMap,
    clearcoatRoughness: 1,
    clearcoatRoughnessMap: _placeholderTextures.clearcoatRoughnessMap,
    color: 0x000000,
    diffuseRoughness: 1,
    flatShading: false,
    ior: 1.5,
    name: 'gloss_black',
    roughness: 0.55,
    side: FrontSide,
    bumpMap: _placeholderTextures.bumpMap,
    map: _placeholderTextures.map,
    normalMap: _placeholderTextures.normalMap,
    roughnessMap: _placeholderTextures.roughnessMap,
    userData: {
      requiresTextures: false,
      texturesInitialized: true
    }
  },
  [`matte_black`]: {
    bumpScale: 1,
    clearcoat: EPSILON_1e7,
    clearcoatMap: _placeholderTextures.clearcoatMap,
    clearcoatRoughness: 1,
    clearcoatRoughnessMap: _placeholderTextures.clearcoatRoughnessMap,
    color: 0x101010,
    diffuseRoughness: 1,
    flatShading: false,
    ior: 1.5,
    name: 'matte_black',
    roughness: 0.75,
    side: FrontSide,
    bumpMap: _placeholderTextures.bumpMap,
    map: _placeholderTextures.map,
    normalMap: _placeholderTextures.normalMap,
    roughnessMap: _placeholderTextures.roughnessMap,
    userData: {
      requiresTextures: false,
      texturesInitialized: true
    }
  },
  [`stained_matte_black`]: {
    bumpScale: -1,
    clearcoat: 0.5,
    clearcoatMap: _placeholderTextures.clearcoatMap,
    clearcoatRoughness: 0.9,
    clearcoatRoughnessMap: _placeholderTextures.clearcoatRoughnessMap,
    color: 0x202020,
    diffuseRoughness: 1,
    flatShading: false,
    ior: 1.65,
    name: 'stained_matte_black',
    roughness: 1,
    side: FrontSide,
    bumpMap: _placeholderTextures.bumpMap,
    map: _placeholderTextures.map,
    normalMap: _placeholderTextures.normalMap,
    roughnessMap: _placeholderTextures.roughnessMap,
    userData: {
      requiresTextures: true,
      texturesInitialized: false,
      map: '/images/materials/stained_matte_black/stained_black_diffuse.ktx2',
      bumpMap: '/images/materials/stained_matte_black/stained_black_roughness.ktx2',
      clearcoatMap: '/images/materials/stained_matte_black/stained_black_roughness.ktx2',
      clearcoatRoughnessMap: '/images/materials/stained_matte_black/stained_black_roughness.ktx2',
    },
  },
  [`terrain`]: {
    clearcoat: EPSILON_1e7,
    clearcoatMap: _placeholderTextures.clearcoatMap,
    clearcoatRoughness: 1,
    clearcoatRoughnessMap: _placeholderTextures.clearcoatRoughnessMap,
    color: 0x101010,
    diffuseRoughness: 1,
    flatShading: false,
    ior: 1.35,
    // metalness: 0.6,
    name: 'terrain',
    normalScale: new Vector2(1, -1),
    roughness: 1,
    side: FrontSide,
    bumpMap: _placeholderTextures.bumpMap,
    map: _placeholderTextures.map,
    normalMap: _placeholderTextures.normalMap,
    roughnessMap: _placeholderTextures.roughnessMap,
    userData: {
      requiresTextures: true,
      texturesInitialized: false,
      normalMap: '/images/materials/terrain/terrain_normal_2_2k.ktx2',
    },
  }
}

const storeMaterials: Record<MaterialKey, MaterialRecord> = {
  [`gloss_black`]: {
    displayName: 'Gloss Black',
    tailwindColor: `bg-radial-[at_40%_35%] from-zinc-500 via-zinc-950 via-37% to-zinc-500 to-100%`,
    material: _generateMaterial(_storeMaterialProperties.gloss_black),
  },
  [`matte_black`]: {
    displayName: 'Matte Black',
    tailwindColor: `bg-radial-[at_35%_35%] from-zinc-500 to-zinc-900 to-65%`,
    material: _generateMaterial(_storeMaterialProperties.matte_black),
  },
  [`stained_matte_black`]: {
    displayName: 'Stained Matte Black',
    tailwindColor: `bg-radial-[at_35%_35%] from-zinc-500 to-zinc-900 to-65%`,
    material: _generateMaterial(_storeMaterialProperties.stained_matte_black),
    textures: {
      // [`map`]: 'https://5aihfmsahakbuihc.public.blob.vercel-storage.com/images/materials/stained_matte_black/stained_black_diffuse.ktx2',
      [`map`]: 'https://5aihfmsahakbuihc.public.blob.vercel-storage.com/images/materials/stained_matte_black/stained_black_roughness.ktx2',
      [`bumpMap`]: 'https://5aihfmsahakbuihc.public.blob.vercel-storage.com/images/materials/stained_matte_black/stained_black_roughness.ktx2',
      // [`roughnessMap`]: 'https://5aihfmsahakbuihc.public.blob.vercel-storage.com/images/materials/stained_matte_black/stained_black_roughness.ktx2',
      [`clearcoatMap`]: 'https://5aihfmsahakbuihc.public.blob.vercel-storage.com/images/materials/stained_matte_black/stained_black_roughness.ktx2',
      [`clearcoatRoughnessMap`]: 'https://5aihfmsahakbuihc.public.blob.vercel-storage.com/images/materials/stained_matte_black/stained_black_roughness.ktx2',
    },
  },
  [`terrain`]: {
    displayName: 'terrain',
    tailwindColor: '', // Terrain material never needs to be displayed in a UI element. 
    material: _generateMaterial(_storeMaterialProperties.terrain),
    textures: {
      [`normalMap`]: 'https://5aihfmsahakbuihc.public.blob.vercel-storage.com/images/materials/terrain/terrain_normal_2_2k.ktx2',
    }
  },
}

const initialState: MaterialStoreValues = {
  materials: storeMaterials,
  texturesInitialized: ''
}
const useMaterial = create<MaterialState>()((set, get) => ({
  ...initialState,

  getMaterial: (
    materialID: string
  ): SelectedMaterial | null => {
    if (!validateString(materialID)) {
      console.warn(`Warning: getMaterial(materialID) must receive a non-empty string. Received: ${materialID}`)
      return null
    }
    const material = get().materials[materialID]?.material ?? null
    if (!material) {
      console.warn(`Warning: getMaterial(materialID) could not find a material for ID: ${materialID}`)
      return null
    }
    return material
  },

  queryStore: (
    materialID: unknown,
    predicate?: (material: SelectedMaterial) => boolean
  ): boolean => {
    if (!validateString(materialID)) {
      console.warn(`Warning: queryStore(materialID,predicate) must receive a non-empty string. Received: ${materialID}`)
      return false
    }
    const materials = get().materials
    if (!Object.hasOwn(materials, materialID)) {
      console.warn(`Warning: queryStore(materialID, predicate) could not find a material for ID: ${materialID}`)
      return false
    }
    if (typeof predicate !== 'function') return true
    return predicate(materials[materialID].material)
  },

  getSelectedMaterials: (materialIDs: string[]): SelectedMaterials => {
    const texturesInitialized = get().texturesInitialized
    const selectedMaterials: SelectedMaterials = {}
    let revoke: boolean = false

    if (!texturesInitialized.length) {
      console.warn(`Warning: getSelectedMaterials(materialIDs) called before all textures have loaded.`)
      revoke = true
    }

    if (!materialIDs.length) {
      console.warn('Warning: getSelectedMaterials(materialIDs) must receive a non-empty string[].')
      revoke = true
    }

    if (revoke) return selectedMaterials

    const cacheKey = _buildCacheKey(materialIDs)
    const cached = _selectedMaterialsCache.get(cacheKey)
    if (cached) return cached

    const materials = get().materials

    for (let i = 0; i < materialIDs.length; i++) {
      if (materials[materialIDs[i]]?.material) selectedMaterials[materialIDs[i]] = materials[materialIDs[i]]?.material
      else console.warn('Warning: getSelectedMaterials(materialIDs) could not find a material for ID: ', materialIDs[i])
    }

    _selectedMaterialsCache.set(cacheKey, selectedMaterials)
    return selectedMaterials
  },

  setMaterialTextures: (textures: Record<string, Texture>): void => {
    const stagedUpdates: StagedUpdate[] = []
    const materialRecords = get().materials
    const texturesInitialized = get().texturesInitialized
    const initialized = _buildCacheKey(textures)

    if (texturesInitialized === initialized) return

    // iterate over material records, skip those without a .textures property
    for (const record of Object.values(materialRecords)) {
      if (!record?.textures) continue

      // iterate over MaterialRecord.textures
      for (const [textureKey, textureUrl] of Object.entries(record.textures)) {
        const loadedTexture = textures[textureUrl] ?? null

        if (!validateTextureMapType(textureKey)) {
          console.warn(`Warning: setMaterialTextures(textures): Property: ${textureKey} is invalid.`)
          continue
        }
        if (!loadedTexture || !loadedTexture.isTexture) {
          console.warn(`Warning: setMaterialTextures(textures): unexpected value for textures[${textureKey}]`, loadedTexture)
          continue
        }
        // this is just a test for now.
        if (record.material.userData.texturesInitialized === true) {
          console.warn(`Warning: setMaterialTextures(textures): textures already initialized for ${record.material.name}`)
          continue
        }

        const stagedUpdate: StagedUpdate = {
          key: textureKey as TextureKey,
          material: record.material,
          texture: loadedTexture
        }
        stagedUpdates.push(stagedUpdate)
      }
    }

    if (!stagedUpdates.length) {
      console.warn('Warning: setMaterialTextures(textures): No textures to set.')
      return
    }

    for (const { material, key, texture } of stagedUpdates) {
      const clone = texture.clone()
      clone.flipY = false
      clone.colorSpace = getColorSpace(key)
      material.setValues({ [key]: clone })
      material.userData.texturesInitialized = true
      material.needsUpdate = true
    }

    set(() => ({
      texturesInitialized: initialized,
      materials: { ...materialRecords },
    }))
  },
}))

export type MaterialStoreState = ExtractState<typeof useMaterial>

export default useMaterial