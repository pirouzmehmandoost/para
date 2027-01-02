'use client'

import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { Euler, Object3D, Quaternion, Vector3 } from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { easing as oldEasing } from 'maath'
import { quat, vec3, remapClamp } from 'math'
import type { Vec3, Quat } from 'math'
import { easing } from 'math/time'
import type { Transform3 } from '../../../../types/transform3'
import type { RegistryEntry } from '@targetRegistry'
import { EPSILON_10e2, EPSILON_10e3, wrapNumber } from '@utils/numberUtils'
import { getAABBCenterFast } from '@utils/positionUtils'
import { set3DTransform } from '@utils/animationUtils'
import { validate3DTransform, validateNumeric } from '@utils/validation'
import useSelection from '@stores/selectionStore'
import useTargetRegistry from '@stores/targetRegistryStore'
import carouselConfig from '@constants/carouselConfig'

const {
  MANUAL_DWELL_SECONDS,
  AUTO_DWELL_SECONDS,
  SWIPE_DELTA_DISTANCE,
  SWIPE_DELTA_TIME_MS,
  DEFAULT_POSITION,
  OFFSET_POSITION,
  CAMERA_FORWARD,
  AIM_LOCK_DISTANCE,
  AIM_START_DISTANCE,
  TRAVEL_SPEED,
} = carouselConfig


const lookAtQuaternion: Quat = quat.create()
const currentQuaternion: Quat = quat.create()
const cameraForward: Vec3 = [CAMERA_FORWARD.x, CAMERA_FORWARD.y, CAMERA_FORWARD.z]
const restVector: Vec3 = [0, 0, 0]
const aimVector: Vec3 = [0, 0, 0]
const restQuat: Quat = quat.create() // orientation when rest (while not pivoting to look at a target),  
const aimQuat: Quat = quat.create() // orientation when locked on target (while looking straight at a target)

const _processNumeric = (value: unknown, fallback: number): number => {
  return validateNumeric(value) && value > 0 ? value : fallback
}

interface PointerData {
  x: number
  y: number
  time: number
}

