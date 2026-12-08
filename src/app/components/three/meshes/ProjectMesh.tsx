'use client'

import { memo, useEffect, useLayoutEffect, useRef } from 'react'
import { BufferGeometry, Camera, Euler, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, OrthographicCamera, PerspectiveCamera, Vector3 } from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import type { ThreeEvent } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { easing } from 'maath'
import type { Transform3 } from '../../../../types/transform3'
import type { MaterialStoreState } from '@stores/materialStore'
import { eulerDistance, fitToPerspectiveCameraFrustum } from '@utils/animationUtils'
import { easeMaterialProperties, copyShaderDefiningProperties } from '@utils/materialUtils'
import { EPSILON_3e3 } from '@constants/epsilon'
import carouselConfig from '@constants/carouselConfig'
import { physicalMaterialConfig } from '@constants/materialConfigs'
import useMaterial from '@stores/materialStore'
import useSelection from '@stores/selectionStore'
// import { applyEdgeDiffuseRoughnessMap } from '@utils/diffuseRoughnessMap'

const CAMERA_OFFSET_DISTANCE_Z: number = carouselConfig.OFFSET_POSITION.z
const FOCUS_MODE_Z_OFFSET: number = 20

const POSITION_CONTROL_MODE: Record<string, string> = {
  ENABLED: 'ENABLED',
  DISABLED: 'DISABLED'
}

const ROTATION_CONTROL_MODE: Record<string, string> = {
  IDLE: 'IDLE',
  AUTO: 'AUTO',
  MANUAL: 'MANUAL'
}

function getRotationMode(
  selectedAndFocused: boolean,
  autoRotationActive: boolean
): string {
  if (!selectedAndFocused) return ROTATION_CONTROL_MODE.IDLE
  if (autoRotationActive) return ROTATION_CONTROL_MODE.AUTO
  return ROTATION_CONTROL_MODE.MANUAL
}

function wrapNumber(
  value: number,
  min: number,
  max: number,
): number {
  const range: number = max - min
  return ((((value - min) % range) + range) % range) + min
}

interface ProjectMeshProps {
  defaultMaterialID: string
  materialIDs: string[]
  nodeName: string
  onClick?: (event: ThreeEvent<MouseEvent>) => void
  onMeshReady?: (arg: Mesh) => void
  position: Transform3
  rotation: Transform3
  rotationSpeed: number
  scale: number
  url: string
  slug: string
}

