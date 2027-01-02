'use client'

import { memo, useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { Box3, BufferGeometry, Camera, Euler, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, OrthographicCamera, PerspectiveCamera, Vector3 } from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import type { ThreeEvent } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { easing } from 'maath'
import type { Transform3 } from '../../../../types/transform3'
import { eulerDistance, set3DTransform } from '@utils/animationUtils'
import { fitToPerspectiveCameraFrustum } from '@utils/scaleUtils'
import { easeMaterialProperties, copyShaderDefiningProperties } from '@utils/materialUtils'
import { EPSILON_3e3, wrapNumber } from '@utils/numberUtils'
import { validateString, validateNumeric } from '@utils/validation'
import useMaterial from '@stores/materialStore'
import useSelection from '@stores/selectionStore'
import carouselConfig from '@constants/carouselConfig'
import { physicalMaterialConfig } from '@constants/materialConfigs'

const CAMERA_OFFSET_DISTANCE: number = carouselConfig.OFFSET_POSITION.z
const POSITION_CONTROL_MODE_ENABLED_OFFSET: number = 15

const POSITION_CONTROL_MODE: Record<string, string> = {
  ENABLED: 'ENABLED',
  DISABLED: 'DISABLED'
}

const ROTATION_CONTROL_MODE: Record<string, string> = {
  IDLE: 'IDLE',
  AUTO: 'AUTO',
  MANUAL: 'MANUAL'
}

function _getRotationMode(
  selectedAndFocused: boolean,
  autoRotationActive: boolean
): string {
  if (!selectedAndFocused) return ROTATION_CONTROL_MODE.IDLE
  if (autoRotationActive) return ROTATION_CONTROL_MODE.AUTO
  return ROTATION_CONTROL_MODE.MANUAL
}

const _validateMaterialIDs = (
  materialIDs: string[],
  defaultMaterialID: string
): materialIDs is string[] => {
  let isValid: boolean = false
  for (let i = 0; i < materialIDs.length; i++) {
    if (!validateString(materialIDs[i])) return false
    if (materialIDs[i] === defaultMaterialID) isValid = true
  }
  return isValid
}

interface ProjectMeshProps {
  defaultMaterialID: string
  materialIDs: string[]
  nodeName: string
  onClick?: (event: ThreeEvent<MouseEvent>) => void
  onMeshReady?: (arg: Mesh) => void
  position?: Vector3 | Transform3 | [x: number, y: number, z: number]
  rotation?: Euler | Transform3 | [x: number, y: number, z: number]
  rotationSpeed?: number
  scale?: number
  url: string
  slug: string
}

const ProjectMesh = (props: ProjectMeshProps) => {
  const {
    defaultMaterialID,
    materialIDs,
    nodeName,
    onClick = undefined,
    onMeshReady = undefined,
    position,
    rotation,
    rotationSpeed,
    scale,
    slug,
    url
  } = props
  if (!validateString(url)) {
    throw new Error(`ProjectMesh: "url" must be a valid non-empty string. Received ${JSON.stringify(url)}`)
  }
  if (!validateString(slug)) {
    throw new Error(`ProjectMesh: "slug" must be a valid non-empty string. Received ${JSON.stringify(slug)}`)
  }
  if (!validateString(nodeName)) {
    throw new Error(`ProjectMesh: "nodeName" must be a valid non-empty string. Received ${JSON.stringify(nodeName)}`)
  }
  if (!validateString(defaultMaterialID)) {
    throw new Error(`ProjectMesh: "defaultMaterialID" must be a valid non-empty string. Received ${JSON.stringify(defaultMaterialID)}`)
  }
  if (!materialIDs?.length) {
    throw new Error(`ProjectMesh: "materialIDS" must be a non-empty string[]. Received ${JSON.stringify(materialIDs)}`)
  }
  if (!_validateMaterialIDs(materialIDs, defaultMaterialID)) {
    throw new Error(`ProjectMesh: "materialIDS" must contain valid strings and include "defaultMaterialID". Received ${JSON.stringify(materialIDs)}. defaultMaterialID: ${JSON.stringify(defaultMaterialID)}`)
  }

  const { nodes } = useGLTF(url, true, true)
  const node = nodes[nodeName]
  const geometry: BufferGeometry | null = node instanceof Mesh ? node.geometry : null

  if (!geometry) {
    throw new Error(`ProjectMesh: node "${nodeName}" is ${node ? `a ${node.type}, not a Mesh` : 'missing'}. Nodes: ${Object.keys(nodes).join(', ')}`)
  }

  const camera: Camera | OrthographicCamera | PerspectiveCamera = useThree((state) => state.camera)

  const meshRef = useRef<Mesh>(null)
  const positionModeRef = useRef<string | null>(null)
  const rotationModeRef = useRef<string | null>(null)
  const targetMaterialRef = useRef<MeshPhysicalMaterial | null>(null)
  const targetMaterialIDRef = useRef<string | null>(null)
  const materialReadyRef = useRef<boolean>(false)

  const _scratchSizeRef = useRef<Vector3 | null>(null)
  _scratchSizeRef.current ??= new Vector3()
  const animatePositionRef = useRef<Vector3 | null>(null)
  animatePositionRef.current ??= new Vector3()
  const defaultPositionRef = useRef<Vector3 | null>(null)
  defaultPositionRef.current ??= new Vector3()
  const animateRotationRef = useRef<Euler | null>(null)
  animateRotationRef.current ??= new Euler()
  const defaultRotationRef = useRef<Euler | null>(null)
  defaultRotationRef.current ??= new Euler()
  const animateMaterialRef = useRef<MeshPhysicalMaterial | null>(null)
  animateMaterialRef.current ??= new MeshPhysicalMaterial({ ...physicalMaterialConfig })

  const meshScale: number = validateNumeric(scale) ? scale : 1
  const meshRotationSpeed: number = validateNumeric(rotationSpeed) ? rotationSpeed : 0.5

  // position and rotation effect.
  useLayoutEffect(() => {
    if (!meshRef.current || !defaultPositionRef.current || !defaultRotationRef.current) return
    set3DTransform(position ? position : [0, 0, 0], meshRef.current.position)
    set3DTransform(rotation ? rotation : [0, 0, 0], meshRef.current.rotation)
    defaultPositionRef.current.set(meshRef.current.position.x, meshRef.current.position.y, meshRef.current.position.z)
    defaultRotationRef.current.set(meshRef.current.rotation.x, meshRef.current.rotation.y, meshRef.current.rotation.z)
  }, [geometry, position, rotation])

  useLayoutEffect(() => {
    if (geometry && meshRef.current) meshRef.current.userData.slug = slug
  }, [geometry, slug])

  useLayoutEffect(() => {
    const material: MeshPhysicalMaterial | null = animateMaterialRef.current
    if (meshRef.current && meshRef.current?.material && animateMaterialRef.current instanceof MeshPhysicalMaterial) {
      meshRef.current.material = animateMaterialRef.current
    }
    return () => material?.dispose()
  }, [])

  useLayoutEffect(() => {
    if (!geometry || !meshRef.current || !meshRef.current?.geometry || !_scratchSizeRef.current) return

    if (!meshRef.current.geometry.boundingBox) {
      meshRef.current.geometry.computeBoundingBox()
    }
    if (meshRef.current.geometry.boundingBox instanceof Box3) {
      meshRef.current.geometry.boundingBox.getSize(_scratchSizeRef.current)
    }
    if (camera instanceof PerspectiveCamera) {
      fitToPerspectiveCameraFrustum(
        camera,
        _scratchSizeRef.current,
        meshRef.current,
        meshScale,
        false,
        0.08,
        CAMERA_OFFSET_DISTANCE
      )
    }
  }, [camera, geometry, meshScale])

  useEffect(() => {
    if (!meshRef.current || !geometry) return
    if (typeof onMeshReady === 'function') onMeshReady(meshRef.current)
  }, [geometry, onMeshReady])

  const updateRotationAnimation = useCallback((
    rotationMode: string,
    current: Euler,
    target: Euler,
    defaultRotation: Euler,
    manualOffset: Transform3,
    speed: number,
    smoothTime: number,
    frameDelta: number,
  ): void => {
    if (!current || !animateRotationRef.current) return

    if (rotationMode !== rotationModeRef.current) {
      animateRotationRef.current.copy(current)
      rotationModeRef.current = rotationMode
    }

    switch (rotationMode) {
      case ROTATION_CONTROL_MODE.AUTO: {
        const y: number = wrapNumber(
          animateRotationRef.current.y + frameDelta * speed,
          0,
          (Math.PI * 2)
        )
        animateRotationRef.current.set(defaultRotation.x, y, defaultRotation.z)
        break
      }
      case ROTATION_CONTROL_MODE.MANUAL: {
        const { x = 0, y = 0, z = 0 } = manualOffset
        animateRotationRef.current.set(defaultRotation.x + x, defaultRotation.y + y, defaultRotation.z + z)
        break
      }
      case ROTATION_CONTROL_MODE.IDLE:
      default:
        animateRotationRef.current.set(defaultRotation.x, defaultRotation.y, defaultRotation.z)
    }

    if (eulerDistance(current, target) > EPSILON_3e3) easing.dampE(current, target, smoothTime, frameDelta)
  }, [])

  const updatePositionAnimation = useCallback((
    positionMode: string,
    xOffset: number,
    yOffset: number,
    zOffset: number,
    smoothTime: number,
    frameDelta: number,
  ): void => {
    if (!meshRef.current || !defaultPositionRef.current || !animatePositionRef.current) return

    if (positionMode !== positionModeRef.current) positionModeRef.current = positionMode

    switch (positionMode) {
      case POSITION_CONTROL_MODE.ENABLED:
        animatePositionRef.current.set(
          defaultPositionRef.current.x + xOffset,
          defaultPositionRef.current.y + yOffset,
          defaultPositionRef.current.z + zOffset
        )
        break
      case POSITION_CONTROL_MODE.DISABLED:
      default:
        animatePositionRef.current.set(
          defaultPositionRef.current.x,
          defaultPositionRef.current.y,
          defaultPositionRef.current.z
        )
    }

    if (meshRef.current.position.distanceTo(animatePositionRef.current) > EPSILON_3e3) {
      easing.damp3(meshRef.current.position, animatePositionRef.current, smoothTime, frameDelta)
    }
  }, [])

  useFrame(({ camera: cam }, delta) => {
    if (!meshRef.current || !nodeName?.length) return

    const clampedDelta: number = Math.min(delta, 0.08)
    const texturesReady: boolean = useMaterial.getState().texturesInitialized?.length > 0
    const { focusedSlug, autoRotationActive, focusedMaterialID, deltaRotation } = useSelection.getState()
    const isFocused: boolean = focusedSlug !== null && focusedSlug === slug
    const selectedMaterialID: string = isFocused && focusedMaterialID?.length ? focusedMaterialID : defaultMaterialID
    const rotationMode: string = _getRotationMode(isFocused, autoRotationActive)
    const targetRotation: Euler | null = rotationMode === ROTATION_CONTROL_MODE.IDLE ? defaultRotationRef.current : animateRotationRef.current
    const positionMode: string = isFocused ? POSITION_CONTROL_MODE.ENABLED : POSITION_CONTROL_MODE.DISABLED

    if (cam instanceof PerspectiveCamera && _scratchSizeRef.current) {
      fitToPerspectiveCameraFrustum(
        cam,
        _scratchSizeRef.current,
        meshRef.current,
        meshScale,
        true,
        clampedDelta,
        CAMERA_OFFSET_DISTANCE
      )
    }

    updatePositionAnimation(
      positionMode,
      0,
      0,
      POSITION_CONTROL_MODE_ENABLED_OFFSET,
      (isFocused ? 1.5 : 1),
      clampedDelta
    )

    if (targetRotation && defaultRotationRef.current) {
      updateRotationAnimation(
        rotationMode,
        meshRef.current.rotation,
        targetRotation,
        defaultRotationRef.current,
        deltaRotation,
        meshRotationSpeed,
        (isFocused ? 1.5 : 1),
        clampedDelta
      )
    }

    if (!texturesReady) return
    // the one-shot below copies a store material into animateMaterialRef.current on the first frame when texturesReady evaluates to truthy.
    if (!materialReadyRef.current && animateMaterialRef.current) {
      const defaultMaterial: MeshPhysicalMaterial | MeshStandardMaterial | null = useMaterial.getState().getMaterial(defaultMaterialID)

      if (defaultMaterial instanceof MeshPhysicalMaterial) {
        animateMaterialRef.current.copy(defaultMaterial)
        animateMaterialRef.current.needsUpdate = true
        targetMaterialIDRef.current = defaultMaterialID
        targetMaterialRef.current = defaultMaterial
        materialReadyRef.current = true
      }
      return
    }

    if (selectedMaterialID !== targetMaterialIDRef.current) {
      const targetMaterial: MeshPhysicalMaterial | MeshStandardMaterial | null = useMaterial.getState().getMaterial(selectedMaterialID)

      if (targetMaterial instanceof MeshPhysicalMaterial) {
        targetMaterialIDRef.current = selectedMaterialID
        targetMaterialRef.current = targetMaterial
      }
    }

    if (materialIDs.length > 1 && targetMaterialRef.current && animateMaterialRef.current) {
      easeMaterialProperties(animateMaterialRef.current, targetMaterialRef.current, 0.4, clampedDelta)
      copyShaderDefiningProperties(targetMaterialRef.current, animateMaterialRef.current)
    }
  })

  return (
    geometry && nodeName && (
      <mesh
        ref={meshRef}
        castShadow
        receiveShadow
        geometry={geometry}
        name={nodeName}
        onClick={onClick}
      />
    )
  )
}

export default memo(ProjectMesh)