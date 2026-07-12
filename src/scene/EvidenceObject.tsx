import { Edges, RoundedBox } from '@react-three/drei'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import type { EvidenceContent, EvidenceNode, Vec3 } from '../types'
import { EvidenceFace } from './EvidenceFace'
import { Pin } from './Pin'

type EvidenceObjectProps = {
  node: EvidenceNode
  selected: boolean
  hovered: boolean
  connectSource: boolean
  mode: 'select' | 'pan' | 'connect' | 'lasso'
  onSelect: (id: string, additive: boolean) => void
  onHover: (id: string | null) => void
  onMoveStart: (id: string) => void
  onMove: (id: string, position: Vec3) => void
  onMoveEnd: (id: string, position: Vec3, startPosition: Vec3) => void
  onPin: (nodeId: string, pinId: string) => void
}

const dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.38)
const pointerPoint = new THREE.Vector3()

export function EvidenceObject({
  node,
  selected,
  hovered,
  connectSource,
  mode,
  onSelect,
  onHover,
  onMoveStart,
  onMove,
  onMoveEnd,
  onPin,
}: EvidenceObjectProps) {
  const groupRef = useRef<THREE.Group>(null)
  const dragging = useRef(false)
  const dragOffset = useRef(new THREE.Vector3())
  const dragTarget = useRef(new THREE.Vector3(...node.position))
  const currentPosition = useRef(new THREE.Vector3(...node.position))
  const velocity = useRef(new THREE.Vector3())
  const dragStart = useRef<Vec3>([...node.position])
  const lastTarget = useRef(new THREE.Vector3(...node.position))
  const controls = useThree((state) => state.controls) as { enabled?: boolean } | null

  useEffect(() => {
    if (dragging.current) return
    dragTarget.current.set(...node.position)
    if (currentPosition.current.distanceToSquared(dragTarget.current) > 5) {
      currentPosition.current.copy(dragTarget.current)
      velocity.current.set(0, 0, 0)
    }
  }, [node.position])

  useFrame((_, delta) => {
    const group = groupRef.current
    if (!group) return
    const dt = Math.min(delta, 0.04)
    const target = dragTarget.current
    const current = currentPosition.current

    if (dragging.current) {
      const spring = target.clone().sub(current).multiplyScalar(58 * dt)
      velocity.current.add(spring).multiplyScalar(Math.exp(-11 * dt))
      current.addScaledVector(velocity.current, dt * 8.2)
      current.x = THREE.MathUtils.clamp(current.x, -7.65 + node.dimensions.width / 2, 7.65 - node.dimensions.width / 2)
      current.y = THREE.MathUtils.clamp(current.y, -4.25 + node.dimensions.height / 2, 4.25 - node.dimensions.height / 2)
      onMove(node.id, [current.x, current.y, node.position[2]])
    } else {
      const speed = velocity.current.length()
      if (speed > 0.006) {
        current.addScaledVector(velocity.current, dt * 1.15)
        velocity.current.multiplyScalar(Math.exp(-7.8 * dt))
        current.x = THREE.MathUtils.clamp(current.x, -7.65 + node.dimensions.width / 2, 7.65 - node.dimensions.width / 2)
        current.y = THREE.MathUtils.clamp(current.y, -4.25 + node.dimensions.height / 2, 4.25 - node.dimensions.height / 2)
        onMove(node.id, [current.x, current.y, node.position[2]])
      } else {
        current.x = THREE.MathUtils.damp(current.x, node.position[0], 16, dt)
        current.y = THREE.MathUtils.damp(current.y, node.position[1], 16, dt)
      }
    }

    const lift = dragging.current ? 0.2 : hovered ? 0.105 : selected ? 0.065 : 0
    group.position.set(current.x, current.y, THREE.MathUtils.damp(group.position.z, node.position[2] + lift, 13, dt))
    const lean = THREE.MathUtils.clamp(velocity.current.x * -0.012, -0.075, 0.075)
    group.rotation.z = THREE.MathUtils.damp(group.rotation.z, node.rotation[2] + lean, 11, dt)
    group.rotation.x = THREE.MathUtils.damp(group.rotation.x, node.rotation[0] + (hovered ? -0.015 : 0), 10, dt)
    const scaleTarget = dragging.current ? node.scale * 1.025 : hovered ? node.scale * 1.012 : node.scale
    const nextScale = THREE.MathUtils.damp(group.scale.x, scaleTarget, 12, dt)
    group.scale.setScalar(nextScale)
  })

  const handlePointerDown = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation()
    if (mode === 'pan' || mode === 'lasso') return
    onSelect(node.id, event.shiftKey)
    if (mode !== 'select' || node.locked) return
    dragging.current = true
    onMoveStart(node.id)
    dragStart.current = [...node.position]
    currentPosition.current.set(...node.position)
    dragTarget.current.set(...node.position)
    lastTarget.current.set(...node.position)
    velocity.current.set(0, 0, 0)
    dragPlane.constant = -node.position[2]
    if (event.ray.intersectPlane(dragPlane, pointerPoint)) {
      dragOffset.current.copy(pointerPoint).sub(currentPosition.current)
    }
    ;(event.target as HTMLElement).setPointerCapture?.(event.pointerId)
    if (controls && 'enabled' in controls) controls.enabled = false
  }

  const handlePointerMove = (event: ThreeEvent<PointerEvent>) => {
    if (!dragging.current) return
    event.stopPropagation()
    if (!event.ray.intersectPlane(dragPlane, pointerPoint)) return
    const next = pointerPoint.clone().sub(dragOffset.current)
    next.z = node.position[2]
    const impulse = next.clone().sub(lastTarget.current)
    velocity.current.lerp(impulse.multiplyScalar(18), 0.42)
    lastTarget.current.copy(next)
    dragTarget.current.copy(next)
  }

  const handlePointerUp = (event: ThreeEvent<PointerEvent>) => {
    if (!dragging.current) return
    event.stopPropagation()
    dragging.current = false
    ;(event.target as HTMLElement).releasePointerCapture?.(event.pointerId)
    if (controls && 'enabled' in controls) controls.enabled = true
    const position: Vec3 = [currentPosition.current.x, currentPosition.current.y, node.position[2]]
    onMoveEnd(node.id, position, dragStart.current)
  }

  const paperColor = node.visual.paperColor || '#d1c6b0'
  const baseRoughness = Math.max(0.45, node.visual.roughness)
  return (
    <group
      ref={groupRef}
      position={node.position}
      rotation={node.rotation}
      scale={node.scale}
      visible={!node.hidden}
      name={`evidence-${node.id}`}
    >
      <RoundedBox
        args={[node.dimensions.width, node.dimensions.height, Math.max(0.045, node.dimensions.depth)]}
        radius={Math.min(0.08, node.visual.cornerRadius)}
        smoothness={4}
        castShadow
        receiveShadow
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerOver={(event) => {
          event.stopPropagation()
          onHover(node.id)
          document.body.style.cursor = mode === 'select' ? 'grab' : 'crosshair'
        }}
        onPointerOut={() => {
          onHover(null)
          document.body.style.cursor = 'default'
        }}
      >
        <meshPhysicalMaterial
          color={paperColor}
          roughness={baseRoughness}
          metalness={node.visual.metalness}
          clearcoat={node.visual.paper === 'photographic' ? 0.48 : 0.04}
          clearcoatRoughness={0.34}
          emissive={selected ? '#5b130f' : connectSource ? '#7a211a' : '#000000'}
          emissiveIntensity={selected || connectSource ? 0.22 : 0}
          envMapIntensity={node.visual.paper === 'photographic' ? 0.75 : 0.34}
        />
        {(selected || connectSource) && (
          <Edges
            scale={1.018}
            threshold={18}
            color={connectSource ? '#ff776d' : '#d8453c'}
          />
        )}
      </RoundedBox>

      <EvidenceFace node={node} />

      {node.pins.map((pin) => (
        <group key={pin.id} position={pin.position}>
          <Pin
            color={pinColor(pin.color)}
            active={connectSource || (mode === 'connect' && hovered)}
            onPointerDown={(rawEvent) => {
              const event = rawEvent as ThreeEvent<PointerEvent>
              event.stopPropagation()
              onPin(node.id, pin.id)
            }}
          />
        </group>
      ))}
    </group>
  )
}

