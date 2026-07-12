import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'

export function Pin({
  color = '#9d1f1d',
  active = false,
  onPointerDown,
}: {
  color?: string
  active?: boolean
  onPointerDown?: (event: unknown) => void
}) {
  const headRef = useRef<THREE.Mesh>(null)

  useFrame((state) => {
    if (!headRef.current) return
    const pulse = active ? 1.04 + Math.sin(state.clock.elapsedTime * 4.2) * 0.06 : 1
    headRef.current.scale.setScalar(pulse)
  })

  return (
    <group onPointerDown={onPointerDown}>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.01]} castShadow>
        <cylinderGeometry args={[0.018, 0.026, 0.38, 12]} />
        <meshStandardMaterial color="#a79b87" metalness={0.88} roughness={0.22} />
      </mesh>
      <mesh ref={headRef} position={[0, 0, 0.22]} castShadow>
        <sphereGeometry args={[0.125, 24, 18]} />
        <meshPhysicalMaterial
          color={color}
          roughness={0.23}
          metalness={0.18}
          clearcoat={0.72}
          clearcoatRoughness={0.16}
          emissive={active ? color : '#000000'}
          emissiveIntensity={active ? 0.3 : 0}
        />
      </mesh>
      <mesh position={[-0.035, 0.045, 0.32]}>
        <sphereGeometry args={[0.026, 12, 8]} />
        <meshBasicMaterial color="#fff3d8" transparent opacity={0.66} />
      </mesh>
    </group>
  )
}
