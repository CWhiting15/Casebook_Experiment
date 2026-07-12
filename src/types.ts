/**
 * Domain types for the investigation board.
 *
 * Everything in this file is deliberately serializable. Rendering resources
 * (Three.js objects, textures, materials, and DOM handles) belong in the view
 * layer and should be derived from these records.
 */

export type NodeId = string;
export type ConnectionId = string;
export type PinId = string;

export type Vec2 = [x: number, y: number];
export type Vec3 = [x: number, y: number, z: number];

export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };

export type EvidenceType =
  | 'photograph'
  | 'document'
  | 'evidence'
  | 'note'
  | 'sticky-note'
  | 'suspect'
  | 'person'
  | 'location'
  | 'newspaper'
  | 'fingerprint'
  | 'floor-plan'
  | 'map'
  | 'license-plate';

export type EvidenceStatus =
  | 'unreviewed'
  | 'active'
  | 'corroborated'
  | 'contested'
  | 'excluded'
  | 'archived';

export type EvidencePriority = 'low' | 'medium' | 'high' | 'critical';
export type EvidenceClassification = 'public' | 'restricted' | 'confidential' | 'sealed';
export type ReviewStatus = 'not-requested' | 'pending' | 'machine-reviewed' | 'human-reviewed';

export interface EvidenceDimensions {
  width: number;
  height: number;
  depth: number;
}

export type PinColor = 'red' | 'blue' | 'yellow' | 'black' | 'white' | 'brass';
export type PinStyle = 'push-pin' | 'thumbtack' | 'map-pin';

export interface EvidencePin {
  id: PinId;
  /** Local position relative to the evidence item's centre. */
  position: Vec3;
  color: PinColor;
  style: PinStyle;
  radius: number;
  label?: string;
}

export interface ChainOfCustodyEvent {
  id: string;
  timestamp: string;
  actor: string;
  action: 'collected' | 'transferred' | 'examined' | 'sealed' | 'unsealed' | 'stored' | 'released';
  location?: string;
  notes?: string;
}

export interface TemporalReference {
  start: string;
  end?: string;
  precision: 'exact' | 'minute' | 'hour' | 'day' | 'approximate' | 'unknown';
  timezone?: string;
  source?: string;
}

export interface GeoReference {
  label: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  radiusMeters?: number;
}

export type AIEntityType =
  | 'person'
  | 'organization'
  | 'location'
  | 'date'
  | 'time'
  | 'vehicle'
  | 'object'
  | 'identifier'
  | 'event'
  | 'other';

export interface AIEntity {
  id: string;
  type: AIEntityType;
  value: string;
  confidence: number;
  normalizedValue?: string;
  sourceSpan?: [start: number, end: number];
  linkedNodeId?: NodeId;
}

export interface AIAnnotation {
  id: string;
  kind: 'observation' | 'contradiction' | 'lead' | 'risk' | 'question' | 'classification';
  text: string;
  confidence: number;
  createdAt: string;
  model?: string;
  humanVerified?: boolean;
  relatedNodeIds?: NodeId[];
}

export interface EvidenceAIData {
  summary?: string;
  entities: AIEntity[];
  annotations: AIAnnotation[];
  hypothesisIds: string[];
  embeddingRef?: string;
  reviewStatus: ReviewStatus;
  lastAnalyzedAt?: string;
  custom: Record<string, JsonValue>;
}

export interface EvidenceMetadata {
  caseId: string;
  evidenceNumber?: string;
  status: EvidenceStatus;
  priority: EvidencePriority;
  classification: EvidenceClassification;
  confidence: number;
  tags: string[];
  notes: string[];
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  source?: string;
  sourceUrl?: string;
  occurredAt?: TemporalReference;
  collectedAt?: string;
  collectedBy?: string;
  chainOfCustody: ChainOfCustodyEvent[];
  geo?: GeoReference;
  custom: Record<string, JsonValue>;
}

export type PaperStock = 'photographic' | 'newsprint' | 'bond' | 'kraft' | 'sticky' | 'card';

export interface EvidenceVisual {
  paper: PaperStock;
  paperColor: string;
  inkColor: string;
  accentColor?: string;
  roughness: number;
  metalness: number;
  opacity: number;
  curl: number;
  bend: number;
  cornerRadius: number;
  shadowStrength: number;
  wear: number;
  seed: number;
}

