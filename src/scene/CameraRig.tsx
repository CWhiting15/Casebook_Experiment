import { MapControls } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { MOUSE, TOUCH } from 'three'
import type { MapControls as MapControlsImpl } from 'three-stdlib'
import { useBoardStore } from '../store/useBoardStore'

export function CameraRig({ controlsRef }: { controlsRef?: React.RefObject<MapControlsImpl | null> }) {
  const internalRef = useRef<MapControlsImpl>(null)
  const camera = useThree((state) => state.camera)
  const mode = useBoardStore((state) => state.mode)
  const ref = controlsRef ?? internalRef

  useEffect(() => {
    camera.lookAt(0, 0, 0)
  }, [camera])

  useEffect(() => {
    const handleCamera = (event: Event) => {
      const controls = ref.current
      if (!controls) return
      const action = (event as CustomEvent<'in' | 'out' | 'reset'>).detail
      if (action === 'reset') {
        camera.position.set(0.65, 0.35, 25.8)
        controls.target.set(0, 0, 0)
      } else {
        const offset = camera.position.clone().sub(controls.target)
        const multiplier = action === 'in' ? 0.86 : 1.16
        offset.multiplyScalar(multiplier)
        const distance = THREE.MathUtils.clamp(offset.length(), 12, 36)
        offset.setLength(distance)
        camera.position.copy(controls.target).add(offset)
      }
      controls.update()
    }
    window.addEventListener('casebook:camera', handleCamera)
    return () => window.removeEventListener('casebook:camera', handleCamera)
  }, [camera, ref])

  return (
    <MapControls
      ref={ref}
      makeDefault
      enabled={mode !== 'lasso'}
      enableRotate={false}
      enableDamping
      dampingFactor={0.075}
      zoomSpeed={0.65}
      panSpeed={0.7}
      screenSpacePanning
      minDistance={12}
      maxDistance={36}
      mouseButtons={{ LEFT: MOUSE.PAN, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.PAN }}
      touches={{ ONE: TOUCH.PAN, TWO: TOUCH.DOLLY_PAN }}
    />
  )
}
