/** A serialisable point type used at the scene/physics boundary. */
export type RopePoint = readonly [number, number, number]

export interface RopeSolverOptions {
  /** Rope resolution. Values outside the production range are clamped. */
  particleCount?: number
  /** World-space acceleration applied to every unpinned particle. */
  gravity?: RopePoint
  /** Fraction of implicit velocity retained per 1/90 s simulation step. */
  damping?: number
  /** Position-based constraint passes per fixed step. */
  constraintIterations?: number
  /** Extra rope length relative to the initial distance between its pins. */
  slack?: number
  /** Deterministic seed used by the tiny air-current term. */
  seed?: number
}

const MIN_PARTICLES = 40
const MAX_PARTICLES = 64
const FIXED_STEP = 1 / 90
const MAX_STEPS_PER_FRAME = 5
const EPSILON = 1e-8

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value))

const finite = (value: number): number => (Number.isFinite(value) ? value : 0)

/**
 * A small, allocation-free position-based Verlet rope solver.
 *
 * Positions and previous positions are stored in structure-of-arrays style
 * Float32Arrays so one solver remains inexpensive enough to run hundreds of
 * times. The endpoints are kinematic pins during normal use. Moving a pin
 * injects a tapered portion of its velocity into the nearest particles, which
 * creates the characteristic lag, overshoot and settling of pulled thread.
 */
export class RopeSolver {
  public readonly particleCount: number
  public readonly positions: Float32Array

  /** Incremented only when centerline positions change. */
  public version = 0

  private readonly previous: Float32Array
  private readonly startPin = new Float32Array(3)
  private readonly endPin = new Float32Array(3)
  private readonly gravity = new Float32Array(3)

  private readonly damping: number
  private readonly constraintIterations: number
  private readonly segmentLength: number
  private readonly seed: number

  private accumulator = 0
  private simulationTime = 0
  private stillFrames = 0
  private sleeping = false
  private heldActive = false
  private removalMode = false

  private grow = 0

  public constructor(start: RopePoint, end: RopePoint, options: RopeSolverOptions = {}) {
    this.particleCount = Math.round(
      clamp(options.particleCount ?? 56, MIN_PARTICLES, MAX_PARTICLES),
    )
    this.positions = new Float32Array(this.particleCount * 3)
    this.previous = new Float32Array(this.positions.length)

    this.gravity[0] = finite(options.gravity?.[0] ?? 0)
    this.gravity[1] = finite(options.gravity?.[1] ?? -2.85)
    this.gravity[2] = finite(options.gravity?.[2] ?? 0)
    this.damping = clamp(options.damping ?? 0.986, 0.85, 0.9995)
    this.constraintIterations = Math.round(
      clamp(options.constraintIterations ?? 8, 3, 16),
    )
    this.seed = finite(options.seed ?? 0)

    this.copyPoint(this.startPin, start)
    this.copyPoint(this.endPin, end)

    const dx = this.endPin[0] - this.startPin[0]
    const dy = this.endPin[1] - this.startPin[1]
    const dz = this.endPin[2] - this.startPin[2]
    const pinDistance = Math.sqrt(dx * dx + dy * dy + dz * dz)
    const slack = clamp(options.slack ?? 1.075, 1.01, 1.24)
    const ropeLength = Math.max(pinDistance, 0.22) * slack
    this.segmentLength = ropeLength / (this.particleCount - 1)

    this.seedCenterline(pinDistance)
  }

  /** Current reveal amount, also used to drive removal shrink/fade. */
  public get growFactor(): number {
    return this.grow
  }

  public get isSleeping(): boolean {
    return this.sleeping
  }

  /**
   * Updates kinematic pin targets and injects fast pin movement into the rope.
   * This method is intentionally safe to call on every render frame.
   */
  public setEndpoints(start: RopePoint, end: RopePoint): void {
    const nextStartX = finite(start[0])
    const nextStartY = finite(start[1])
    const nextStartZ = finite(start[2])
    const nextEndX = finite(end[0])
    const nextEndY = finite(end[1])
    const nextEndZ = finite(end[2])

    const startDx = nextStartX - this.startPin[0]
    const startDy = nextStartY - this.startPin[1]
    const startDz = nextStartZ - this.startPin[2]
    const endDx = nextEndX - this.endPin[0]
    const endDy = nextEndY - this.endPin[1]
    const endDz = nextEndZ - this.endPin[2]

    const startMovementSq = startDx * startDx + startDy * startDy + startDz * startDz
    const endMovementSq = endDx * endDx + endDy * endDy + endDz * endDz

    if (startMovementSq > EPSILON) {
      this.injectEndpointMotion(0, startDx, startDy, startDz)
      this.startPin[0] = nextStartX
      this.startPin[1] = nextStartY
      this.startPin[2] = nextStartZ
    }

    if (endMovementSq > EPSILON) {
      if (!this.removalMode) {
        this.injectEndpointMotion(this.particleCount - 1, endDx, endDy, endDz)
      }
      this.endPin[0] = nextEndX
      this.endPin[1] = nextEndY
      this.endPin[2] = nextEndZ
    }

    if (startMovementSq > EPSILON || (!this.removalMode && endMovementSq > EPSILON)) {
      this.wake()
      this.pinEndpoints()
      this.version += 1
    }
  }