export interface PhotographContent {
  kind: 'photograph';
  imageUrl?: string;
  alt: string;
  caption?: string;
  photographer?: string;
  takenAt?: string;
  camera?: string;
}

export interface DocumentContent {
  kind: 'document';
  documentType: 'report' | 'statement' | 'memo' | 'letter' | 'transcript' | 'other';
  body: string;
  pageCount?: number;
  previewUrl?: string;
  author?: string;
  signedBy?: string[];
}

export interface NoteContent {
  kind: 'note';
  title?: string;
  body: string;
  format: 'plain' | 'markdown';
  handwriting?: 'print' | 'cursive' | 'marker' | 'typewritten';
}

export interface StickyNoteContent {
  kind: 'sticky-note';
  text: string;
  color: 'yellow' | 'amber' | 'pink' | 'blue' | 'green' | 'ivory';
  handwriting: 'print' | 'cursive' | 'marker';
}

export interface PersonContent {
  kind: 'person';
  fullName: string;
  role: 'victim' | 'suspect' | 'witness' | 'associate' | 'investigator' | 'person-of-interest';
  portraitUrl?: string;
  occupation?: string;
  dateOfBirth?: string;
  aliases?: string[];
  lastKnownLocation?: string;
  status?: string;
}

export interface LocationContent {
  kind: 'location';
  address: string;
  description?: string;
  mapImageUrl?: string;
  coordinates?: [latitude: number, longitude: number];
  locationType: 'crime-scene' | 'residence' | 'business' | 'route' | 'search-area' | 'other';
}

export interface NewspaperContent {
  kind: 'newspaper';
  publication: string;
  headline: string;
  byline?: string;
  publishedAt: string;
  body: string;
  imageUrl?: string;
}

export interface FingerprintContent {
  kind: 'fingerprint';
  imageUrl?: string;
  pattern: 'arch' | 'loop' | 'whorl' | 'unknown';
  comparisonId?: string;
  matchCandidate?: string;
  matchConfidence?: number;
  ridgeNotes?: string;
}

export interface PhysicalEvidenceContent {
  kind: 'physical-evidence';
  category: 'fiber' | 'weapon' | 'biological' | 'trace' | 'digital' | 'document' | 'other';
  description: string;
  bagNumber?: string;
  laboratory?: string;
  analysis?: string;
  imageUrl?: string;
}

export interface FloorPlanContent {
  kind: 'floor-plan';
  building: string;
  level?: string;
  imageUrl?: string;
  scale?: string;
  annotations: string[];
}

export interface MapContent {
  kind: 'map';
  area: string;
  imageUrl?: string;
  center?: [latitude: number, longitude: number];
  scale?: string;
  annotations: string[];
}

export interface LicensePlateContent {
  kind: 'license-plate';
  plate: string;
  jurisdiction: string;
  vehicle?: string;
  registeredOwner?: string;
  imageUrl?: string;
}

export type EvidenceContent =
  | PhotographContent
  | DocumentContent
  | NoteContent
  | StickyNoteContent
  | PersonContent
  | LocationContent
  | NewspaperContent
  | FingerprintContent
  | PhysicalEvidenceContent
  | FloorPlanContent
  | MapContent
  | LicensePlateContent;

export interface EvidenceNode {
  id: NodeId;
  type: EvidenceType;
  title: string;
  subtitle?: string;
  position: Vec3;
  rotation: Vec3;
  scale: number;
  dimensions: EvidenceDimensions;
  pins: EvidencePin[];
  content: EvidenceContent;
  visual: EvidenceVisual;
  metadata: EvidenceMetadata;
  ai: EvidenceAIData;
  locked: boolean;
  hidden: boolean;
}

export type ConnectionRelation =
  | 'associated-with'
  | 'located-at'
  | 'witnessed'
  | 'contradicts'
  | 'corroborates'
  | 'possessed-by'
  | 'communicated-with'
  | 'related-to'
  | 'timeline'
  | 'motive'
  | 'opportunity'
  | 'identity-match'
  | 'trace-match'
  | 'custom';

export type ConnectionDirection = 'undirected' | 'source-to-target' | 'target-to-source' | 'bidirectional';
export type ConnectionStrength = 'weak' | 'medium' | 'strong' | 'critical';
export type ConnectionStatus = 'hypothesis' | 'unverified' | 'supported' | 'confirmed' | 'disputed' | 'rejected';
export type RopeMaterial = 'red-yarn' | 'cotton' | 'nylon' | 'twine' | 'evidence-thread';

