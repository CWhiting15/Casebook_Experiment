import { RoundedBox } from '@react-three/drei'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { createCorkBumpTexture, createCorkTexture, createWoodTexture, disposeTextures } from './materials'

const frameMaterial = {
  color: '#3b1b0d',
  roughness: 0.58,
  metalness: 0.03,
}

export function CorkBoard() {
  const textures = useMemo(() => {
    const cork = createCorkTexture()
    const corkBump = createCorkBumpTexture()
    const wood = createWoodTexture()
    return { cork, corkBump, wood }
  }, [])

  useEffect(() => () => disposeTextures(Object.values(textures)), [textures])

  return (
    <group name="case-board" position={[0, 0, -0.12]}>
      <RoundedBox args={[17.5, 10.4, 0.58]} radius={0.24} smoothness={5} position={[0, 0, -0.35]} castShadow receiveShadow>
        <meshStandardMaterial {...frameMaterial} map={textures.wood} envMapIntensity={0.55} />
      </RoundedBox>

      <RoundedBox args={[16.35, 9.25, 0.25]} radius={0.11} smoothness={4} position={[0, 0, -0.005]} receiveShadow>
        <meshStandardMaterial
          map={textures.cork}
          bumpMap={textures.corkBump}
          bumpScale={0.055}
          roughness={0.92}
          color="#d7bea4"
          envMapIntensity={0.18}
        />
      </RoundedBox>

      <FrameRail position={[0, 4.88, 0.12]} size={[17.25, 0.72, 0.62]} map={textures.wood} />
      <FrameRail position={[0, -4.88, 0.12]} size={[17.25, 0.72, 0.62]} map={textures.wood} />
      <FrameRail position={[-8.26, 0, 0.12]} size={[0.72, 9.75, 0.62]} map={textures.wood} />
      <FrameRail position={[8.26, 0, 0.12]} size={[0.72, 9.75, 0.62]} map={textures.wood} />

      <mesh position={[0, -5.24, -0.54]} receiveShadow>
        <boxGeometry args={[18.2, 0.15, 0.8]} />
        <meshStandardMaterial color="#130a06" roughness={0.8} />
      </mesh>
    </group>
  )
}

function FrameRail({ position, size, map }: { position: [number, number, number]; size: [number, number, number]; map: THREE.Texture }) {
  return (
    <RoundedBox args={size} radius={0.13} smoothness={5} position={position} castShadow receiveShadow>
      <meshStandardMaterial {...frameMaterial} map={map} envMapIntensity={0.75} />
    </RoundedBox>
  )
}
