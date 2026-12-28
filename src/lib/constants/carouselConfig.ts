import type { Transform3 } from '../../types/transform3'

interface CarouselConfig {
  AUTO_DWELL_SECONDS: number // Dwell time for Carousel automatic cycling.
  MANUAL_DWELL_SECONDS: number // Dwell time for manual cycling. how long Carousel will dwell after a swipe gesture moves it.
  SWIPE_DELAY_MS: number // Latency period between calculating swipe gestures.
  SWIPE_DELTA_DISTANCE: number // Min distance between pointerDown and pointerUp in NDC.
  SWIPE_DELTA_TIME_MS: number // max time duration for a swipe gesture (max time delta between pointerp and pointerdown.
  DEFAULT_POSITION: Transform3 //| Vector3 | [x: number, y: number, z: number] 
  OFFSET_POSITION: Transform3 //| Vector3 | [x: number, y: number, z: number]
  CAMERA_FORWARD: Transform3 //| Euler | [x: number, y: number, z: number]
  AIM_LOCK_DISTANCE: number
  AIM_START_DISTANCE: number
  TRAVEL_SPEED: number
}

const carouselConfig: CarouselConfig = {
  AUTO_DWELL_SECONDS: 12,
  MANUAL_DWELL_SECONDS: 15,
  SWIPE_DELAY_MS: 200,
  SWIPE_DELTA_DISTANCE: 0.2,
  SWIPE_DELTA_TIME_MS: 600,
  OFFSET_POSITION: { x: 0, y: 0, z: 180 } satisfies Transform3,
  CAMERA_FORWARD: { x: 0, y: 0, z: -1 } satisfies Transform3,
  DEFAULT_POSITION: { x: 0, y: 50, z: 180 } satisfies Transform3,
  AIM_LOCK_DISTANCE: 100,
  AIM_START_DISTANCE: 400,
  TRAVEL_SPEED: 1,
}

export default carouselConfig