export interface RopePhysics {
  /** Number of Verlet points; renderers may reduce this for distant LODs. */
  particleCount: number;
  gravity: number;
  damping: number;
  stiffness: number;
  stretch: number;
  solverIterations: number;
  windResponse: number;
  sleepThreshold: number;
}

export interface RopeAppearance {
  material: RopeMaterial;
  color: string;
  radius: number;
  fuzz: number;
  roughness: number;
  twist: number;
  fiberDensity: number;
  seed: number;
}

export interface ConnectionAIData {
  rationale?: string;
  suggestedBy?: 'human' | 'ai' | 'rule';
  model?: string;
  reviewStatus: ReviewStatus;
  relatedHypothesisIds: string[];
  annotations: AIAnnotation[];
  custom: Record<string, JsonValue>;
}

export interface ConnectionMetadata {
  caseId: string;
  status: ConnectionStatus;
  confidence: number;
  strength: ConnectionStrength;
  direction: ConnectionDirection;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  temporal?: TemporalReference;
  notes: string[];
  evidenceBasis: NodeId[];
  custom: Record<string, JsonValue>;
}

export interface EvidenceConnection {
  id: ConnectionId;
  sourceNodeId: NodeId;
  targetNodeId: NodeId;
  sourcePinId: PinId;
  targetPinId: PinId;
  relation: ConnectionRelation;
  label: string;
  metadata: ConnectionMetadata;
  ai: ConnectionAIData;
  physics: RopePhysics;
  appearance: RopeAppearance;
}

/** Short alias used by graph and renderer code. */
export type Connection = EvidenceConnection;

export interface CaseFile {
  id: string;
  caseNumber: string;
  title: string;
  subtitle?: string;
  status: 'open' | 'cold' | 'closed' | 'archived';
  classification: EvidenceClassification;
  leadInvestigator: string;
  location: string;
  openedAt: string;
  updatedAt: string;
  summary: string;
  tags: string[];
  custom: Record<string, JsonValue>;
}

export interface BoardBounds {
  width: number;
  height: number;
  depth: number;
  safeMargin: number;
}

export interface BoardDocument {
  schemaVersion: number;
  caseFile: CaseFile;
  bounds: BoardBounds;
  nodes: EvidenceNode[];
  connections: EvidenceConnection[];
  savedAt: string;
}

export type BoardMode = 'select' | 'pan' | 'connect' | 'lasso';

export type BoardPanelId = 'library' | 'inspector' | 'timeline' | 'filters' | 'case-details' | 'shortcuts';

export interface BoardPanelState {
  library: boolean;
  inspector: boolean;
  timeline: boolean;
  filters: boolean;
  'case-details': boolean;
  shortcuts: boolean;
}

export interface ViewportState {
  target: Vec2;
  zoom: number;
}

export interface ConnectionDraft {
  sourceNodeId: NodeId;
  sourcePinId: PinId;
  pointerWorld?: Vec3;
  startedAt: number;
}

export interface LassoState {
  start: Vec2;
  current: Vec2;
}

export interface SelectionOptions {
  additive?: boolean;
  toggle?: boolean;
}

export interface MutationOptions {
  /** Set false during an explicit transaction such as a pointer drag. */
  recordHistory?: boolean;
}

export interface EvidenceNodeDraft {
  id?: NodeId;
  type: EvidenceType;
  title: string;
  subtitle?: string;
  position?: Vec3;
  rotation?: Vec3;
  scale?: number;
  dimensions?: EvidenceDimensions;
  pins?: EvidencePin[];
  content?: EvidenceContent;
  visual?: Partial<EvidenceVisual>;
  metadata?: Partial<EvidenceMetadata>;
  ai?: Partial<EvidenceAIData>;
  locked?: boolean;
  hidden?: boolean;
}

export interface EvidenceConnectionDraft {
  id?: ConnectionId;
  sourceNodeId: NodeId;
  targetNodeId: NodeId;
  sourcePinId?: PinId;
  targetPinId?: PinId;
  relation?: ConnectionRelation;
  label?: string;
  metadata?: Partial<ConnectionMetadata>;
  ai?: Partial<ConnectionAIData>;
  physics?: Partial<RopePhysics>;
  appearance?: Partial<RopeAppearance>;
}
