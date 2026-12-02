import { create } from 'zustand'
import type { ExtractState } from 'zustand'
import { DoubleSide, MeshPhysicalMaterial, MeshStandardMaterial, Texture, Vector2 } from 'three'
import { EPSILON_1e7 } from '@constants/epsilon'
import type { TextureKey } from '../../types/textureKey'
import type { MaterialProperties, MaterialRecord } from '../../types/material'
import { validateTextureMapType } from '@utils/validation'
import { getColorSpace, createPlaceholderTexture } from '@utils/textureUtils'

// The union of all keys of material records in the store.
type MaterialKey = 'gloss_black' | 'matte_black' | 'stained_matte_black' | 'terrain'

type SelectedMaterials = Record<string, MeshPhysicalMaterial | MeshStandardMaterial>

interface StagedUpdate {
  material: MeshPhysicalMaterial | MeshStandardMaterial
  key: TextureKey
  texture: Texture
}

const _placeholderTextures = {
  bumpMap: createPlaceholderTexture('bumpMap'),
  map: createPlaceholderTexture('map'),
  normalMap: createPlaceholderTexture('normalMap'),
  roughnessMap: createPlaceholderTexture('roughnessMap')
}

const _storeMaterialProperties: Record<MaterialKey, MaterialProperties> = {
  [`gloss_black`]: {
    bumpScale: 2,
    clearcoat: 0.8,
    clearcoatRoughness: 1,
    color: '#000000',
    flatShading: false,
    ior: 1.5,
    name: 'gloss_black',
    roughness: 0.5,
    side: DoubleSide,
    bumpMap: _placeholderTextures.bumpMap,
    map: _placeholderTextures.map,
    roughnessMap: _placeholderTextures.roughnessMap,
    diffuseRoughness: 1,
  },
  [`matte_black`]: {
    bumpScale: 2,
    clearcoat: EPSILON_1e7,
    clearcoatRoughness: 1,
    color: '#101010',
    flatShading: false,
    ior: 1.6,
    name: 'matte_black',
    roughness: 0.75,
    side: DoubleSide,
    bumpMap: _placeholderTextures.bumpMap,
    map: _placeholderTextures.map,
    roughnessMap: _placeholderTextures.roughnessMap,
    diffuseRoughness: 1,
  },
  [`stained_matte_black`]: {
    bumpScale: 0.25,
    clearcoat: EPSILON_1e7,
    clearcoatRoughness: 1,
    color: '#2c2c2c',
    diffuseRoughness: 1,
    flatShading: false,
    ior: 1.5,
    name: 'stained_matte_black',
    roughness: 0.7,
    side: DoubleSide,
    bumpMap: _placeholderTextures.bumpMap,
    map: _placeholderTextures.map,
    roughnessMap: _placeholderTextures.roughnessMap,
  },
  [`terrain`]: {
    clearcoat: EPSILON_1e7,
    clearcoatRoughness: 1,
    color: '#101010',
    diffuseRoughness: 0.3,
    flatShading: false,
    ior: 1.5,
    metalness: 0.8,
    name: 'terrain',
    normalScale: new Vector2(2, -2),
    roughness: 1,
    side: DoubleSide,
    bumpMap: _placeholderTextures.bumpMap,
    map: _placeholderTextures.map,
    normalMap: _placeholderTextures.normalMap,
    roughnessMap: _placeholderTextures.roughnessMap,
  }
}

