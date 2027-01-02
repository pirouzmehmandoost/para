'use client'

import { Suspense, useLayoutEffect, useMemo } from 'react'
import { usePathname } from 'next/navigation'
import { Cache, ColorManagement, PCFShadowMap } from 'three'
import { Canvas } from '@react-three/fiber'
import { Environment, useEnvironment, useGLTF } from '@react-three/drei'
import type { Project } from '../../../../types/project'
import useProjectStore from '@stores/projectStore'
import cameraConfig from '@constants/cameraConfig'
import sceneConfig from '@constants/sceneConfig'
import BasicFallback from '@ui/skeletons/BasicFallback'
import SceneErrorBoundary from '@ui/errors/SceneErrorBoundary'
import SceneComposer from '../scenes/SceneComposer'
import TextureInitializer from '../textures/TextureInitializer'
import terrainConfig from '@constants/terrainConfig'

ColorManagement.enabled = true
Cache.enabled = true

const { NEAR: near, FAR: far, FOV: fov, INITIAL_POSITION } = cameraConfig
const { BACKGROUND_COLOR, ENVIRONMENT_HDR_URL, ENVIRONMENT_INTENSITY, FOG_FAR, FOG_NEAR } = sceneConfig

if (typeof window !== 'undefined') useEnvironment.preload({ files: ENVIRONMENT_HDR_URL })

interface RenderMode {
  frameLoop: 'always' | 'demand'
  pointerEvents: 'pointer-events-auto' | 'pointer-events-none'
}

interface RootCanvasProps {
  projects: Project[]
}

export const RootCanvas = ({ projects = [] satisfies Project[] }: RootCanvasProps) => {
  const pathname = usePathname()

  const renderMode: RenderMode = useMemo(() => {
    const check: boolean = pathname === '/' || pathname.startsWith('/projects/')
    return check
      ? { frameLoop: 'always', pointerEvents: 'pointer-events-auto' }
      : { frameLoop: 'demand', pointerEvents: 'pointer-events-none' }
  }, [pathname])

  useLayoutEffect(() => {
    const checkProjectsProp: boolean = projects !== null && projects.length > 0
    const stored: Project[] | null = useProjectStore.getState().projects
    const checkProjectStore: boolean = stored === null || stored.length === 0

    if (checkProjectsProp && checkProjectStore) {
      useProjectStore.getState().setProjects(projects)
    }
  }, [projects])

  useLayoutEffect(() => {
    if (terrainConfig.url.length > 0 && terrainConfig.url.endsWith('.glb')) {
      useGLTF.preload(terrainConfig.url)
    }

    const checkProjectsProp: boolean = projects !== null && projects.length > 0
    if (!checkProjectsProp) return

    for (const { sceneData: { url = '' } = {} } of projects) {
      if (url.length > 0 && url.endsWith('.glb')) useGLTF.preload(url)
    }
  }, [projects])

  return (
    <div className={`relative flex grow flex-row w-full h-full min-h-1/2 select-none touch-none ${renderMode.pointerEvents}`}>
      <SceneErrorBoundary>
        <Suspense fallback={<BasicFallback />}>
          <Canvas
            camera={{ near, far, fov, position: [INITIAL_POSITION[0], INITIAL_POSITION[1], INITIAL_POSITION[2]] }}
            dpr={[1, 1.5]}
            fallback={<div>WebGL Not Supported!</div>}
            frameloop={renderMode.frameLoop}
            orthographic={false}
            shadows={{ enabled: true, autoUpdate: true, type: PCFShadowMap }}
          >
            <color
              args={[BACKGROUND_COLOR]}
              attach='background'
            />
            <fog
              args={[BACKGROUND_COLOR, FOG_NEAR, FOG_FAR]}
              attach='fog'
            />
            <directionalLight
              // castShadow
              color={'#FFFFFF'}
              intensity={1}
              position={[0, 120, 90]}
            // shadow-mapSize={[1024, 1024]}
            // shadow-normalBias={0.1}
            // shadow-radius={6}
            >
              {/* <orthographicCamera
              attach='shadow-camera'
              args={[-200, 200, 200, -200, 0.1, 800]}
            /> */}
            </directionalLight>
            <Environment
              environmentIntensity={ENVIRONMENT_INTENSITY}
              files={ENVIRONMENT_HDR_URL}
            />
            <Suspense fallback={null}>
              <TextureInitializer />
            </Suspense>
            <Suspense fallback={null}>
              <SceneComposer />
            </Suspense>
          </Canvas>
        </Suspense>
      </SceneErrorBoundary>
    </div>
  )
}

export default RootCanvas