import { Environment, Lightformer } from '@react-three/drei'

export function Lighting() {
  return (
    <>
      <ambientLight intensity={0.68} color="#8d9499" />
      <hemisphereLight args={['#c6d1d8', '#241107', 0.44]} />
      <directionalLight position={[-4, 8, 10]} intensity={0.9} color="#ffe0bd" castShadow />
      <spotLight
        position={[-6.5, 7.5, 9]}
        target-position={[-1, 0, 0]}
        angle={0.62}
        penumbra={0.92}
        decay={1.25}
        intensity={58}
        color="#ffd0a1"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.00012}
      />
      <spotLight position={[7, 2, 7]} angle={0.52} penumbra={1} decay={1.3} intensity={28} color="#728fac" />
      <pointLight position={[-7.5, -4.5, 5]} intensity={1.8} decay={1.4} color="#b84925" />

      <Environment resolution={128}>
        <Lightformer form="rect" intensity={2.5} color="#ffd3a2" position={[-4, 5, 6]} scale={[7, 2, 1]} rotation={[0, 0.25, 0]} />
        <Lightformer form="rect" intensity={1.4} color="#8db0ce" position={[7, 1, 4]} scale={[3, 6, 1]} rotation={[0, -0.5, 0]} />
        <Lightformer form="ring" intensity={0.5} color="#8d2b1f" position={[-2, -5, 2]} scale={2.5} />
      </Environment>
    </>
  )
}
