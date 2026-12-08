'use client'

import { memo, useLayoutEffect, useMemo, useRef } from 'react'
import { Box3, BufferGeometry, Euler, Group, InstancedMesh, Matrix4, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, PerspectiveCamera, Vector3 } from 'three'
import { useGLTF } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import type { Transform3 } from '../../../../types/transform3'
import { validate3DTransform, validateNumeric, validateString } from '@utils/validation'
import { fitToPerspectiveCameraFrustum, set3DTransform, setInstanceRotation } from '@utils/animationUtils'
import useMaterial from '@stores/materialStore'
import { physicalMaterialConfig } from '@constants/materialConfigs'
import carouselConfig from '@constants/carouselConfig'

const { OFFSET_POSITION: { z: CAMERA_OFFSET_Z } } = carouselConfig

let _instance_matrix: Matrix4 | null = null
const _instanceMatrix = (): Matrix4 => _instance_matrix ??= new Matrix4()
let _axis_: Vector3 | null = null
const _axis = (): Vector3 => _axis_ ??= new Vector3(0, 1, 0)

const _processGridDimension = (value: unknown): number => validateNumeric(value) ? Math.max(1, Math.ceil(value)) : 1
// _predicate returns true if the argument is an instance of MeshPhysicalMaterial.
const _predicate = (
  material: MeshPhysicalMaterial | MeshStandardMaterial | null
): material is MeshPhysicalMaterial =>
  !!material && material instanceof MeshPhysicalMaterial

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
  const instancedMeshBBSizeRef = useRef<Vector3>(new Vector3()) // InstancedMesh bounding box dimensions
  const currentGroupScaleRef = useRef<Vector3>(new Vector3()) // scale of the parent group
  const targetGroupScaleRef = useRef<Vector3>(new Vector3(1, 1, 1))
  const instanceTransformsRef = useRef<Object3D>(new Object3D()) // Retains InstancedMesh position and transformation matrix 

  const groupRef = useRef<Group>(null)
  const instancedMeshRef = useRef<InstancedMesh>(null)
  const materialRef = useRef<MeshPhysicalMaterial | null>(null)
  materialRef.current ??= new MeshPhysicalMaterial({ ...physicalMaterialConfig })
  const isMaterialResolvedRef = useRef<boolean>(false)

  const rotationRef = useRef<Euler>(new Euler())
  const positionRef = useRef<Vector3>(new Vector3())

  const materialStoreID = useMemo((): string => validateString(materialID) ? String(materialID) : '', [materialID])

  if (!validateString(url)) {
    throw new Error(`TerrainGrid: "url" must be a non-empty string. Received ${JSON.stringify(url)}`)
  }
  if (!validateString(nodeName)) {
    throw new Error(`TerrainGrid: "nodeName" must be a non-empty string. Received ${JSON.stringify(nodeName)}`)
  }

  const { nodes } = useGLTF(url)
  const node = nodes[nodeName]
  const geometry: BufferGeometry | null = node instanceof Mesh ? node.geometry : null
  if (!geometry) {
    console.error(`TerrainGrid: node "${nodeName}" is ${node ? `a ${node.type}, not a Mesh` : 'missing'}. Nodes: ${Object.keys(nodes).join(', ')}`)
  }

  const gridScale = useMemo((): number => validateNumeric(scaleFactor) ? scaleFactor : 1, [scaleFactor])
  const gridRows = useMemo((): number => _processGridDimension(rows), [rows])
  const gridColumns = useMemo((): number => _processGridDimension(columns), [columns])
  const totalInstances = useMemo((): number => gridRows * gridColumns, [gridRows, gridColumns])
  const gridSpacingX = useMemo(() => validateNumeric(columnSpacing) ? columnSpacing : 1, [columnSpacing])
  const gridSpacingZ = useMemo(() => validateNumeric(rowSpacing) ? rowSpacing : 1, [rowSpacing])

  // material disposal effect
  useLayoutEffect(() => {
    if (!materialRef.current) return
    const material = materialRef.current
    return () => material?.dispose()
  }, [])

  useLayoutEffect(() => { isMaterialResolvedRef.current = false }, [materialStoreID])

  // group position and rotation 
  useLayoutEffect(() => {
    if (!geometry || !groupRef.current) return
    if (!!position && validate3DTransform(position)) set3DTransform(position, positionRef.current)
    if (!!rotation && validate3DTransform(rotation)) set3DTransform(rotation, rotationRef.current)

    groupRef.current.position.set(positionRef.current.x, positionRef.current.y, positionRef.current.z)
    groupRef.current.rotation.set(rotationRef.current.x, rotationRef.current.y, rotationRef.current.z)
  }, [geometry, position, rotation])

  // InstancedMesh grid composition
  useLayoutEffect(() => {
    if (!geometry || !instancedMeshRef.current || !instancedMeshRef.current?.geometry) return
    let instanceID: number = 0
    instancedMeshRef.current.geometry.computeBoundingBox()

    const box: Box3 | null = instancedMeshRef.current.geometry.boundingBox
    if (box instanceof Box3) box.getSize(instancedMeshBBSizeRef.current)

    const instanceSizeX: number = instancedMeshBBSizeRef.current.x
    const instanceSizeZ: number = instancedMeshBBSizeRef.current.z
    const gridCenterX: number = ((gridRows - 1) * instanceSizeX * gridSpacingX) / -2
    const gridCenterZ: number = ((gridColumns - 1) * instanceSizeZ * gridSpacingZ) / -2

    for (let i = 0; i < gridRows; i++) {
      for (let j = 0; j < gridColumns; j++) {
        instanceTransformsRef.current.position.set(
          i * instanceSizeX * gridSpacingX + gridCenterX,
          0,
          j * instanceSizeZ * gridSpacingZ + gridCenterZ
        )
        instanceTransformsRef.current.updateMatrix()
        instancedMeshRef.current.setMatrixAt(instanceID, instanceTransformsRef.current.matrix)
        setInstanceRotation(instancedMeshRef.current, instanceID, _instanceMatrix(), _axis(), 0)
        instanceID++
      }
    }
    instancedMeshRef.current.instanceMatrix.needsUpdate = true

    const spanX: number = instanceSizeX * ((gridRows - 1) * gridSpacingX + 1)
    const spanY: number = instancedMeshBBSizeRef.current.y
    const spanZ: number = instanceSizeZ * ((gridColumns - 1) * gridSpacingZ + 1)
    const cosX: number = Math.abs(Math.cos(rotationRef.current.x))
    const sinX: number = Math.abs(Math.sin(rotationRef.current.x))

    currentGroupScaleRef.current.set(
      spanX,
      (spanY * cosX) + (spanZ * sinX),
      (spanY * sinX) + (spanZ * cosX),
    )
  }, [geometry, nodeName, gridRows, gridColumns, gridSpacingX, gridSpacingZ, rotation])

  useFrame(({ camera: cam }, delta) => {
    if (!geometry || !groupRef.current) return
    const clampedDelta: number = Math.min(delta, 0.08)

    if (cam instanceof PerspectiveCamera) {
      fitToPerspectiveCameraFrustum(
        cam,
        currentGroupScaleRef.current,
        targetGroupScaleRef.current,
        groupRef.current,
        gridScale,
        false,
        clampedDelta,
        CAMERA_OFFSET_Z,
        0.3,
      )
    }
    // One-shot copies the store material into materialRef.current on the first frame after textures initialize.
    // texturesInitialized signals whether loaded texture maps have been assigned to store materials.
    // store materials don't change once texturesInitialized is set.
    // isMaterialResolvedRef ends the one-shot after that frame whether or not a material was found.
    // queryStore(materialStoreID, _predicate) returns true if a materialID is both valid and associated with a MeshPhysicalMaterial.

    // queryStore two tasks: validating materialID and running a predicate function.
    //  1- It checks whether the store retains a record for the provided materialID.
    //  2- If it does then it passes the record's material to _predicate.
    // _predicate(material) is declared on line 23 and only returns true when passed MeshPhysicalMaterial.
    if (!instancedMeshRef.current || !materialRef.current || !materialStoreID?.length) return
    if (isMaterialResolvedRef.current === true) return
    if (!useMaterial.getState().texturesInitialized?.length) return
    if (!useMaterial.getState().queryStore(materialStoreID, _predicate)) {
      isMaterialResolvedRef.current = true
      return
    }

    const selectedMaterial: MeshPhysicalMaterial | MeshStandardMaterial | null = useMaterial.getState().getMaterial(materialStoreID)
    if (!_predicate(selectedMaterial)) return

    materialRef.current.copy(selectedMaterial)
    materialRef.current.needsUpdate = true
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