import { Bloom, EffectComposer, Noise, Vignette } from '@react-three/postprocessing'
import { BlendFunction } from 'postprocessing'

export function PostEffects() {
  return (
    <EffectComposer multisampling={4} enableNormalPass={false}>
      <Bloom luminanceThreshold={1.02} luminanceSmoothing={0.42} intensity={0.28} mipmapBlur />
      <Noise blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.06} />
      <Vignette offset={0.18} darkness={0.72} eskil={false} />
    </EffectComposer>
  )
}