const storeMaterials: Record<MaterialKey, MaterialRecord> = {
  [`gloss_black`]: {
    displayName: 'Gloss Black',
    tailwindColor: `bg-radial-[at_40%_35%] from-zinc-500 via-zinc-950 via-37% to-zinc-500 to-100%`,
    material: new MeshPhysicalMaterial({ ..._storeMaterialProperties.gloss_black }),
  },
  [`matte_black`]: {
    displayName: 'Matte Black',
    tailwindColor: `bg-radial-[at_35%_35%] from-zinc-500 to-zinc-900 to-65%`,
    material: new MeshPhysicalMaterial({ ..._storeMaterialProperties.matte_black }),
  },
  [`stained_matte_black`]: {
    displayName: 'Stained Matte Black',
    tailwindColor: `bg-radial-[at_35%_35%] from-zinc-500 to-zinc-900 to-65%`,
    material: new MeshPhysicalMaterial({ ..._storeMaterialProperties.stained_matte_black }),
    textures: {
      [`map`]: 'https://5aihfmsahakbuihc.public.blob.vercel-storage.com/images/materials/stained_matte_black/stained_black_diffuse.ktx2',
      [`bumpMap`]: 'https://5aihfmsahakbuihc.public.blob.vercel-storage.com/images/materials/stained_matte_black/stained_black_roughness.ktx2',
      [`roughnessMap`]: 'https://5aihfmsahakbuihc.public.blob.vercel-storage.com/images/materials/stained_matte_black/stained_black_roughness.ktx2',
    },
  },
  [`terrain`]: {
    displayName: 'terrain',
    tailwindColor: ``, // no need for a tailwind color, terrain material never gets exposed to users 
    material: new MeshPhysicalMaterial({ ..._storeMaterialProperties.terrain }),
    textures: {
      [`normalMap`]: 'https://5aihfmsahakbuihc.public.blob.vercel-storage.com/images/materials/terrain/terrain_normal_2_2k.ktx2',
    }
  },
}

const _buildCacheKey = (obj: string[] | Record<string, any>): string => {
  return (Array.isArray(obj)) ? obj.join('|') : Object.keys(obj).sort().join('|')
}

type MaterialStoreValues = {
  materials: Record<string, MaterialRecord>
  texturesInitialized: string
}

type MaterialStoreActions = {
  getSelectedMaterials: (materialIDs: string[]) => SelectedMaterials
  setMaterialTextures: (textures: Record<string, Texture>) => void
}

type MaterialState = MaterialStoreValues & MaterialStoreActions

const initialState: MaterialStoreValues = {
  materials: storeMaterials,
  texturesInitialized: ''
}
const _selectedMaterialsCache: Map<string, SelectedMaterials> = new Map()

const useMaterial = create<MaterialState>()((set, get) => ({
  ...initialState,

  getSelectedMaterials: (materialIDs): SelectedMaterials => {
    const texturesInitialized = get().texturesInitialized
    const selectedMaterials: SelectedMaterials = {}
    let revoke: boolean = false

    if (!texturesInitialized.length) {
      console.warn('Warning: getSelectedMaterials() => Accessing materials before textures have loaded.')
      revoke = true
    }

    if (!materialIDs.length) {
      console.warn('Warning: getSelectedMaterials(materialIDs) must receive a nonempty array of type string[].')
      revoke = true
    }

    if (revoke) return selectedMaterials

    const cacheKey = _buildCacheKey(materialIDs)
    const cached = _selectedMaterialsCache.get(cacheKey)
    if (cached) return cached

    let invalidIDCount: number = 0
    const invalidIDs: string[] = []
    const materials = get().materials

    for (let i = 0; i < materialIDs.length; i++) {
      if (materials[materialIDs[i]]?.material) {
        selectedMaterials[materialIDs[i]] = materials[materialIDs[i]]?.material
      }
      else {
        invalidIDCount++
        invalidIDs.push(materialIDs[i])
      }
    }

    if (invalidIDCount) console.warn('Warning: getSelectedMaterials(materialIDs) was provided ' + invalidIDCount + ' invalid material IDs: ', invalidIDs)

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
          console.warn('setMaterialTextures: Property: ', textureKey, ' is invalid.')
          continue
        }
        if (!loadedTexture || !loadedTexture.isTexture) {
          console.warn('setMaterialTextures: Invalid value:', { textureKey, loadedTexture })
          continue
        }
        if (!(textureKey)) {
          console.warn('setMaterialTextures: Property: ', textureKey, ' does not exist on ', record.material)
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
      console.warn('setMaterialTextures: Nothing to set.')
      return
    }

    for (const { material, key, texture } of stagedUpdates) {
      const clone = texture.clone()
      clone.flipY = false
      clone.colorSpace = getColorSpace(key)
      material.setValues({ [key]: clone })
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