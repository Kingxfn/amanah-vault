export interface HeroSceneHandle {
  dispose: () => void
  setActive: (active: boolean) => void
}

export interface HeroSceneOptions {
  reducedMotion: boolean
  lowPower: boolean
}