  /** Keeps an actively manipulated rope awake without continually resetting it. */
  public setActive(active: boolean): void {
    if (active && !this.heldActive) this.wake()
    this.heldActive = active
  }

  /**
   * Entering removal releases the second pin. The free end falls while the
   * grow factor retracts toward the first pin, giving deletion physical weight.
   */
  public setRemoving(removing: boolean): void {
    if (removing === this.removalMode) return
    this.removalMode = removing
    this.wake()

    if (removing) {
      const last = (this.particleCount - 1) * 3
      // A small downward release impulse prevents a mechanically static drop.
      this.previous[last + 1] += 0.018
      this.previous[last + 2] -= 0.006
    } else {
      this.pinEndpoints()
    }
  }

  /** Immediately wakes a sleeping rope after an external state change. */
  public wake(): void {
    this.sleeping = false
    this.stillFrames = 0
  }

  /**
   * Advances at a fixed simulation cadence and returns whether geometry may
   * have changed. Large tab-resume deltas are deliberately discarded.
   */
  public advance(deltaSeconds: number): boolean {
    const delta = clamp(finite(deltaSeconds), 0, 0.05)
    const previousGrow = this.grow
    const targetGrow = this.removalMode ? 0 : 1
    const revealSpeed = this.removalMode ? 5.4 : 3.9
    this.grow += (targetGrow - this.grow) * (1 - Math.exp(-revealSpeed * delta))

    if (this.grow < 0.0001) this.grow = 0
    if (this.grow > 0.9999) this.grow = 1

    if (this.sleeping && !this.heldActive && !this.removalMode) {
      return Math.abs(this.grow - previousGrow) > EPSILON
    }

    this.accumulator = Math.min(
      this.accumulator + delta,
      FIXED_STEP * MAX_STEPS_PER_FRAME,
    )

    let steps = 0
    while (this.accumulator >= FIXED_STEP && steps < MAX_STEPS_PER_FRAME) {
      this.fixedStep(FIXED_STEP)
      this.accumulator -= FIXED_STEP
      steps += 1
    }

    return steps > 0 || Math.abs(this.grow - previousGrow) > EPSILON
  }

  private seedCenterline(pinDistance: number): void {
    const sag = Math.max(0.045, pinDistance * 0.075)
    const lastParticle = this.particleCount - 1

    for (let i = 0; i < this.particleCount; i += 1) {
      const t = i / lastParticle
      const curve = Math.sin(Math.PI * t)
      const index = i * 3
      this.positions[index] = this.startPin[0] + (this.endPin[0] - this.startPin[0]) * t
      this.positions[index + 1] =
        this.startPin[1] + (this.endPin[1] - this.startPin[1]) * t - curve * sag
      this.positions[index + 2] =
        this.startPin[2] +
        (this.endPin[2] - this.startPin[2]) * t +
        curve * Math.min(0.018, sag * 0.08)
    }

    this.previous.set(this.positions)
    this.pinEndpoints()
    this.version += 1
  }

  private fixedStep(delta: number): void {
    const deltaSquared = delta * delta
    const lastParticle = this.particleCount - 1
    this.simulationTime += delta

    let maximumMotionSquared = 0
    for (let i = 1; i < lastParticle; i += 1) {
      const index = i * 3
      const x = this.positions[index]
      const y = this.positions[index + 1]
      const z = this.positions[index + 2]

      const velocityX = (x - this.previous[index]) * this.damping
      const velocityY = (y - this.previous[index + 1]) * this.damping
      const velocityZ = (z - this.previous[index + 2]) * this.damping
      maximumMotionSquared = Math.max(
        maximumMotionSquared,
        velocityX * velocityX + velocityY * velocityY + velocityZ * velocityZ,
      )

      this.previous[index] = x
      this.previous[index + 1] = y
      this.previous[index + 2] = z

      // A tiny deterministic current keeps active thread from feeling sterile.
      const envelope = Math.sin((i / lastParticle) * Math.PI)
      const airX = Math.sin(this.simulationTime * 1.17 + i * 0.61 + this.seed) * 0.018
      const airZ = Math.cos(this.simulationTime * 0.83 + i * 0.47 + this.seed * 1.7) * 0.012
      const gravityScale = this.removalMode ? 1.36 : 1

      this.positions[index] =
        x + velocityX + (this.gravity[0] * gravityScale + airX * envelope) * deltaSquared
      this.positions[index + 1] =
        y + velocityY + this.gravity[1] * gravityScale * deltaSquared
      this.positions[index + 2] =
        z + velocityZ + (this.gravity[2] * gravityScale + airZ * envelope) * deltaSquared
    }

    // The released endpoint becomes an ordinary Verlet particle during removal.
    if (this.removalMode) {
      const index = lastParticle * 3
      const x = this.positions[index]
      const y = this.positions[index + 1]
      const z = this.positions[index + 2]
      const velocityX = (x - this.previous[index]) * this.damping
      const velocityY = (y - this.previous[index + 1]) * this.damping
      const velocityZ = (z - this.previous[index + 2]) * this.damping
      this.previous[index] = x
      this.previous[index + 1] = y
      this.previous[index + 2] = z
      this.positions[index] = x + velocityX + this.gravity[0] * deltaSquared
      this.positions[index + 1] = y + velocityY + this.gravity[1] * 1.36 * deltaSquared
      this.positions[index + 2] = z + velocityZ + this.gravity[2] * deltaSquared
      maximumMotionSquared = Math.max(
        maximumMotionSquared,
        velocityX * velocityX + velocityY * velocityY + velocityZ * velocityZ,
      )
    }

    for (let iteration = 0; iteration < this.constraintIterations; iteration += 1) {
      this.solveDistanceConstraints()
      this.pinEndpoints()
    }

    this.version += 1

    // Sleeping is based on implicit Verlet velocity. Active/removing ropes never sleep.
    if (!this.heldActive && !this.removalMode && maximumMotionSquared < 1.25e-8) {
      this.stillFrames += 1
      if (this.stillFrames > 48) this.sleeping = true
    } else {
      this.stillFrames = 0
    }
  }

