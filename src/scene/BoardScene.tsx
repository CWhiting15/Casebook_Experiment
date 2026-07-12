import { Edges } from '@react-three/drei'
import { Canvas, type ThreeEvent } from '@react-three/fiber'
import gsap from 'gsap'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { useBoardStore } from '../store/useBoardStore'
import type { EvidenceConnection, EvidenceNode, Vec3 } from '../types'
import { CameraRig } from './CameraRig'
import { CorkBoard } from './CorkBoard'
import { Dust } from './Dust'
import { EvidenceObject } from './EvidenceObject'
import { Lighting } from './Lighting'
import { PhysicalRope } from './PhysicalRope'

export function BoardScene() {
  return (
    <div className="canvas-shell" data-testid="board-canvas">
      <Canvas
        shadows
        dpr={[1, 1.65]}
        camera={{ fov: 29, position: [0.65, 0.35, 25.8], near: 0.1, far: 110 }}
        gl={{ antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false }}
        onCreated={({ gl, scene }) => {
          gl.shadowMap.enabled = true
          gl.shadowMap.type = THREE.PCFShadowMap
          gl.outputColorSpace = THREE.SRGBColorSpace
          gl.toneMapping = THREE.ACESFilmicToneMapping
          gl.toneMappingExposure = 1.02
          scene.background = new THREE.Color('#050504')
        }}
        onPointerMissed={() => useBoardStore.getState().clearSelection()}
      >
        <Suspense fallback={null}>
          <Lighting />
          <CameraRig />
          <CaseBoardWorld />
          <Dust />
        </Suspense>
      </Canvas>
    </div>
  )
}

