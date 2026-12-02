'use client'

import { memo, useLayoutEffect, useMemo, useRef } from 'react'
import { Box3, BufferGeometry, Euler, Group, InstancedMesh, Matrix4, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, PerspectiveCamera, Vector3 } from 'three'
import { useGLTF } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import type { Transform3 } from '../../../../types/transform3'
import { validateNumeric, validate3DTransform } from '@utils/validation'
import { fitToPerspectiveCameraFrustum, set3DTransform, setInstanceRotation } from '@utils/animationUtils'
import useMaterial from '@stores/materialStore'
import materialConfigs from '@constants/materialConfigs'
import terrainConfig from '@constants/terrainConfig'
import carouselConfig from '@constants/carouselConfig'

let _instance_matrix: Matrix4 | null = null
const _instanceMatrix = (): Matrix4 => _instance_matrix ??= new Matrix4()
let _axis_: Vector3 | null = null
const _axis = (): Vector3 => _axis_ ??= new Vector3(0, 1, 0)

const MAX_RETRY_COUNT: number = 50
const { OFFSET_POSITION: { z: CAMERA_DISTANCE_Z } } = carouselConfig
const {
  FILE_URL,
  NODE_NAME,
  MATERIAL_ID,
  GRID_POSITION,
  GRID_ROTATION,
  GRID_SCALE,
  GRID_COLUMNS,
  GRID_ROWS,
  ROW_SPACING,
  COLUMN_SPACING,
} = terrainConfig

if (typeof window !== 'undefined') useGLTF.preload(FILE_URL)

const _processNumeric = (value: unknown, fallback: number): number => validateNumeric(value) ? value : fallback