function EvidenceContentView({ node, style }: { node: EvidenceNode; style: React.CSSProperties }) {
  const content = node.content
  const common = { style, 'aria-hidden': true }

  switch (content.kind) {
    case 'photograph':
      return (
        <div className="evidence-html evidence-photo" {...common}>
          <img src={content.imageUrl || '/evidence/warehouse-rain-night.png'} alt="" draggable={false} />
          <div className="photo-caption">{content.caption || node.title}</div>
        </div>
      )
    case 'person':
      return (
        <div className="evidence-html evidence-suspect" {...common}>
          <div className="suspect-photo">
            {content.portraitUrl ? (
              <img src={content.portraitUrl} alt="" draggable={false} />
            ) : (
              <div className="suspect-placeholder">{initials(content.fullName)}</div>
            )}
          </div>
          <div className="suspect-name">{content.fullName}</div>
          <div className="suspect-label">{content.role.replaceAll('-', ' ')}</div>
        </div>
      )
    case 'sticky-note':
      return (
        <div className="evidence-html evidence-sticky" {...common}>
          <div className="handwritten">{content.text}</div>
        </div>
      )
    case 'note':
      return (
        <div className="evidence-html evidence-note" {...common}>
          {content.title && <div className="document-kicker">{content.title}</div>}
          <div className="handwritten">{content.body}</div>
        </div>
      )
    case 'newspaper':
      return (
        <div className="evidence-html evidence-newspaper" {...common}>
          <div className="paper-masthead">{content.publication}</div>
          <div className="paper-headline">{content.headline}</div>
          <div className="paper-columns">{content.body} {content.body}</div>
        </div>
      )
    case 'document':
      return (
        <div className="evidence-html evidence-document" {...common}>
          <div className="document-kicker">{content.documentType} · case file</div>
          <h3 className="document-title">{node.title}</h3>
          <p className="document-copy">{content.body}</p>
          <div className="document-rule" />
          <p className="document-copy">Filed {node.metadata.createdAt.slice(0, 10)} · {content.pageCount || 1} page</p>
        </div>
      )
    case 'location':
    case 'map':
    case 'floor-plan':
      return <MapEvidence node={node} content={content} style={style} />
    case 'fingerprint':
      return (
        <div className="evidence-html evidence-fingerprint" {...common}>
          <div className="fingerprint-art" />
          <div className="fingerprint-code">{content.comparisonId || 'PRINT / 04-17B'}</div>
        </div>
      )
    case 'physical-evidence':
      return (
        <div className="evidence-html evidence-evidence" {...common}>
          <div className="evidence-bag">
            <strong>EVIDENCE / {content.bagNumber || 'UNSEALED'}</strong>
            TYPE&nbsp;&nbsp; {content.category.toUpperCase()}<br />
            DESC&nbsp;&nbsp; {content.description}<br />
            LAB&nbsp;&nbsp;&nbsp; {content.laboratory || 'PENDING'}
          </div>
        </div>
      )
    case 'license-plate':
      return (
        <div className="evidence-html evidence-document" {...common}>
          <div className="document-kicker">{content.jurisdiction}</div>
          <h3 className="document-title">{content.plate}</h3>
          <p className="document-copy">{content.vehicle || 'Vehicle pending identification'}</p>
        </div>
      )
    default:
      return <FallbackEvidence node={node} content={content} style={style} />
  }
}

function MapEvidence({
  node,
  content,
  style,
}: {
  node: EvidenceNode
  content: Extract<EvidenceContent, { kind: 'location' | 'map' | 'floor-plan' }>
  style: React.CSSProperties
}) {
  const label = content.kind === 'location' ? content.address : content.kind === 'map' ? content.area : content.building
  return (
    <div className="evidence-html evidence-map" style={style} aria-hidden>
      <div className="map-grid"><div className="map-ring" /></div>
      <div className="location-label">{label || node.title}</div>
    </div>
  )
}

function FallbackEvidence({ node, style }: { node: EvidenceNode; content: EvidenceContent; style: React.CSSProperties }) {
  return (
    <div className="evidence-html evidence-document" style={style} aria-hidden>
      <div className="document-kicker">{node.type}</div>
      <h3 className="document-title">{node.title}</h3>
      <p className="document-copy">{node.subtitle}</p>
    </div>
  )
}

function pinColor(color: string) {
  const colors: Record<string, string> = {
    red: '#a91f1c',
    blue: '#294e78',
    yellow: '#b78b2a',
    black: '#191817',
    white: '#d9d5cc',
    brass: '#8d632e',
  }
  return colors[color] || colors.red
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
}