const ProjectMesh = (props: ProjectMeshProps) => {
  const {
    defaultMaterialID = 'matte_black',
    materialIDs = ['matte_black'],
    nodeName = '',
    onClick = undefined,
    onMeshReady = undefined,
    position: { x: px = 0, y: py = 0, z: pz = 0 },
    rotation: { x: rx = 0, y: ry = 0, z: rz = 0 },
    rotationSpeed = 0.5,
    scale = 1,
    url = '',
    slug = '',
  } = props

  const _scratchSizeRef = useRef<Vector3>(new Vector3(0, 0, 0))

  const camera: Camera | OrthographicCamera | PerspectiveCamera = useThree((state) => state.camera)
  const { nodes } = useGLTF(url)
  const mesh = nodes?.[nodeName] as Mesh | null
  const geometry = mesh?.geometry as BufferGeometry | null

  const meshRef = useRef<Mesh | null>(null)

  const positionModeRef = useRef<string | null>(null)
  const rotationModeRef = useRef<string | null>(null)

  const scaleRef = useRef<Vector3>(new Vector3(0, 0, 0))
  const animatePositionRef = useRef<Vector3>(new Vector3(px, py, pz))
  const defaultPositionRef = useRef<Vector3>(new Vector3(px, py, pz))

  const animateRotationRef = useRef<Euler>(new Euler(rx, ry, rz))
  const defaultRotationRef = useRef<Euler>(new Euler(rx, ry, rz))

  const animateMaterialRef = useRef<MeshPhysicalMaterial>(new MeshPhysicalMaterial({ ...physicalMaterialConfig }))
  const targetMaterialRef = useRef<MeshPhysicalMaterial | null>(null)
  const targetMaterialIDRef = useRef<string | null>(null)

  const materialReadyRef = useRef<boolean>(false)

  useLayoutEffect(() => {
    if (geometry && meshRef.current) meshRef.current.userData.slug = slug
  }, [geometry, slug])

  useLayoutEffect(() => {
    if (geometry && meshRef.current) {
      defaultPositionRef.current.set(px, py, pz)
      meshRef.current.position.copy(defaultPositionRef.current)
    }
  }, [geometry, px, py, pz])

  useLayoutEffect(() => {
    if (meshRef.current && geometry) {
      if (meshRef.current?.geometry && meshRef.current.geometry.boundingBox) {
        meshRef.current.geometry.computeBoundingBox()
        meshRef.current.geometry.boundingBox.getSize(_scratchSizeRef.current)
        if (camera instanceof PerspectiveCamera) {
          fitToPerspectiveCameraFrustum(
            camera,
            _scratchSizeRef.current,
            scaleRef.current,
            meshRef.current,
            scale,
            true,
            0.08,
            CAMERA_OFFSET_DISTANCE_Z
          )
        }
      }
    }
  }, [camera, geometry, scale])

  useEffect(() => {
    if (!meshRef.current || !geometry) return
    if (typeof onMeshReady === 'function') onMeshReady(meshRef.current)
  }, [geometry, onMeshReady])

  useLayoutEffect(() => {
    const material: MeshPhysicalMaterial = animateMaterialRef.current
    if (meshRef.current) meshRef.current.material = animateMaterialRef.current
    return () => material.dispose()
  }, [])

  function updateRotationAnimation(
    rotationMode: string,
    current: Euler,
    target: Euler,
    defaultRotation: Euler,
    manualOffset: Transform3,
    speed: number,
    smoothTime: number,
    frameDelta: number,
  ): void {
    if (!current) return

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
  }

  function updatePositionAnimation(
    positionMode: string,
    xOffset: number = 0,
    yOffset: number = 0,
    zOffset: number = 0,
    smoothTime: number,
    frameDelta: number,
  ): void {
    if (!meshRef.current) return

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
  }

  useFrame(({ camera: cam }, delta) => {
    if (!meshRef.current || !nodeName?.length) return

    const clampedDelta: number = Math.min(delta, 0.08)
    const materialStore: MaterialStoreState = useMaterial.getState()
    const texturesReady: boolean = materialStore.texturesInitialized?.length > 0
    const { focusedSlug, autoRotationActive, focusedMaterialID, deltaRotation } = useSelection.getState()
    const isFocused: boolean = focusedSlug !== null && focusedSlug === slug
    const selectedMaterialID: string = isFocused && focusedMaterialID?.length ? focusedMaterialID : defaultMaterialID
    const shouldMaterialPropertiesAnimate: boolean = materialIDs.length > 1

    const rotationMode = getRotationMode(isFocused, autoRotationActive)
    const targetRotation = rotationMode === ROTATION_CONTROL_MODE.IDLE ? defaultRotationRef.current : animateRotationRef.current

    if (cam instanceof PerspectiveCamera) {
      fitToPerspectiveCameraFrustum(
        cam,
        _scratchSizeRef.current,
        scaleRef.current,
        meshRef.current,
        scale,
        false,
        clampedDelta,
        CAMERA_OFFSET_DISTANCE_Z
      )
    }

    updatePositionAnimation(
      (isFocused ? POSITION_CONTROL_MODE.ENABLED : POSITION_CONTROL_MODE.DISABLED),
      0,
      0,
      FOCUS_MODE_Z_OFFSET,
      1.15,
      clampedDelta
    )

    updateRotationAnimation(
      rotationMode,
      meshRef.current.rotation,
      targetRotation,
      defaultRotationRef.current,
      deltaRotation,
      rotationSpeed,
      (rotationMode === ROTATION_CONTROL_MODE.IDLE ? 1.5 : 1),
      clampedDelta
    )

    if (!texturesReady) return
    // one-shot
    if (!materialReadyRef.current) {
      const variants = useMaterial.getState().getSelectedMaterials(materialIDs)
      const defaultMaterial: MeshPhysicalMaterial | MeshStandardMaterial | null = variants[defaultMaterialID]

      if (defaultMaterial !== null && defaultMaterial instanceof MeshPhysicalMaterial) {
        animateMaterialRef.current.copy(defaultMaterial)
        animateMaterialRef.current.needsUpdate = true
        targetMaterialIDRef.current = defaultMaterialID
        targetMaterialRef.current = defaultMaterial
        materialReadyRef.current = true
      }
      return
    }

    if (selectedMaterialID !== targetMaterialIDRef.current) {
      const targetMaterial: MeshPhysicalMaterial | MeshStandardMaterial | null = materialStore.getSelectedMaterials(materialIDs)[selectedMaterialID]

      if (targetMaterial instanceof MeshPhysicalMaterial) {
        targetMaterialIDRef.current = selectedMaterialID
        targetMaterialRef.current = targetMaterial
      }
    }

    if (shouldMaterialPropertiesAnimate && targetMaterialRef.current) {
      easeMaterialProperties(animateMaterialRef.current, targetMaterialRef.current, 0.3, clampedDelta)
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