interface TerrainGridProps {
  materialID?: string
  node?: string
  url?: string
  position?: Vector3 | Transform3 | [x: number, y: number, z: number]
  rotation?: Transform3 | Euler | [x: number, y: number, z: number]
  scaleFactor?: number
  rows?: number
  columns?: number
  rowSpacing?: number
  columnSpacing?: number
}
const TerrainGrid = ({
  materialID = undefined,
  node = undefined,
  url = undefined,
  position = undefined,
  rotation = undefined,
  scaleFactor = undefined,
  columns = undefined,
  rows = undefined,
  rowSpacing = undefined,
  columnSpacing = undefined,
}: TerrainGridProps) => {
  const _scratchInstanceSizeRef = useRef<Vector3>(new Vector3()) // InstancedMesh bounding box dimensions
  const _scratchGroupSizeRef = useRef<Vector3>(new Vector3())
  const _scratchCenterRef = useRef<Vector3>(new Vector3())
  const _scratchObjectRef = useRef<Object3D>(new Object3D())
  const groupRef = useRef<Group>(null)
  const instancedMeshRef = useRef<InstancedMesh>(null)
  const materialRef = useRef<MeshPhysicalMaterial>(new MeshPhysicalMaterial({ ...materialConfigs.physicalMaterialConfig }))

  const materialStoreRetriesRef = useRef<number>(0)
  const isMaterialSetRef = useRef<boolean>(false)

  const rotationRef = useRef<Euler>(new Euler(GRID_ROTATION.x, GRID_ROTATION.y, GRID_ROTATION.z))
  const positionRef = useRef<Vector3>(new Vector3(GRID_POSITION.x, GRID_POSITION.y, GRID_POSITION.z))
  const scaleRef = useRef<Vector3>(new Vector3(1, 1, 1))

  const dummyMaterial = useMemo((): MeshPhysicalMaterial => new MeshPhysicalMaterial({ ...materialConfigs.physicalMaterialConfig }), [])

  const GLBUrl = useMemo((): string => {
    const glbUrl = (!!url && typeof url === 'string' && url.length > 0) ? url : FILE_URL
    useGLTF.preload(glbUrl)
    return glbUrl
  }, [url])

  const nodeName = useMemo((): string => (!!node && typeof node === 'string' && node.length > 0) ? node : NODE_NAME, [node])
  const matID = useMemo((): string => !!materialID && typeof materialID === 'string' && materialID.length > 0 ? materialID : MATERIAL_ID, [materialID])

  const { nodes } = useGLTF(GLBUrl)

  const mesh = useMemo((): Mesh | null => nodes?.[nodeName] as Mesh | null, [nodes, nodeName])
  const geometry = useMemo((): BufferGeometry | null => mesh?.geometry as BufferGeometry | null, [mesh])

  const gridScale = useMemo((): number => _processNumeric(scaleFactor, GRID_SCALE), [scaleFactor])
  const gridRows = useMemo((): number => validateNumeric(rows) ? Math.max(1, Math.ceil(rows)) : GRID_ROWS, [rows])
  const gridColumns = useMemo((): number => validateNumeric(columns) ? Math.max(1, Math.ceil(columns)) : GRID_COLUMNS, [columns])
  const totalInstances = useMemo((): number => gridRows * gridColumns, [gridRows, gridColumns])
  const spacingX = useMemo(() => _processNumeric(columnSpacing, COLUMN_SPACING), [columnSpacing])
  const spacingZ = useMemo(() => _processNumeric(rowSpacing, ROW_SPACING), [rowSpacing])

  // const instancedMeshArgs = useMemo((): [geometry: BufferGeometry | undefined, material: MeshStandardMaterial, count: number] => {
  //   return [geometry ?? undefined, dummyMaterial, totalInstances]
  // }, [geometry, dummyMaterial, totalInstances])

  // material disposal effect
  useLayoutEffect(() => {
    const material: MeshPhysicalMaterial = materialRef.current
    return () => material.dispose()
  }, [])


  // group transforms effect
  useLayoutEffect(() => {
    if (!geometry || !groupRef.current) return
    if (!!position && validate3DTransform(position)) set3DTransform(position, positionRef.current)
    if (!!rotation && validate3DTransform(rotation)) set3DTransform(rotation, rotationRef.current)

    groupRef.current.position.set(positionRef.current.x, positionRef.current.y, positionRef.current.z)
    groupRef.current.rotation.set(rotationRef.current.x, rotationRef.current.y, rotationRef.current.z)

    if (isMaterialSetRef.current) isMaterialSetRef.current = false
  }, [geometry, position, rotation])

  // grid composition effect
  useLayoutEffect(() => {
    if (!geometry || !instancedMeshRef.current || !instancedMeshRef.current?.geometry) return
    let instanceIndex: number = 0
    instancedMeshRef.current.geometry.computeBoundingBox()

    const box: Box3 | null = instancedMeshRef.current.geometry.boundingBox

    if (box instanceof Box3) {
      box.getSize(_scratchInstanceSizeRef.current)
      // box.getCenter(_scratchCenterRef.current)
    }

    const instanceSizeX: number = _scratchInstanceSizeRef.current.x
    const instanceSizeZ: number = _scratchInstanceSizeRef.current.z
    // const gridSizeX: number = gridRows * instanceSizeX
    // const gridSizeZ: number = gridColumns * instanceSizeZ
    // const gridCenterX: number = (((-1 * gridSizeX) + instanceSizeX) / 2)
    // const gridCenterZ: number = (((-1 * gridSizeZ) + instanceSizeZ) / 2)

    const gridCenterX: number = -((gridRows - 1) * instanceSizeX * spacingX) / 2
    const gridCenterZ: number = -((gridColumns - 1) * instanceSizeZ * spacingZ) / 2

    for (let i = 0; i < gridRows; i++) {
      for (let j = 0; j < gridColumns; j++) {
        const x: number = (i * instanceSizeX * spacingX) + gridCenterX
        const y: number = 0
        const z: number = (j * instanceSizeZ * spacingZ) + gridCenterZ

        _scratchObjectRef.current.position.set(x, y, z)
        _scratchObjectRef.current.updateMatrix()
        instancedMeshRef.current.setMatrixAt(instanceIndex, _scratchObjectRef.current.matrix)
        setInstanceRotation(instancedMeshRef.current, instanceIndex, _instanceMatrix(), _axis(), 0)
        instanceIndex++
      }
    }

    instancedMeshRef.current.instanceMatrix.needsUpdate = true

    const spanX: number = instanceSizeX * ((gridRows - 1) * spacingX + 1)
    const spanY: number = _scratchInstanceSizeRef.current.y
    const spanZ: number = instanceSizeZ * ((gridColumns - 1) * spacingZ + 1)
    const cosX: number = Math.abs(Math.cos(rotationRef.current.x))
    const sinX: number = Math.abs(Math.sin(rotationRef.current.x))

    _scratchGroupSizeRef.current.set(
      spanX,
      (spanY * cosX) + (spanZ * sinX),
      (spanY * sinX) + (spanZ * cosX),
    )

    if (isMaterialSetRef.current) {
      isMaterialSetRef.current = false
      // instancedMeshRef.current.material = materialRef.current
    }
  }, [geometry, gridRows, gridColumns, spacingX, spacingZ])

  useFrame(({ camera: cam }, delta) => {
    if (geometry && groupRef.current && nodeName?.length) {
      const clampedDelta: number = Math.min(delta, 0.08)

      if (cam instanceof PerspectiveCamera) {
        fitToPerspectiveCameraFrustum(
          cam,
          _scratchGroupSizeRef.current,
          scaleRef.current,
          groupRef.current,
          gridScale,
          false,
          clampedDelta,
          CAMERA_DISTANCE_Z,
          0.3,
        )
      }

      // one-shot
      if (!instancedMeshRef.current) return
      if (isMaterialSetRef.current === true) return
      if (useMaterial.getState().texturesInitialized?.length === 0 ) return
      if (materialStoreRetriesRef.current >= MAX_RETRY_COUNT) return

      const selectedMaterial: MeshPhysicalMaterial | MeshStandardMaterial | null = useMaterial.getState().getSelectedMaterials([matID])[matID] ?? null
      if (!selectedMaterial || !(selectedMaterial instanceof MeshPhysicalMaterial)) {
        materialStoreRetriesRef.current++
        return
      } else {
        materialRef.current.copy(selectedMaterial)
        materialRef.current.needsUpdate = true
        instancedMeshRef.current.material = materialRef.current
        isMaterialSetRef.current = true
      }
    }
  })

  return (
    <>
      {geometry && nodeName && (
        <group ref={groupRef}>
          <instancedMesh
            ref={instancedMeshRef}
            args={[geometry, dummyMaterial, totalInstances]}
            castShadow
            receiveShadow
          />
        </group>
      )}
    </>
  )
}

export default memo(TerrainGrid)