  private solveDistanceConstraints(): void {
    const finalSegment = this.particleCount - 2

    for (let i = 0; i <= finalSegment; i += 1) {
      const a = i * 3
      const b = a + 3
      const dx = this.positions[b] - this.positions[a]
      const dy = this.positions[b + 1] - this.positions[a + 1]
      const dz = this.positions[b + 2] - this.positions[a + 2]
      const distanceSquared = dx * dx + dy * dy + dz * dz
      if (distanceSquared < EPSILON) continue

      const distance = Math.sqrt(distanceSquared)
      const errorScale = ((distance - this.segmentLength) / distance) * 0.94
      const correctionX = dx * errorScale
      const correctionY = dy * errorScale
      const correctionZ = dz * errorScale
      const aPinned = i === 0
      const bPinned = !this.removalMode && i + 1 === this.particleCount - 1

      if (aPinned) {
        this.positions[b] -= correctionX
        this.positions[b + 1] -= correctionY
        this.positions[b + 2] -= correctionZ
      } else if (bPinned) {
        this.positions[a] += correctionX
        this.positions[a + 1] += correctionY
        this.positions[a + 2] += correctionZ
      } else {
        const halfX = correctionX * 0.5
        const halfY = correctionY * 0.5
        const halfZ = correctionZ * 0.5
        this.positions[a] += halfX
        this.positions[a + 1] += halfY
        this.positions[a + 2] += halfZ
        this.positions[b] -= halfX
        this.positions[b + 1] -= halfY
        this.positions[b + 2] -= halfZ
      }
    }
  }

  private pinEndpoints(): void {
    this.positions[0] = this.startPin[0]
    this.positions[1] = this.startPin[1]
    this.positions[2] = this.startPin[2]

    if (!this.removalMode) {
      const endIndex = (this.particleCount - 1) * 3
      this.positions[endIndex] = this.endPin[0]
      this.positions[endIndex + 1] = this.endPin[1]
      this.positions[endIndex + 2] = this.endPin[2]
    }
  }

  private injectEndpointMotion(
    endpointIndex: number,
    deltaX: number,
    deltaY: number,
    deltaZ: number,
  ): void {
    const magnitude = Math.sqrt(deltaX * deltaX + deltaY * deltaY + deltaZ * deltaZ)
    const limiter = magnitude > 0.72 ? 0.72 / magnitude : 1
    const dx = deltaX * limiter
    const dy = deltaY * limiter
    const dz = deltaZ * limiter
    const fromStart = endpointIndex === 0
    const influenceSpan = Math.min(12, this.particleCount - 2)

    for (let offset = 1; offset <= influenceSpan; offset += 1) {
      const particle = fromStart ? offset : endpointIndex - offset
      const index = particle * 3
      const normalized = 1 - offset / (influenceSpan + 1)
      const influence = normalized * normalized * 0.48

      // Moving previous position opposite the pull adds same-direction velocity.
      this.previous[index] -= dx * influence
      this.previous[index + 1] -= dy * influence
      this.previous[index + 2] -= dz * influence
    }

    const endpoint = endpointIndex * 3
    this.previous[endpoint] = this.positions[endpoint] - dx * 0.62
    this.previous[endpoint + 1] = this.positions[endpoint + 1] - dy * 0.62
    this.previous[endpoint + 2] = this.positions[endpoint + 2] - dz * 0.62
  }

  private copyPoint(target: Float32Array, point: RopePoint): void {
    target[0] = finite(point[0])
    target[1] = finite(point[1])
    target[2] = finite(point[2])
  }
}
