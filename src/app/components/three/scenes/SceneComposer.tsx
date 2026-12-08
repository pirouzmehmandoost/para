'use client'

import { startTransition, useCallback, useLayoutEffect, useEffect, useMemo, useRef } from 'react'
import { Object3D } from 'three'
import type { ThreeEvent } from '@react-three/fiber'
import { useThree } from '@react-three/fiber'
import type { Transform3 } from '../../../../types/transform3'
import type { Predicate } from '@stores/targetRegistryStore'
import useTargetRegistry from '@stores/targetRegistryStore'
import useProjectStore from '@stores/projectStore'
import useSelection from '@stores/selectionStore'
import Carousel from '../rigs/Carousel'
import ProjectMesh from '../meshes/ProjectMesh'
import TerrainGrid from '../instancedMeshes/TerrainGrid'

// Commented out for now:
// For testing purposes, I create a simple capsule mesh and attach it to the scene.
// I used it to debug and validate the following functionality:
// 1 - TargetRegistry: when the capsule is added to the scene, a childAdded event fires on the capsule's parent, TargetRegistry should register it as a target.
// 2 - CarouselRig: CarouselRig should position relative to the capsule.
// To run the test:
// 1 - Uncomment lines 26-31 below.
// 2 - Uncomment the .add('testmesh') line inside targetKeys
// 3 - Uncomment the testing effect on lines 95-105.
// 4 - Uncomment lines 20-42 and line 75 in In projectStore.ts.

// const testMesh = new CapsuleGeometry(10, 20, 4, 8, 1)
// const material = new MeshBasicMaterial({ color: 0x00ff00 })
// const capsule = new Mesh(testMesh, material)
// capsule.position.set(-50, 90, 0)
// capsule.name = "testmesh"
// capsule.userData.slug = 'testmesh'

const carouselSwipeDelay: number = 200
const carouselOffsetPosition: Transform3 = { x: 0, y: 0, z: 180 }
const carouselForward: Transform3 = { x: 0, y: 0, z: -1 }
const carouselDefaultPosition: Transform3 = { x: 0, y: 50, z: 180 }

const gridPosition: Transform3 = { x: 0, y: 0, z: -80 }
const gridRotation: Transform3 = { x: Math.PI / 2.5, y: 0, z: 0 }
const terrainFileUrl = 'https://5aihfmsahakbuihc.public.blob.vercel-storage.com/meshes/terrain_2.glb'
const terrainNodeName = 'terrain_2_low_poly'
const terrainMaterialID = 'terrain'

const SceneComposer = () => {
  const set = useThree((state) => state.set)
  const get = useThree((state) => state.get)
  const scene = useThree((state) => state.scene)
  const projects = useProjectStore((state) => state.projects)

  const lastSwipeTimeRef = useRef<number>(0)

  const targetKeys = useMemo((): Set<string> =>
    new Set(projects?.map((p) => p.sceneData.nodeName))//.add('testmesh')
    , [projects])

  const targetFilter = useMemo((): Predicate => (obj: Object3D) => targetKeys.has(obj.name), [targetKeys])

  const handlePointerMissed = useCallback((): void => {
    startTransition(() => { useSelection.getState().reset() })
  }, [])

  const handleClick = useCallback((e: ThreeEvent<MouseEvent>): void => {
    e.stopPropagation()
    if (Date.now() - lastSwipeTimeRef.current < carouselSwipeDelay) return

    const slug: string | null = e.object.userData?.slug || null
    if (!slug || useSelection.getState().focusedSlug === slug) return

    const project = useProjectStore.getState().getProjectBySlug(slug)
    if (!project) return

    startTransition(() => {
      useSelection.getState().setFocused(project.sceneData.defaultMaterialID, slug)
    })
  }, [])

  const onSwipe = useCallback((): void => {
    lastSwipeTimeRef.current = Date.now()
    startTransition(() => { useSelection.getState().reset() })
  }, [])

  useLayoutEffect(() => {
    useTargetRegistry.getState().initialize(scene, targetFilter)
    return () => useTargetRegistry.getState().reset()
  }, [scene, targetFilter])

  useEffect(() => {
    const prev = get().onPointerMissed
    set({ onPointerMissed: handlePointerMissed })

    return () => set({ onPointerMissed: prev })
  }, [set, get, handlePointerMissed])

  // This testing effect attaches the capsule as a child of the 'gerd' mesh. 
  // useEffect(() => {
  //   if (!scene || !projects) return
  //     const parentMesh = scene.getObjectByProperty('name', 'gerd')
  //     const id = setTimeout(() => {
  //       if (parentMesh) parentMesh.attach(capsule)
  //       else console.error('Could not find one or both meshes in the scene.')
  //     }, 5000)
  //   return () => { clearTimeout(id)}
  // }, [scene, projects])

  return (
    <>
      {projects && (
        projects.map(({
          UIData: { slug },
          sceneData: {
            url, nodeName, defaultMaterialID, materialIDs, position, rotation, rotationSpeed, scale
          },
        }) => {
          return (
            <ProjectMesh
              key={slug}
              defaultMaterialID={defaultMaterialID}
              materialIDs={materialIDs}
              nodeName={nodeName}
              onClick={handleClick}
              position={position}
              rotation={rotation}
              rotationSpeed={rotationSpeed}
              scale={scale}
              slug={slug}
              url={url}
            />
          )
        })
      )}
      <TerrainGrid
        url={terrainFileUrl}
        nodeName={terrainNodeName}
        materialID={terrainMaterialID}
        rotation={gridRotation}
        position={gridPosition}
        rows={3}
        columns={3}
        rowSpacing={0.989}
        columnSpacing={1}
        scaleFactor={8.5}
      />
      <Carousel
        defaultPosition={carouselDefaultPosition}
        forward={carouselForward}
        offsetPosition={carouselOffsetPosition}
        onSwipe={onSwipe}
        autoDwellTime={12}
        manualDwellTime={15}
        swipeDistanceThreshold={0.2}
        swipeTimeThreshold={600}
        lookAtThresholdNear={100}
        lookAtThresholdFar={400}
      />
    </>
  )
}

export default SceneComposer
