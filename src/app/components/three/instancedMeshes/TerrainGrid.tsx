'use client'

import { memo, useLayoutEffect, useRef } from 'react'
import { Box3, BufferGeometry, Euler, Group, InstancedMesh, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, PerspectiveCamera, Vector3 } from 'three'
import { useGLTF } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import type { Transform3 } from '../../../../types/transform3'
import { validateNumeric, validateString } from '@utils/validation'
import { fitToPerspectiveCameraFrustum, set3DTransform } from '@utils/animationUtils'
import useMaterial from '@stores/materialStore'
import { physicalMaterialConfig } from '@constants/materialConfigs'
import carouselConfig from '@constants/carouselConfig'

const { OFFSET_POSITION: { z: CAMERA_OFFSET_Z } } = carouselConfig

// let _instance_matrix: Matrix4 | null = null
// const _instanceMatrix = (): Matrix4 => _instance_matrix ??= new Matrix4()
// let _axis_: Vector3 | null = null
// const _axis = (): Vector3 => _axis_ ??= new Vector3(0, 1, 0)

const _predicate = (material: MeshPhysicalMaterial | MeshStandardMaterial | null): material is MeshPhysicalMaterial => {
  return material instanceof MeshPhysicalMaterial
}

const _processGridDimension = (value: unknown): number => {
  if (validateNumeric(value)) {
    return Math.max(1, Math.ceil(value))
  }
  return 1
}

interface TerrainGridProps {
  url: string
  nodeName: string
  materialID?: string
  position?: Vector3 | Transform3 | [x: number, y: number, z: number]
  rotation?: Transform3 | Euler | [x: number, y: number, z: number]
  scaleFactor?: number
  rows?: number
  columns?: number
  rowSpacing?: number
  columnSpacing?: number
}

