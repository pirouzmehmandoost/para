import type { Transform3 } from '../../types/transform3'

interface TerrainConfig {
  FILE_URL: string
  NODE_NAME: string
  MATERIAL_ID: string
  GRID_POSITION: Transform3
  GRID_ROTATION: Transform3
  GRID_SCALE: number
  GRID_COLUMNS: number
  GRID_ROWS: number
  ROW_SPACING: number
  COLUMN_SPACING: number
}

const terrainConfig: TerrainConfig = {
  FILE_URL: 'https://5aihfmsahakbuihc.public.blob.vercel-storage.com/meshes/terrain_2.glb',
  NODE_NAME: 'terrain_2_low_poly',
  MATERIAL_ID: 'terrain',
  GRID_POSITION: { x: 0, y: 0, z: -80 },
  GRID_ROTATION: { x: Math.PI / 2.5, y: 0, z: 0 },
  GRID_SCALE: 8.5,
  GRID_COLUMNS: 3,
  GRID_ROWS: 3,
  ROW_SPACING: 1,
  COLUMN_SPACING: 1,
}


export default terrainConfig