function CaseBoardWorld() {
  const worldRef = useRef<THREE.Group>(null)
  const nodes = useBoardStore((state) => state.nodes)
  const connections = useBoardStore((state) => state.connections)
  const selectedNodeIds = useBoardStore((state) => state.selectedNodeIds)
  const hoveredNodeId = useBoardStore((state) => state.hoveredNodeId)
  const mode = useBoardStore((state) => state.mode)
  const connectionDraft = useBoardStore((state) => state.connectionDraft)
  const lasso = useBoardStore((state) => state.lasso)
  const selectNode = useBoardStore((state) => state.selectNode)
  const setHoveredNode = useBoardStore((state) => state.setHoveredNode)
  const moveNode = useBoardStore((state) => state.moveNode)
  const handlePinClick = useBoardStore((state) => state.handlePinClick)
  const beginTransaction = useBoardStore((state) => state.beginTransaction)
  const commitTransaction = useBoardStore((state) => state.commitTransaction)
  const removeConnection = useBoardStore((state) => state.removeConnection)
  const startLasso = useBoardStore((state) => state.startLasso)
  const updateLasso = useBoardStore((state) => state.updateLasso)
  const finishLasso = useBoardStore((state) => state.finishLasso)
  const [removingIds, setRemovingIds] = useState<Set<string>>(() => new Set())

  useEffect(() => {
    const world = worldRef.current
    if (!world) return
    gsap.fromTo(
      world.scale,
      { x: 0.92, y: 0.92, z: 0.92 },
      { x: 1, y: 1, z: 1, duration: 1.45, ease: 'expo.out', delay: 0.08 },
    )
    gsap.fromTo(world.rotation, { x: 0.055, y: -0.075, z: -0.01 }, { x: 0.012, y: -0.026, z: 0, duration: 1.8, ease: 'power3.out' })
  }, [])

  useEffect(() => {
    const requestRemoval = (event: Event) => {
      const id = (event as CustomEvent<string>).detail
      if (!connections.some((connection) => connection.id === id)) return
      setRemovingIds((current) => new Set(current).add(id))
    }
    window.addEventListener('casebook:remove-connection', requestRemoval)
    return () => window.removeEventListener('casebook:remove-connection', requestRemoval)
  }, [connections])

  const nodeMap = useMemo(() => new Map(nodes.map((node) => [node.id, node])), [nodes])
  const selectedSet = useMemo(() => new Set(selectedNodeIds), [selectedNodeIds])

  return (
    <group ref={worldRef} rotation={[0.012, -0.026, 0]}>
      <CorkBoard />

      <group name="evidence-strings">
        {connections.map((connection) => {
          const endpoints = connectionEndpoints(connection, nodeMap)
          if (!endpoints) return null
          const related = selectedSet.has(connection.sourceNodeId) || selectedSet.has(connection.targetNodeId)
          const active = hoveredNodeId === connection.sourceNodeId || hoveredNodeId === connection.targetNodeId
          return (
            <PhysicalRope
              key={connection.id}
              id={connection.id}
              start={endpoints.start}
              end={endpoints.end}
              color={connection.appearance.color}
              selected={related}
              active={active}
              removing={removingIds.has(connection.id)}
              onRemoved={(id) => {
                removeConnection(id)
                setRemovingIds((current) => {
                  const next = new Set(current)
                  next.delete(id)
                  return next
                })
              }}
            />
          )
        })}
      </group>

      <group name="evidence-items">
        {nodes.map((node) => (
          <EvidenceObject
            key={node.id}
            node={node}
            selected={selectedSet.has(node.id)}
            hovered={hoveredNodeId === node.id}
            connectSource={connectionDraft?.sourceNodeId === node.id}
            mode={mode}
            onSelect={(id, additive) => selectNode(id, additive ? { additive: true, toggle: true } : {})}
            onHover={setHoveredNode}
            onMoveStart={beginTransaction}
            onMove={(id, position) => moveNode(id, position, { recordHistory: false })}
            onMoveEnd={(id, position) => {
              moveNode(id, position, { recordHistory: false })
              commitTransaction()
            }}
            onPin={(nodeId, pinId) => handlePinClick(nodeId, pinId)}
          />
        ))}
      </group>

      {mode === 'lasso' && (
        <mesh
          position={[0, 0, 0.74]}
          onPointerDown={(event) => {
            event.stopPropagation()
            const point = worldRef.current?.worldToLocal(event.point.clone()) ?? event.point
            startLasso([point.x, point.y])
            ;(event.target as HTMLElement).setPointerCapture?.(event.pointerId)
          }}
          onPointerMove={(event) => {
            if (!lasso) return
            event.stopPropagation()
            const point = worldRef.current?.worldToLocal(event.point.clone()) ?? event.point
            updateLasso([point.x, point.y])
          }}
          onPointerUp={(event: ThreeEvent<PointerEvent>) => {
            if (!lasso) return
            event.stopPropagation()
            const point = worldRef.current?.worldToLocal(event.point.clone()) ?? event.point
            const minX = Math.min(lasso.start[0], point.x)
            const maxX = Math.max(lasso.start[0], point.x)
            const minY = Math.min(lasso.start[1], point.y)
            const maxY = Math.max(lasso.start[1], point.y)
            finishLasso(nodes.filter((node) => node.position[0] >= minX && node.position[0] <= maxX && node.position[1] >= minY && node.position[1] <= maxY).map((node) => node.id), { additive: event.shiftKey })
            ;(event.target as HTMLElement).releasePointerCapture?.(event.pointerId)
          }}
        >
          <planeGeometry args={[16.2, 9.2]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}

      {lasso && <LassoMarquee start={lasso.start} current={lasso.current} />}
    </group>
  )
}

function LassoMarquee({ start, current }: { start: [number, number]; current: [number, number] }) {
  const width = Math.max(0.015, Math.abs(current[0] - start[0]))
  const height = Math.max(0.015, Math.abs(current[1] - start[1]))
  return (
    <mesh position={[(start[0] + current[0]) / 2, (start[1] + current[1]) / 2, 0.79]} scale={[width, height, 1]} renderOrder={20}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial color="#d94a42" transparent opacity={0.08} depthTest={false} depthWrite={false} />
      <Edges scale={1} color="#e05b53" />
    </mesh>
  )
}

function connectionEndpoints(
  connection: EvidenceConnection,
  nodeMap: Map<string, EvidenceNode>,
): { start: Vec3; end: Vec3 } | null {
  const source = nodeMap.get(connection.sourceNodeId)
  const target = nodeMap.get(connection.targetNodeId)
  if (!source || !target) return null
  const sourcePin = source.pins.find((pin) => pin.id === connection.sourcePinId) ?? source.pins[0]
  const targetPin = target.pins.find((pin) => pin.id === connection.targetPinId) ?? target.pins[0]
  if (!sourcePin || !targetPin) return null
  return {
    start: addPinPosition(source, sourcePin.position),
    end: addPinPosition(target, targetPin.position),
  }
}

function addPinPosition(node: EvidenceNode, local: Vec3): Vec3 {
  const x = local[0] * node.scale
  const y = local[1] * node.scale
  const cos = Math.cos(node.rotation[2])
  const sin = Math.sin(node.rotation[2])
  return [
    node.position[0] + x * cos - y * sin,
    node.position[1] + x * sin + y * cos,
    node.position[2] + local[2] + 0.22,
  ]
}