const TerrainGrid = ({
  url,
  nodeName,
  materialID = undefined,
  position = undefined,
  rotation = undefined,
  scaleFactor = undefined,
  columns = undefined,
  rows = undefined,
  rowSpacing = undefined,
  columnSpacing = undefined,
}: TerrainGridProps) => {
  if (!validateString(url)) {
    throw new Error(`TerrainGrid: "url" must be a non-empty string. Received ${JSON.stringify(url)}`)
  }
  const { nodes } = useGLTF(url)

  if (!validateString(nodeName)) {
    throw new Error(`TerrainGrid: "nodeName" must be a non-empty string. Received ${JSON.stringify(nodeName)}`)
  }
  const node = nodes[nodeName]

  const geometry: BufferGeometry | null = node instanceof Mesh ? node.geometry : null
  if (!geometry) {
    console.error(`TerrainGrid: node "${nodeName}" is ${node ? `a ${node.type}, not a Mesh` : 'missing'}. Nodes: ${Object.keys(nodes).join(', ')}`)
  }

  const instancedMeshBBSizeRef = useRef<Vector3>(new Vector3())
  const gridSizeRef = useRef<Vector3>(new Vector3())
  const targetGroupScaleRef = useRef<Vector3>(new Vector3(1, 1, 1))
  const instanceTransformsRef = useRef<Object3D>(new Object3D())
  const groupRef = useRef<Group>(null)
  const instancedMeshRef = useRef<InstancedMesh>(null)
  const positionRef = useRef<Vector3>(new Vector3())
  const rotationRef = useRef<Euler>(new Euler())
  const isMaterialResolvedRef = useRef<boolean>(false)
  const materialRef = useRef<MeshPhysicalMaterial | null>(null)
  materialRef.current ??= new MeshPhysicalMaterial({ ...physicalMaterialConfig })

  const materialStoreID: string = validateString(materialID) ? materialID : ''
  const gridScale: number = validateNumeric(scaleFactor) ? scaleFactor : 1
  const gridSpacingX: number = validateNumeric(columnSpacing) ? columnSpacing : 1
  const gridSpacingZ: number = validateNumeric(rowSpacing) ? rowSpacing : 1
  const gridRows: number = _processGridDimension(rows)
  const gridColumns: number = _processGridDimension(columns)
  const totalInstances: number = gridRows * gridColumns

  // material disposal effect
  useLayoutEffect(() => {
    const material = materialRef.current
    return () => material?.dispose()
  }, [])

  useLayoutEffect(() => { isMaterialResolvedRef.current = false }, [materialStoreID])

  // group position and rotation.
  useLayoutEffect(() => {
    if (!geometry || !groupRef.current) return

    set3DTransform(position ? position : [0, 0, 0], positionRef.current)
    set3DTransform(rotation ? rotation : [0, 0, 0], rotationRef.current)
    groupRef.current.position.set(positionRef.current.x, positionRef.current.y, positionRef.current.z)
    groupRef.current.rotation.set(rotationRef.current.x, rotationRef.current.y, rotationRef.current.z)
  }, [geometry, position, rotation])

  // InstancedMesh grid composition: position a grid of instances on the XZ coordinate plane centered at 0,0,0 (local position)
  useLayoutEffect(() => {
    if (!instancedMeshRef.current) return

    let instanceID: number = 0

    if (!instancedMeshRef.current.geometry.boundingBox) {
      instancedMeshRef.current.geometry.computeBoundingBox()
    }
    if (instancedMeshRef.current.geometry.boundingBox instanceof Box3) {
      instancedMeshRef.current.geometry.boundingBox.getSize(instancedMeshBBSizeRef.current)
    }

    const instanceSizeX: number = instancedMeshBBSizeRef.current.x
    const instanceSizeZ: number = instancedMeshBBSizeRef.current.z
    const gridCenterX: number = ((gridColumns - 1) * instanceSizeX * gridSpacingX) / -2
    const gridCenterZ: number = ((gridRows - 1) * instanceSizeZ * gridSpacingZ) / -2

    for (let row = 0; row < gridRows; row++) {
      for (let column = 0; column < gridColumns; column++) {
        instanceTransformsRef.current.position.set(
          column * instanceSizeX * gridSpacingX + gridCenterX,
          0,
          row * instanceSizeZ * gridSpacingZ + gridCenterZ
        )
        instanceTransformsRef.current.updateMatrix()
        instancedMeshRef.current.setMatrixAt(instanceID, instanceTransformsRef.current.matrix)
        // setInstanceRotation(instancedMeshRef.current, instanceID, _instanceMatrix(), _axis(), 0)
        instanceID++
      }
    }
    instancedMeshRef.current.computeBoundingSphere()
    instancedMeshRef.current.instanceMatrix.needsUpdate = true

    const spanX: number = instanceSizeX * ((gridColumns - 1) * gridSpacingX + 1)
    const spanY: number = instancedMeshBBSizeRef.current.y
    const spanZ: number = instanceSizeZ * ((gridRows - 1) * gridSpacingZ + 1)
    const cosX: number = Math.abs(Math.cos(rotationRef.current.x))
    const sinX: number = Math.abs(Math.sin(rotationRef.current.x))

    gridSizeRef.current.set(
      spanX,
      (spanY * cosX) + (spanZ * sinX),
      (spanY * sinX) + (spanZ * cosX),
    )
    // geometry is args[0] of <instancedMesh>. When its reference changes, R3F constructs a new InstancedMesh,
    // and the InstancedMesh constructor sets every instance matrix to the identity matrix.
    // This effect must then run again to write each instance's grid position and recompute gridSizeRef.
  }, [geometry, gridRows, gridColumns, gridSpacingX, gridSpacingZ, rotation])

  useFrame(({ camera: cam }, delta) => {
    if (!geometry || !groupRef.current || !instancedMeshRef.current) return
    const clampedDelta: number = Math.min(delta, 0.08)

    if (cam instanceof PerspectiveCamera) {
      fitToPerspectiveCameraFrustum(
        cam,
        gridSizeRef.current,
        targetGroupScaleRef.current,
        groupRef.current,
        gridScale,
        false,
        clampedDelta,
        CAMERA_OFFSET_Z, //cam.position.z - groupRef.current.position.z, 
        0.3,
      )
    }
    // the one-shot below copies a store material into materialRef.current on the first frame after textures initialize.
    // texture initialization = textures maps are loaded from urls, loaded texture maps are assigned to store materials.
    // texturesInitialized is set to a non-empty string once all textures initialize, after which store materials never change.
    // isMaterialResolvedRef ends the one-shot after that frame, whether or not a material was found.
    if (!materialRef.current || !materialStoreID.length) return
    if (isMaterialResolvedRef.current) return
    if (!useMaterial.getState().texturesInitialized.length) return

    const selectedMaterial: MeshPhysicalMaterial | MeshStandardMaterial | null = useMaterial.getState().getMaterial(materialStoreID)

    if (_predicate(selectedMaterial)) {
      materialRef.current.copy(selectedMaterial)
      materialRef.current.needsUpdate = true
    }
    isMaterialResolvedRef.current = true
  })

  return (
    <>
      {geometry && (
        <group ref={groupRef}>
          <instancedMesh
            ref={instancedMeshRef}
            // eslint-disable-next-line react-hooks/refs
            args={[geometry, materialRef.current, totalInstances]}
            castShadow
            receiveShadow
          >
          </instancedMesh>
        </group>
      )}
    </>
  )
}

export default memo(TerrainGrid)