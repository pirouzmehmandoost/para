interface SceneConfig {
  ENVIRONMENT_HDR_URL: string
  BACKGROUND_COLOR: string | number
  FOG_NEAR: number
  FOG_FAR: number
  ENVIRONMENT_INTENSITY: number
}

const sceneConfig: SceneConfig = {
  ENVIRONMENT_HDR_URL: 'https://5aihfmsahakbuihc.public.blob.vercel-storage.com/images/environments/para_ground_glare_fog.hdr',
  ENVIRONMENT_INTENSITY: 0.4,
  BACKGROUND_COLOR: 0xd4d4d4,
  FOG_NEAR: 180,
  FOG_FAR: 260

}

export default sceneConfig