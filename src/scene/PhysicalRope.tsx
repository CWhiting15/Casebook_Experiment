import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

import { RopeSolver, type RopePoint } from '../engine/RopeSolver'

export interface PhysicalRopeProps {
  id: string
  start: RopePoint
  end: RopePoint
  color?: THREE.ColorRepresentation
  selected?: boolean
  active?: boolean
  removing?: boolean
  onRemoved?: (id: string) => void
}

const PARTICLE_COUNT = 56
const RADIAL_SEGMENTS = 10
const ROPE_RADIUS = 0.021
const TWO_PI = Math.PI * 2
const DEFAULT_YARN = '#a51f25'

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value))

const smoothstep = (edge0: number, edge1: number, value: number): number => {
  const t = clamp01((value - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}

const hashString = (value: string): number => {
  let hash = 2166136261
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0) / 4294967295
}

const hashFloat = (value: number): number => {
  const sine = Math.sin(value * 12.9898 + 78.233) * 43758.5453
  return sine - Math.floor(sine)
}

/**
 * A continuously deforming, indexed tube. This intentionally does not use
 * LineGeometry or a chain of cylinders: every render vertex is rebuilt around
 * a parallel-transport frame along the Verlet centerline.
 */
class ProceduralRopeGeometry extends THREE.BufferGeometry {
  private readonly ringCount: number
  private readonly radialSegments: number
  private readonly radius: number
  private readonly seed: number

  private readonly positionData: Float32Array
  private readonly normalData: Float32Array
  private readonly tangentData: Float32Array
  private readonly fiberData: Float32Array
  private readonly frameTangents: Float32Array
  private readonly frameNormals: Float32Array
  private readonly frameBinormals: Float32Array

  public constructor(ringCount: number, radialSegments: number, radius: number, seed: number) {
    super()
    this.ringCount = ringCount
    this.radialSegments = radialSegments
    this.radius = radius
    this.seed = seed

    const verticesPerRing = radialSegments + 1
    const vertexCount = ringCount * verticesPerRing
    this.positionData = new Float32Array(vertexCount * 3)
    this.normalData = new Float32Array(vertexCount * 3)
    this.tangentData = new Float32Array(vertexCount * 3)
    this.fiberData = new Float32Array(vertexCount)
    this.frameTangents = new Float32Array(ringCount * 3)
    this.frameNormals = new Float32Array(ringCount * 3)
    this.frameBinormals = new Float32Array(ringCount * 3)

    const uvData = new Float32Array(vertexCount * 2)
    const indexData = new Uint16Array((ringCount - 1) * radialSegments * 6)

    for (let ring = 0; ring < ringCount; ring += 1) {
      for (let side = 0; side <= radialSegments; side += 1) {
        const vertex = ring * verticesPerRing + side
        uvData[vertex * 2] = ring / (ringCount - 1)
        uvData[vertex * 2 + 1] = side / radialSegments
        this.fiberData[vertex] = hashFloat(vertex * 1.731 + seed * 91.7) * 2 - 1
      }
    }

    let cursor = 0
    for (let ring = 0; ring < ringCount - 1; ring += 1) {
      const currentRing = ring * verticesPerRing
      const nextRing = (ring + 1) * verticesPerRing
      for (let side = 0; side < radialSegments; side += 1) {
        const a = currentRing + side
        const b = nextRing + side
        const c = nextRing + side + 1
        const d = currentRing + side + 1
        indexData[cursor] = a
        indexData[cursor + 1] = b
        indexData[cursor + 2] = d
        indexData[cursor + 3] = b
        indexData[cursor + 4] = c
        indexData[cursor + 5] = d
        cursor += 6
      }
    }

    const positionAttribute = new THREE.BufferAttribute(this.positionData, 3)
    const normalAttribute = new THREE.BufferAttribute(this.normalData, 3)
    const tangentAttribute = new THREE.BufferAttribute(this.tangentData, 3)
    positionAttribute.setUsage(THREE.DynamicDrawUsage)
    normalAttribute.setUsage(THREE.DynamicDrawUsage)
    tangentAttribute.setUsage(THREE.DynamicDrawUsage)

    this.setAttribute('position', positionAttribute)
    this.setAttribute('normal', normalAttribute)
    this.setAttribute('uv', new THREE.BufferAttribute(uvData, 2))
    this.setAttribute('aFiber', new THREE.BufferAttribute(this.fiberData, 1))
    this.setAttribute('aTangent', tangentAttribute)
    this.setIndex(new THREE.BufferAttribute(indexData, 1))
    this.setDrawRange(0, 0)
  }

  public updateCenterline(centerline: Float32Array): void {
    if (centerline.length < this.ringCount * 3) return

    this.buildFrames(centerline)
    const verticesPerRing = this.radialSegments + 1

    for (let ring = 0; ring < this.ringCount; ring += 1) {
      const center = ring * 3
      const centerX = centerline[center]
      const centerY = centerline[center + 1]
      const centerZ = centerline[center + 2]
      const normalX = this.frameNormals[center]
      const normalY = this.frameNormals[center + 1]
      const normalZ = this.frameNormals[center + 2]
      const binormalX = this.frameBinormals[center]
      const binormalY = this.frameBinormals[center + 1]
      const binormalZ = this.frameBinormals[center + 2]
      const tangentX = this.frameTangents[center]
      const tangentY = this.frameTangents[center + 1]
      const tangentZ = this.frameTangents[center + 2]
      const longitudinal = ring / (this.ringCount - 1)
      const endTaper = 0.925 + Math.sin(longitudinal * Math.PI) * 0.075
      const ringVariation = Math.sin(ring * 1.731 + this.seed * 19.1) * 0.052

      for (let side = 0; side <= this.radialSegments; side += 1) {
        const angle = (side / this.radialSegments) * TWO_PI
        const cosine = Math.cos(angle)
        const sine = Math.sin(angle)
        const vertex = ring * verticesPerRing + side
        const attribute = vertex * 3
        const radialVariation = Math.sin(angle * 3 + ring * 0.419 + this.seed * 7.3) * 0.025
        const looseFiber = this.fiberData[vertex] * 0.018
        const localRadius =
          this.radius * endTaper * (1 + ringVariation + radialVariation + looseFiber)
        const offsetX = normalX * cosine + binormalX * sine
        const offsetY = normalY * cosine + binormalY * sine
        const offsetZ = normalZ * cosine + binormalZ * sine

        this.positionData[attribute] = centerX + offsetX * localRadius
        this.positionData[attribute + 1] = centerY + offsetY * localRadius
        this.positionData[attribute + 2] = centerZ + offsetZ * localRadius
        this.normalData[attribute] = offsetX
        this.normalData[attribute + 1] = offsetY
        this.normalData[attribute + 2] = offsetZ
        this.tangentData[attribute] = tangentX
        this.tangentData[attribute + 1] = tangentY
        this.tangentData[attribute + 2] = tangentZ
      }
    }

    this.getAttribute('position').needsUpdate = true
    this.getAttribute('normal').needsUpdate = true
    this.getAttribute('aTangent').needsUpdate = true
  }

  /** Limits both the beauty and shadow pass to the revealed portion. */
  public setReveal(factor: number): void {
    const segmentCount = this.ringCount - 1
    const visibleSegments = Math.ceil(clamp01(factor) * segmentCount)
    this.setDrawRange(0, visibleSegments * this.radialSegments * 6)
  }

  private buildFrames(centerline: Float32Array): void {
    for (let ring = 0; ring < this.ringCount; ring += 1) {
      const previousRing = Math.max(0, ring - 1)
      const nextRing = Math.min(this.ringCount - 1, ring + 1)
      const previous = previousRing * 3
      const next = nextRing * 3
      let tangentX = centerline[next] - centerline[previous]
      let tangentY = centerline[next + 1] - centerline[previous + 1]
      let tangentZ = centerline[next + 2] - centerline[previous + 2]
      const tangentLength = Math.sqrt(
        tangentX * tangentX + tangentY * tangentY + tangentZ * tangentZ,
      )

      if (tangentLength > 1e-7) {
        tangentX /= tangentLength
        tangentY /= tangentLength
        tangentZ /= tangentLength
      } else if (ring > 0) {
        tangentX = this.frameTangents[(ring - 1) * 3]
        tangentY = this.frameTangents[(ring - 1) * 3 + 1]
        tangentZ = this.frameTangents[(ring - 1) * 3 + 2]
      } else {
        tangentX = 1
        tangentY = 0
        tangentZ = 0
      }

      const frame = ring * 3
      this.frameTangents[frame] = tangentX
      this.frameTangents[frame + 1] = tangentY
      this.frameTangents[frame + 2] = tangentZ

      let normalX: number
      let normalY: number
      let normalZ: number

      if (ring === 0) {
        // Prefer the board normal, falling back to world-up for a depthwise rope.
        const referenceX = 0
        const referenceY = Math.abs(tangentZ) > 0.86 ? 1 : 0
        const referenceZ = Math.abs(tangentZ) > 0.86 ? 0 : 1
        const projection =
          referenceX * tangentX + referenceY * tangentY + referenceZ * tangentZ
        normalX = referenceX - tangentX * projection
        normalY = referenceY - tangentY * projection
        normalZ = referenceZ - tangentZ * projection
      } else {
        const prior = frame - 3
        const priorX = this.frameNormals[prior]
        const priorY = this.frameNormals[prior + 1]
        const priorZ = this.frameNormals[prior + 2]
        const projection = priorX * tangentX + priorY * tangentY + priorZ * tangentZ
        normalX = priorX - tangentX * projection
        normalY = priorY - tangentY * projection
        normalZ = priorZ - tangentZ * projection
      }

      let normalLength = Math.sqrt(normalX * normalX + normalY * normalY + normalZ * normalZ)
      if (normalLength < 1e-7) {
        normalX = -tangentY
        normalY = tangentX
        normalZ = 0
        normalLength = Math.sqrt(normalX * normalX + normalY * normalY)
        if (normalLength < 1e-7) {
          normalX = 1
          normalY = 0
          normalZ = 0
          normalLength = 1
        }
      }
      normalX /= normalLength
      normalY /= normalLength
      normalZ /= normalLength

      let binormalX = tangentY * normalZ - tangentZ * normalY
      let binormalY = tangentZ * normalX - tangentX * normalZ
      let binormalZ = tangentX * normalY - tangentY * normalX
      const binormalLength = Math.max(
        1e-7,
        Math.sqrt(
          binormalX * binormalX + binormalY * binormalY + binormalZ * binormalZ,
        ),
      )
      binormalX /= binormalLength
      binormalY /= binormalLength
      binormalZ /= binormalLength

      this.frameNormals[frame] = normalX
      this.frameNormals[frame + 1] = normalY
      this.frameNormals[frame + 2] = normalZ
      this.frameBinormals[frame] = binormalX
      this.frameBinormals[frame + 1] = binormalY
      this.frameBinormals[frame + 2] = binormalZ
    }
  }
}

const yarnVertexShader = /* glsl */ `
  precision highp float;

  attribute float aFiber;
  attribute vec3 aTangent;

  uniform vec3 uLightDirection;

  varying vec2 vRopeUv;
  varying float vFiber;
  varying vec3 vViewNormal;
  varying vec3 vViewTangent;
  varying vec3 vViewPosition;
  varying vec3 vViewLight;

  void main() {
    vRopeUv = uv;
    vFiber = aFiber;
    vViewNormal = normalize(normalMatrix * normal);
    vViewTangent = normalize(normalMatrix * aTangent);
    vViewLight = normalize(mat3(viewMatrix) * uLightDirection);

    vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
    vViewPosition = -viewPosition.xyz;
    gl_Position = projectionMatrix * viewPosition;
  }
`

const yarnFragmentShader = /* glsl */ `
  precision highp float;

  uniform vec3 uColor;
  uniform float uTime;
  uniform float uGrow;
  uniform float uOpacity;
  uniform float uSelected;
  uniform float uActive;
  uniform float uSeed;

  varying vec2 vRopeUv;
  varying float vFiber;
  varying vec3 vViewNormal;
  varying vec3 vViewTangent;
  varying vec3 vViewPosition;
  varying vec3 vViewLight;

  float hash21(vec2 point) {
    point = fract(point * vec2(123.34, 456.21));
    point += dot(point, point + 45.32);
    return fract(point.x * point.y);
  }

  float valueNoise(vec2 point) {
    vec2 cell = floor(point);
    vec2 local = fract(point);
    local = local * local * (3.0 - 2.0 * local);
    float a = hash21(cell);
    float b = hash21(cell + vec2(1.0, 0.0));
    float c = hash21(cell + vec2(0.0, 1.0));
    float d = hash21(cell + vec2(1.0, 1.0));
    return mix(mix(a, b, local.x), mix(c, d, local.x), local.y);
  }

  float fiberNoise(vec2 point) {
    float value = valueNoise(point) * 0.57;
    value += valueNoise(point * 2.07 + 17.1) * 0.29;
    value += valueNoise(point * 4.13 + 41.7) * 0.14;
    return value;
  }

  void main() {
    float tipNoise = (fiberNoise(vec2(vRopeUv.y * 11.0, uSeed * 23.0)) - 0.5) * 0.006;
    if (vRopeUv.x > uGrow + tipNoise || uOpacity < 0.002) discard;

    vec3 normal = normalize(vViewNormal);
    vec3 tangent = normalize(vViewTangent);
    vec3 viewDirection = normalize(vViewPosition);
    vec3 lightDirection = normalize(vViewLight);
    vec3 halfDirection = normalize(viewDirection + lightDirection);

    float wrapDiffuse = clamp((dot(normal, lightDirection) + 0.34) / 1.34, 0.0, 1.0);
    float facing = clamp(dot(normal, viewDirection), 0.0, 1.0);
    float rim = pow(1.0 - facing, 3.25);

    float twist = 0.5 + 0.5 * sin(
      vRopeUv.x * 760.0 + vRopeUv.y * 18.8496 + uSeed * 31.0 + vFiber * 1.7
    );
    float longitudinalFiber = fiberNoise(
      vec2(vRopeUv.x * 680.0 + uSeed * 13.0, vRopeUv.y * 42.0)
    );
    float microFiber = mix(longitudinalFiber, twist, 0.38);

    // Yarn's directional sheen peaks perpendicular to the fiber direction.
    float tangentHalf = dot(tangent, halfDirection);
    float anisotropicLobe = pow(
      max(0.0, 1.0 - tangentHalf * tangentHalf),
      mix(13.0, 25.0, microFiber)
    );
    float fineSpecular = pow(max(dot(normal, halfDirection), 0.0), 34.0);
    float sheen = (anisotropicLobe * 0.23 + fineSpecular * 0.15) * wrapDiffuse;

    float roughnessVariation = mix(0.82, 1.1, microFiber);
    vec3 shadowTint = uColor * vec3(0.43, 0.31, 0.29);
    vec3 litTint = uColor * vec3(1.08, 0.94, 0.9);
    vec3 color = mix(shadowTint, litTint, wrapDiffuse) * roughnessVariation;
    color += vec3(1.0, 0.62, 0.48) * sheen;
    color += uColor * rim * (0.07 + microFiber * 0.045);

    float selectionPulse = 0.86 + sin(uTime * 2.7 + uSeed * 6.2831) * 0.14;
    color += vec3(0.55, 0.075, 0.045) * uSelected * selectionPulse * (0.16 + rim * 0.2);
    color += vec3(0.24, 0.035, 0.02) * uActive * (0.07 + fineSpecular * 0.12);

    // Irregular alpha at grazing angles suggests loose micro-fibers without a
    // costly second fuzz shell. The core remains fully opaque.
    float fuzz = clamp(rim * (microFiber - 0.34) * 0.13, 0.0, 0.055);
    float alpha = uOpacity * (1.0 - fuzz);
    gl_FragColor = vec4(color, alpha);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

const createYarnMaterial = (seed: number): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    name: 'Physical evidence yarn',
    uniforms: {
      uColor: { value: new THREE.Color(DEFAULT_YARN) },
      uTime: { value: 0 },
      uGrow: { value: 0 },
      uOpacity: { value: 0 },
      uSelected: { value: 0 },
      uActive: { value: 0 },
      uSeed: { value: seed },
      // Direction from the rope toward the warm desk lamp.
      uLightDirection: { value: new THREE.Vector3(-0.42, 0.72, 0.68).normalize() },
    },
    vertexShader: yarnVertexShader,
    fragmentShader: yarnFragmentShader,
    transparent: true,
    depthTest: true,
    depthWrite: true,
    side: THREE.FrontSide,
    toneMapped: true,
  })

/**
 * The scene-level physical evidence string. Its start/end props can be fed
 * directly from moving pin world positions; all lag and whip is internal.
 */
export function PhysicalRope({
  id,
  start,
  end,
  color = DEFAULT_YARN,
  selected = false,
  active = false,
  removing = false,
  onRemoved,
}: PhysicalRopeProps) {
  const seed = useMemo(() => hashString(id), [id])
  const solverRecord = useRef<{ id: string; solver: RopeSolver } | null>(null)
  if (solverRecord.current === null || solverRecord.current.id !== id) {
    solverRecord.current = {
      id,
      solver: new RopeSolver(start, end, {
        particleCount: PARTICLE_COUNT,
        constraintIterations: 8,
        damping: 0.986,
        slack: 1.075,
        seed,
      }),
    }
  }
  const solver = solverRecord.current.solver

  const geometry = useMemo(
    () => new ProceduralRopeGeometry(PARTICLE_COUNT, RADIAL_SEGMENTS, ROPE_RADIUS, seed),
    [seed],
  )
  const material = useMemo(() => createYarnMaterial(seed), [seed])
  const lastGeometryVersion = useRef(-1)
  const selectedVisual = useRef(0)
  const activeVisual = useRef(0)
  const removalNotified = useRef(false)
  const onRemovedRef = useRef(onRemoved)

  useEffect(() => {
    onRemovedRef.current = onRemoved
  }, [onRemoved])

  useEffect(() => {
    material.uniforms.uColor.value.set(color)
  }, [color, material])

  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material],
  )

  useFrame((state, delta) => {
    solver.setRemoving(removing)
    solver.setActive(active)
    solver.setEndpoints(start, end)
    solver.advance(delta)

    if (solver.version !== lastGeometryVersion.current) {
      geometry.updateCenterline(solver.positions)
      lastGeometryVersion.current = solver.version
    }

    const grow = solver.growFactor
    geometry.setReveal(grow)
    selectedVisual.current +=
      ((selected ? 1 : 0) - selectedVisual.current) * (1 - Math.exp(-delta * 11))
    activeVisual.current +=
      ((active ? 1 : 0) - activeVisual.current) * (1 - Math.exp(-delta * 14))

    material.uniforms.uTime.value = state.clock.elapsedTime
    material.uniforms.uGrow.value = grow
    material.uniforms.uOpacity.value = removing
      ? smoothstep(0.025, 0.72, grow)
      : smoothstep(0, 0.08, grow)
    material.uniforms.uSelected.value = selectedVisual.current
    material.uniforms.uActive.value = activeVisual.current

    if (!removing) {
      removalNotified.current = false
    } else if (grow <= 0.012 && !removalNotified.current) {
      removalNotified.current = true
      onRemovedRef.current?.(id)
    }
  })

  return (
    <mesh
      name={`physical-rope-${id}`}
      geometry={geometry}
      material={material}
      castShadow
      receiveShadow
      frustumCulled={false}
      renderOrder={8}
      userData={{ evidenceRopeId: id, kind: 'physical-evidence-rope' }}
    />
  )
}
