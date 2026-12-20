# Para


<!-- This doc is OLD, disregard it completely.  -->
[Para](https://para-pi.vercel.app/) is a full-stack Next.js app deployed that renders an interactive `Three.js` scene full of fashion accessories that I've designed and 3D printed as a hobby.

---

## Tech Stack

| Scope | Dependencies |
|-------|----------|
| Application Layer | `Next.js App Router` |
| Data Access Layer | `Node.js`, `Drizzle ORM`, `Neon Serverless`, `Vercel Blob` |
| UI | `React`, `Tailwind CSS` |
| 3D Graphics | [Three.js](https://threejs.org/), [React Three Fiber](https://github.com/pmndrs/react-three-fiber), [Drei](https://github.com/pmndrs/drei) |
| Math [Math](https://github.com/pmndrs/maath) v0.1 | 
| Application State | [Zustand](https://github.com/pmndrs/zustand) |

## Hosting

| Provider | Layer |
| Vercel | Full stack deployment and compute resources |
| Neon | Postgres Database |
| Vercel Blob | Object storage (.glb, .ktx2, .hdr) |


---

## Scene Architecture

## Components

The scene is built using core components in [`src/app/components/r3f`](src/app/components/r3f).  

- **Canvases** (`src/app/components/r3f/canvases/`) mount a R3F `<Canvas>`. [`RootCanvas`](src/app/components/r3f/canvases/RootCanvas.tsx) mounts once in the root layout and persists across all client-side navigations. The frameloop toggles between `always` and `demand` based on the Next.js route — active on `/` and `/projects/*`, paused elsewhere — so there is no per-frame GPU work when the scene is not visible.

- **Scene Orchestrators** (`src/app/components/r3f/scenes/`) orchestrate core components in a scene. [`SceneComposer`](src/app/components/r3f/scenes/SceneComposer.tsx) mounts the models, the camera rig, lights, and post-processing. It owns the click and pointer-miss handlers that write to `selectionStore` when a user clicks a mesh or taps empty space. It provides a target filter function to the camera rig so the rig knows which meshes to track. SceneComposer does not contain animation logic or 3D object state.

- **Meshes** (`src/app/components/r3f/meshes/`) load GLTF meshes via drei's `useGLTF`. [`ProjectMesh`](src/app/components/r3f/meshes/ProjectMesh.tsx) optionally animates rotation, position, and material properties, controlled by props (`animateRotation`, `animatePosition`, `animateMaterial`). When material animation is enabled and the user selects a different finish, Model eases scalar material properties per-frame toward the target values stored in the material store and swaps texture slot references. Model also computes viewport-relative scale per-frame so meshes maintain consistent visual size across aspect ratios. See [MaterialStore](#4---materialstore) below.

- **InstancedMeshes** (`src/app/components/r3f/instancedMeshes/`) [`TerrainGrid`](src/app/components/r3f/instancedMeshes/TerrainGrid.tsx) positions instancedMeshes on coordinate plane. and loads a terrain mesh. The .glb file  is files loaded in Para I designed it in Blender using node-based tools I've built. Upon export it is DRACO-compressed and run through meshopt.

- **Camera Rigs** (`src/app/components/r3f/rigs/`) Camera Rigs that control the scene's perspective camera. It supports swipe gesture navigation, automatic and manual controls, pausing, etc.


## Events and Interaction

- [`TargetRegistry.ts`](src/lib/targetRegistry/TargetRegistry.ts): 
  `TargetRegistry` is a framework-agnostic TypeScript class that lets its consumers dynamically track availability of Three.js `Object3D` targets for interactions, and without fucking with the React component tree. It's way to express interactivity before any interactive object enters the scene, and control the conditions while they're in it.

  It listens for Three.js `added`, `removed`, and `childadded` events on the scene graph, maintains a UUID-keyed map of tracked targets, and classifies them as **promoted** (it's the scene graph, available) or **demoted** (registered but unavailable).

  Consumers can register targets in 2 ways, by array or by predicate. They can promote or demote individual targets without touching the scene graph or React state. I thought this would be useful for designing visibility toggles, stopping interactivity during LOD swaps, disabling 3D UI, and so on.

  I wanteed learn how the R3F reconciler and Three.js events both work, so I wrote and event-driven manager class.

---


## Material and Texture Management


- [MaterialStore](src/app/stores/materialStore.js`)

  A Zustand store that lifts ownership of Three.js Textures and Materials to the app state level. Any material receiving a texture map has a parent that reads it from this store via the `useMaterial` hook. Any component that loads a texture uses that hook to load (i.e. [`TextureInitializer`](src/app/components/r3f/textures/TextureInitializer.ts) which is really a hook). 

  Materials are defined once, keyed by ID, and locked after all textures have loaded and map slots are assigned. Stored material's properties are treated as read-only; they are read in order to mutate properties of local instances. Store setters and custom hooks defend against redundant writes.

  Any consumer that eases property values between two materials from this store will never cross a boundary that triggers shader program recompilation, because the store enforces 2 constraints on every material it exposes:

  1. **Scratch DataTextures on every map/texture slot.** Every stored material's `bumpMap`, `map`, `roughnessMap`, and `normalMap` slots are never `null`. Config objects with a tiny `DataTexture` are passed to `MeshPhysicalMaterial`'s parameterized constructor. The renderer's `HAS_*MAP` booleans are always `true`.

  2. **Epsilon floors on zero-crossing properties.** `clearcoat` and `transmission` are floored at `1e-7` — too small to produce visible specular or transmission contribution, but strictly greater than zero. Because every material in the store uses `1e-7` as its floor, easing between any two materials never crosses zero, the setter never bumps `version`, and the shader program cache key never changes.


  The store imports util functions to handle setting the correct color space for textures and so on. See:
  - [materialUtils.ts](src/lib/utils/materialUtils.ts)
  - [textureUtils.ts](src/lib/utils/textureUtils.ts)
  - [validation.ts](src/lib/utils/validation.ts)



- [`TextureInitializer`](src/app/components/r3f/textures/TextureInitializer.ts)
  A wrapper over Drei's `useKT2` and `useTexture` for loading and .ktx2 and standard image format texture maps. It reads a config object from the store which defines texture map URLs for each stored material.

  It generates a key-value pairing to associate each loaded texture to its source URL calls a store setter which accepts it. The setter assigns the textures to the texture maps slots of store-owned materials which are never again set. The store owns a flag which it sets it to signal when all its materials have received their respective texture maps. Afterward any haphazard setter invocation returns early.

  The entire process completes before the first render unless limited internet bandwidth stalls retrieving textures from Blob Storage.

  All textures maps `.ktx2`. I use `ktx-software` to generating them from 2K `.png` texture maps. 
  I use Blender v5.3 to model and UV unwrap meshes, create, bake, and export textures as 2K .png files. Why KTX2? I wanted to learn about GPU Texture compression.


---

## Events and Interaction


Scene interactivity is govered by Three main things: 

1 - [`TargetRegistry.ts`](src/lib/targetRegistry/TargetRegistry.ts): 
`TargetRegistry` is a framework-agnostic TypeScript class that lets its consumers dynamically track availability of Three.js `Object3D` targets for interactions, and without fucking with the React component tree. It provides an event-driven approach.

It listens for Three.js `added`, `removed`, and `childadded` events on the scene graph, maintains a UUID-keyed map of tracked targets, and classifies them as **promoted** (it's the scene graph, available) or **demoted** (registered but unavailable).

Consumers can register targets in 2 ways, by array or by predicate. They can promote or demote individual targets without touching the scene graph or React state. I thought this would be useful for designing visibility toggles, stopping interactivity during LOD swaps, disabling 3D UI, and so on.

I wrote this in order to learn how the R3F reconciler and Three.js events both work. The registry is a way to express interactivity before any interactive object enters the scene and control the conditions while they're in it.


The docs for [`TargetRegistry.md`](src/lib/targetRegistry/TargetRegistry.md) are old, disregard them.

2 - [`Carousel.tsx`](src/app/components/r3f/rigs/Carousel.tsx):

  I'll write more informative details about this rig soon.

  I wanted to build a 3D analogy 2D product carousel web component. It's designed while thinking about the movements of a windowshopper. Your perspective camera moves around your scene facing a resting orientation, and can move toward any target object at any position while easing its quaternion, until it's parked at a new position to look at a new target from it's resting orientation. It cycles between designated "target" objects on a dwell timer that you can configure.
  
  It's responsive to finger swipes on mobile devices and mouse drag gestures on desktop. Swiping right and left move the camera to another target, (with TargetRegistry you can configure the ordering of targets). 
  
  Clicks and taps on any target will move the camera toward it and render informative text until you swipe in any direction or click something else. Swipe or Click empty space to unfocus, or click another target to shift focus to it. I made the escape key also unfocus on desktop.

  Use its props to set:
  - resting orientation (a vector to look down)
  - how long to dwell on targets between swipes
  - how long to dwells when it moves autonomously,
  - how fast it moves
  - distance from targets before starting to pivot
  - distance from which to completely face it. Manipulate pivot speed by fiddling the two distances.
  - default position
  - min swipe distance for a swipe gesture
  - how long to wait before registering the next swipe
  - callback to fire on swipe gestures

  You don't need to register targets to work with Carousel. Props expose a default position Vector which you can provide to move a camera toward when no targets are registered. This way you can control where the camera moves while targets are wrapped in suspense or throw without tearing the scene down. 
  
  You can also configure camera shake  an offset position relative to targets. 

  By default, Carousel dwells for 15 seconds after a swipe gesture and 12 seconds during it's autonomous cycling behavior, where it just moves between targets until you interact with it. If no listened-for events register within 15 seconds of a swipe, it resumes movement in 12 second intervals. It will smoothly position your camera toward the first carousel item no matter where it's currently positioned, or to a default position that you provide with props while targets are in suspense or you have use for TargetRegistry.

  You can control the camera from a callback provided to targets such the mesh `onClick`.




  3- [`SceneComposer`](src/app/components/r3f/scenes/SceneComposer.tsx):
  
  `SceneComposer` declares the callback passed to the `onClick` prop of targets which are all `ProjectMesh`. It Initializes the registry, provides it a reference to the scene and a predicate function, and handles tearing it down. 
  

  Target's don't have to be in the scene to be registered; providing a predicate function to the registry will fire that function on events to pick it up once if ever enters the scene graph.
  
  You can dynamically add, deregister targets, and demote targets as well. Demoted targets remain tracked by the registry but inactive until you promote them. 
  
  You can also use the registry to store the positions of its targets, but it's your responsibility to keep updating it until you deregister the target. Removing a registered object automatally deregisters it.

  The onClick callback triggers text about the target to render, along with a link that navigates you to a project view. Clicking the link triggers Next.js navigation but the scene doesn't change; your route changes, and while at that route Carousel remained focused on the target. I use Next.js parallel routes and interceptors to render a modal over the Canvas. 

  The modal gives you buttons to rotate the targets, pull up technical specs, change its material properties and nagivate back. On desktop you can also press escape to navigate back.  

  Exit `Focused project view` either by clicking the **`⌂`** home button at the bottom left. On desktop, `Escape` also exits `focused project view`.

  Exiting `Focused project view` does not return you to `focus mode`- the carousel resumes automatic cycling behavior after a short post-focus dwell time (shorter than the dwell time for swipe-based navigation).



<!-- 
###- Carousel

(`Carousel`)[src/app/components/r3f/rigs/Carousel.tsx]) is an interactive 3D product carousel. No existing React Three Fiber or drei component provides this behavior — a camera rig that automatically cycles through scene objects, responds to swipe gestures for manual navigation, and repositions the camera to a clicked object.

Carousel computes each target's world-space position every frame using `getAABBCenterFast` (see [getAABBCenterFast](#3---getaabbcenterfast) below) and writes the result back into the registry via `refreshPosition()`. This is what allows the camera to track targets whose world position changes between frames (e.g. a mesh whose parent is animating).

Carousel accesses TargetRegistry through `useTargetRegistry` (`src/app/stores/targetRegistryStore.ts`), which instantiates a global registry within a Zustand store. The ownership arrangement is:

- **SceneComposer:** Initializes registry, handles teardown. Passes a Three.js Scene reference and a predicate function to `initialize()`.
- **Carousel:** Consumer- reads the registry.
- **ProjectModel:** Adds meshes to the scene graph which are registered automatically.


### getAABBCenterFast

`getAABBCenterFast` (`src/lib/utils/positionUtils.ts`) computes the world-space center of an `Object3D`'s axis-aligned bounding box. `Carousel` calls it every frame for the current target to determine where to position the camera. The function is designed to be called at 60-120 fps without CPU allocation overhead **- The design itself is NOT justification for flippantly calling it per-frame in production-** per-frame calls in this app are strictly for showcasing purposes.

Three.js provides `Box3.setFromObject(target)` for bounding box computation. `setFromObject` calls `expandByObject`, which copies the geometry's cached `boundingBox`, then calls `Box3.applyMatrix4(matrixWorld)`. `Box3.applyMatrix4` transforms all 8 corners of the bounding box through the world matrix (8 `Vector3.applyMatrix4` calls), rebuilds the box via `setFromPoints`, then the caller calls `getCenter()` to average `min` and `max`. For objects with children, `expandByObject` recurses into every child.

`getAABBCenterFast` replaces this with a fast path for target objects with no children in the scene graph ("targets that are leaf nodes"). It reads the geometry's cached `boundingBox`, computes its center in local space (`boundingBox.getCenter(out)` — one `addVectors` + `multiplyScalar`), then transforms that single point to world space (`out.applyMatrix4(target.matrixWorld)` — one matrix multiplication). This is 1 matrix multiplication on 1 point versus 8 matrix multiplications on 8 points, with no box reconstruction and no recursive traversal. In this app, all targets are Meshes which are not intermediate parents (they are leaf nodes).

For intermediate parent objects, the function has a recursive traversal path that handles `Mesh`, `InstancedMesh`, `Points`, `Line`, `Light`, and `Camera` node types. `InstancedMesh` bounds are cached in a `WeakMap` keyed by the mesh instance, invalidated when the instance count changes or when the caller explicitly calls `invalidateAABBCache()`. This avoids recomputing the union of all per-instance bounding boxes every frame.

The function writes into a caller-provided `out` `Vector3` and uses static scratch objects for all intermediate work. The `updateMatrices` option lets the caller skip `updateWorldMatrix` if matrices are already current (e.g. after R3F's render pass has already updated them).


## The interaction logic flow

- From the homepage, a user taps or clicks a `ProjectMesh`. A click handler (attached to the canvas via `SceneComposer`) writes identifiers including Object3D `userData` to a Zustand store named `selectionStore.ts` → on the next frame, Carousel reads the store and moves the camera to that target.

- Clicking a mesh writes that target's default material ID to `selectionStore`, so focusing a model does not change its material — only position and rotation animation toggle with focus. Material easing runs when the user selects a different material variant in focused project view: Model reads the focused material ID from `selectionStore` and eases material property values toward the selected store material. UI buttons in focused project view allow animating mesh rotation and switching the material of the focused mesh.

- tapping empty space or clicking `Escape` on a keyboard resets `selectionStore`, susbequently Carousel resumes automatic cycling, dwelling for a moment until it moves the camera toward is next target. All the while the cleared selection eases its vector properties back t default defaults. material, position, and rotation.


## Fonts Used

- [Halibut](https://www.collletttivo.it/typefaces/halibut)

 -->