interface CarouselTestProps {
  defaultPosition?: Vector3 | Transform3 | [x: number, y: number, z: number]
  forwardVector?: Euler | Transform3 | [x: number, y: number, z: number]
  offsetPosition?: Vector3 | Transform3 | [x: number, y: number, z: number]
  onSwipe?: (e: PointerEvent) => void
  autoDwellTime?: number
  manualDwellTime?: number
  swipeDistanceThreshold?: number
  swipeTimeThreshold?: number
  aimLockDistance?: number // The minimum distance from a target where the camera completes its turn toward the target.
  aimStartDistance?: number // The maximum distance from a target where the target begins exerting rotational pull on the camera.
  travelSpeed?: number
}
const Carousel = ({
  defaultPosition,
  forwardVector,
  offsetPosition,
  aimLockDistance,
  aimStartDistance,
  onSwipe = undefined,
  travelSpeed = TRAVEL_SPEED,
  autoDwellTime = AUTO_DWELL_SECONDS,
  manualDwellTime = MANUAL_DWELL_SECONDS,
  swipeDistanceThreshold = SWIPE_DELTA_DISTANCE,
  swipeTimeThreshold = SWIPE_DELTA_TIME_MS
}: CarouselTestProps) => {
  const _scratchCenterRef = useRef<Vector3>(new Vector3())
  const _scratchLookAtRef = useRef<Vector3>(new Vector3())
  const _scratchPositionRef = useRef<Vector3>(new Vector3())
  const defaultPositionRef = useRef<Vector3>(new Vector3())
  const offsetPositionRef = useRef<Vector3>(new Vector3())
  const cameraForwardRef = useRef<Vector3>(new Vector3())

  const lastSampleTargetRef = useRef<Object3D | null>(null)
  const lastSamplePositionRef = useRef<Vector3>(new Vector3())
  const lastSampleQuaternionRef = useRef<Quaternion>(new Quaternion())
  const lastSampleScaleRef = useRef<Vector3>(new Vector3())

  const domElement = useThree((state) => state.gl.domElement)
  const get = useThree((state) => state.get)

  const isCameraForwardSetRef = useRef<boolean>(false)

  const autoDwellTimeRef = useRef<number>(AUTO_DWELL_SECONDS)
  const manualDwellTimeRef = useRef<number>(MANUAL_DWELL_SECONDS)
  const swipeDistanceThresholdRef = useRef<number>(SWIPE_DELTA_DISTANCE)
  const swipeDeltaTimeRef = useRef<number>(SWIPE_DELTA_TIME_MS)

  const activePointerIdRef = useRef<number>(null)
  const pointerStartRef = useRef<PointerData>(null)

  const dwellRemainingRef = useRef<number>(0)
  const phaseRef = useRef<number>(0)
  const targetIndexRef = useRef<number>(0)

  // valid travelSpeed values are wrapped to ensure a nonzero value <= 2
  const smoothTime = useMemo((): number => {
    return validateNumeric(travelSpeed) ? wrapNumber(travelSpeed, EPSILON_10e3, 2) : TRAVEL_SPEED
  }, [travelSpeed])

  // values < 0 are ignored in favor of AIM_LOCK_DISTANCE
  const aimLockDist = useMemo((): number => {
    return _processNumeric(aimLockDistance, AIM_LOCK_DISTANCE)
  }, [aimLockDistance])

  // values <= aimLockDist are ignored in favor of AIM_START_DISTANCE
  const aimStartDist = useMemo((): number => {
    return validateNumeric(aimStartDistance) && aimStartDistance > aimLockDist ? aimStartDistance : AIM_START_DISTANCE
  }, [aimStartDistance, aimLockDist])

  //camera dwell and swipe configuration setting effect
  useLayoutEffect(() => {
    swipeDistanceThresholdRef.current = _processNumeric(swipeDistanceThreshold, SWIPE_DELTA_DISTANCE)
    swipeDeltaTimeRef.current = _processNumeric(swipeTimeThreshold, SWIPE_DELTA_TIME_MS)
    manualDwellTimeRef.current = _processNumeric(manualDwellTime, MANUAL_DWELL_SECONDS)
    autoDwellTimeRef.current = _processNumeric(autoDwellTime, AUTO_DWELL_SECONDS)
    dwellRemainingRef.current = autoDwellTimeRef.current
  }, [autoDwellTime, manualDwellTime, swipeDistanceThreshold, swipeTimeThreshold])

  // camera default/fallback position setting effect
  useLayoutEffect(() => {
    const isValid = validate3DTransform(defaultPosition)
    set3DTransform(isValid ? defaultPosition : DEFAULT_POSITION, defaultPositionRef.current)
  }, [defaultPosition])

  // camera position offsetting setting effect
  useLayoutEffect(() => {
    const isValid: boolean = validate3DTransform(offsetPosition)
    set3DTransform(isValid ? offsetPosition : OFFSET_POSITION, offsetPositionRef.current)
  }, [offsetPosition])

  // camera forward vector setting effect
  useLayoutEffect(() => {
    const cameraForwardVector = validate3DTransform(forwardVector) ? forwardVector : CAMERA_FORWARD
    set3DTransform(cameraForwardVector, cameraForwardRef.current)
    isCameraForwardSetRef.current = false
  }, [forwardVector])

  useEffect(() => {
    if (!domElement) return

    const onPointerDown = (e: PointerEvent): void => {
      if (!e.isPrimary) return

      activePointerIdRef.current = e.pointerId
      domElement.setPointerCapture?.(e.pointerId)
      const size = get().size
      const x: number = (e.offsetX / size.width) * 2 - 1
      const y: number = -(e.offsetY / size.height) * 2 + 1
      pointerStartRef.current = { x: x, y: y, time: Date.now() }
    }

    const finishPointer = (e: PointerEvent): void => {
      if (activePointerIdRef.current !== e.pointerId) return

      domElement.releasePointerCapture?.(e.pointerId)
      activePointerIdRef.current = null
      pointerStartRef.current = null
    }

    const onPointerCancel = (e: PointerEvent): void => finishPointer(e)

    const onPointerUp = (e: PointerEvent): void => {
      const start: PointerData | null = pointerStartRef.current
      if (!start || activePointerIdRef.current !== e.pointerId) return

      const registry = useTargetRegistry.getState().registry
      const positions: readonly Vector3[] = registry?.getPositions() ?? []
      const size = get().size
      const x: number = (e.offsetX / size.width) * 2 - 1
      const y: number = -(e.offsetY / size.height) * 2 + 1
      const deltaX: number = x - start.x
      const deltaY: number = y - start.y
      const deltaTime: number = Date.now() - start.time
      const isSwipe: boolean = (
        Math.abs(deltaX) > Math.abs(deltaY) &&
        Math.abs(deltaX) > swipeDistanceThresholdRef.current &&
        deltaTime < swipeDeltaTimeRef.current
      )

      if (isSwipe) {
        const count = positions.length
        if (count > 0) {
          const step = deltaX > 0 ? 1 : -1
          targetIndexRef.current = (targetIndexRef.current + step + count) % count
          dwellRemainingRef.current = manualDwellTimeRef.current
          onSwipe?.(e)
        }
      }

      finishPointer(e)
    }

    domElement.addEventListener('pointerdown', onPointerDown)
    domElement.addEventListener('pointerup', onPointerUp)
    domElement.addEventListener('pointercancel', onPointerCancel)

    return () => {
      if (activePointerIdRef.current !== null) {
        domElement.releasePointerCapture?.(activePointerIdRef.current)
        activePointerIdRef.current = null
        pointerStartRef.current = null
      }

      domElement.removeEventListener('pointerdown', onPointerDown)
      domElement.removeEventListener('pointerup', onPointerUp)
      domElement.removeEventListener('pointercancel', onPointerCancel)
    }
  }, [domElement, get, onSwipe])

  useFrame(({ camera }, delta) => {
    const clampedDelta: number = Math.min(delta, 0.08)
    phaseRef.current += clampedDelta
    const sine = Math.sin(phaseRef.current)

    const registry = useTargetRegistry.getState().registry
    const positions = registry ? registry.getPositions() : []
    const promoted = registry ? registry.getPromoted() : null

    if (isCameraForwardSetRef.current === false) {
      _scratchLookAtRef.current.set(
        camera.position.x + cameraForwardRef.current.x,
        camera.position.y + cameraForwardRef.current.y,
        camera.position.z + cameraForwardRef.current.z
      )
      camera.lookAt(_scratchLookAtRef.current)
      isCameraForwardSetRef.current = true
    };

    if (!registry || positions.length === 0 || !promoted) {
      _scratchPositionRef.current.set(
        defaultPositionRef.current.x + sine,
        defaultPositionRef.current.y - 2 * sine,
        defaultPositionRef.current.z + sine
      )
      oldEasing.damp3(camera.position, _scratchPositionRef.current, 1, clampedDelta)
      return
    }

    if (targetIndexRef.current >= positions.length || targetIndexRef.current < 0) targetIndexRef.current = 0

    dwellRemainingRef.current -= clampedDelta

    let nextPosition: Vector3 = positions[0]
    let focusedIndex = -1
    const focusedSlug: string | null = useSelection.getState().focusedSlug

    if (focusedSlug !== null) {
      for (const uuid in promoted) {
        if (promoted[uuid].target.userData.slug === focusedSlug) {
          focusedIndex = promoted[uuid].index
          break
        }
      }
    }

    if (focusedIndex >= 0 && positions[focusedIndex]) {
      targetIndexRef.current = focusedIndex
      dwellRemainingRef.current = autoDwellTimeRef.current
    }
    else {
      const currentIndex: number = targetIndexRef.current
      const nextIndex: number = currentIndex >= positions.length - 1 ? 0 : currentIndex + 1

      if (dwellRemainingRef.current <= 0) {
        dwellRemainingRef.current = autoDwellTimeRef.current
        targetIndexRef.current = nextIndex
      }
    }

    let currentEntry: RegistryEntry | undefined
    for (const uuid in promoted) {
      if (promoted[uuid].index === targetIndexRef.current) {
        currentEntry = promoted[uuid]
        break
      }
    }

    if (currentEntry?.target?.isObject3D) {
      // calculate transform deltas
      const target = currentEntry.target
      const targetChanged = lastSampleTargetRef.current !== target
      const positionChanged = lastSamplePositionRef.current.distanceTo(target.position) > 1
      const rotationChanged = lastSampleQuaternionRef.current.angleTo(target.quaternion) > EPSILON_10e2
      const scaleChanged = lastSampleScaleRef.current.distanceTo(target.scale) > EPSILON_10e3
      // If any delta is beyond its threshold, update registry and scratch center position
      // As far as I've tested it's not necessary to throttle calling getAABBCenterFast,
      // but I have not finished testing.
      if (targetChanged || positionChanged || rotationChanged || scaleChanged) {
        getAABBCenterFast(target, _scratchCenterRef.current)
        registry.refreshPosition(targetIndexRef.current, _scratchCenterRef.current)
        lastSampleTargetRef.current = target
        lastSamplePositionRef.current.copy(target.position)
        lastSampleQuaternionRef.current.copy(target.quaternion)
        lastSampleScaleRef.current.copy(target.scale)
      }
      nextPosition = _scratchCenterRef.current
    }
    else nextPosition = positions[targetIndexRef.current] ?? positions[0]

    _scratchPositionRef.current.set(
      nextPosition.x + offsetPositionRef.current.x - sine,
      nextPosition.y + offsetPositionRef.current.y + (sine * -2),
      nextPosition.z + offsetPositionRef.current.z + (sine * 1.1)
    )
    oldEasing.damp3(camera.position, _scratchPositionRef.current, smoothTime, clampedDelta)

    const distanceToNextPosition = camera.position.distanceTo(nextPosition)
    const proximity = remapClamp(distanceToNextPosition, aimStartDist, aimLockDist, 0, 1)
    // The camera looks completely along its resting direction (which is forwardVector) when t1 = 0
    const t1 = easing.sineInOut(proximity)
    const turnTime = 1 - proximity

    restVector[0] = cameraForwardRef.current.x
    restVector[1] = cameraForwardRef.current.y
    restVector[2] = cameraForwardRef.current.z

    vec3.normalize(restVector, restVector)

    aimVector[0] = nextPosition.x - camera.position.x
    aimVector[1] = nextPosition.y - camera.position.y
    aimVector[2] = nextPosition.z - camera.position.z

    vec3.normalize(aimVector, aimVector)
    quat.rotationTo(restQuat, cameraForward, restVector)
    quat.rotationTo(aimQuat, cameraForward, aimVector)
    quat.slerp(lookAtQuaternion, restQuat, aimQuat, t1)

    currentQuaternion[0] = camera.quaternion.x
    currentQuaternion[1] = camera.quaternion.y
    currentQuaternion[2] = camera.quaternion.z
    currentQuaternion[3] = camera.quaternion.w

    const t2 = 1 - Math.exp(-clampedDelta / (turnTime + 1))
    quat.slerp(currentQuaternion, currentQuaternion, lookAtQuaternion, t2)

    camera.quaternion.set(...currentQuaternion)
  })

  return null
}

export default Carousel