import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'

export function Dust({ count = 220 }: { count?: number }) {
  const pointsRef = useRef<THREE.Points>(null)
  const { positions, speeds } = useMemo(() => {
    const positions = new Float32Array(count * 3)
    const speeds = new Float32Array(count)
    for (let index = 0; index < count; index += 1) {
      positions[index * 3] = (Math.random() - 0.5) * 21
      positions[index * 3 + 1] = (Math.random() - 0.5) * 12
      positions[index * 3 + 2] = 0.5 + Math.random() * 5
      speeds[index] = 0.04 + Math.random() * 0.08
    }
    return { positions, speeds }
  }, [count])

  useFrame((state, delta) => {
    const points = pointsRef.current
    if (!points) return
    const array = points.geometry.attributes.position.array as Float32Array
    for (let index = 0; index < count; index += 1) {
      array[index * 3 + 1] += speeds[index] * delta
      array[index * 3] += Math.sin(state.clock.elapsedTime * 0.12 + index) * delta * 0.008
      if (array[index * 3 + 1] > 6) array[index * 3 + 1] = -6
    }
    points.geometry.attributes.position.needsUpdate = true
    points.rotation.z = Math.sin(state.clock.elapsedTime * 0.05) * 0.008
  })

  return (
    <points ref={pointsRef} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#e7c393" size={0.018} transparent opacity={0.34} depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
  )
}
