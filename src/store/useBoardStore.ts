import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import {
  BOARD_BOUNDS,
  BOARD_SCHEMA_VERSION,
  initialCaseDocument,
  initialCaseFile,
  initialConnections,
  initialEvidenceNodes,
} from '../data/initialCase';
import type {
  BoardBounds,
  BoardDocument,
  BoardMode,
  BoardPanelId,
  BoardPanelState,
  CaseFile,
  ConnectionDraft,
  ConnectionId,
  ConnectionMetadata,
  EvidenceAIData,
  EvidenceConnection,
  EvidenceConnectionDraft,
  EvidenceContent,
  EvidenceDimensions,
  EvidenceMetadata,
  EvidenceNode,
  EvidenceNodeDraft,
  EvidencePin,
  EvidenceType,
  EvidenceVisual,
  LassoState,
  MutationOptions,
  NodeId,
  PinId,
  RopeAppearance,
  RopePhysics,
  SelectionOptions,
  Vec2,
  Vec3,
  ViewportState,
} from '../types';

const STORAGE_KEY = 'blackwood-caseboard:v1';
const HISTORY_LIMIT = 64;
const DEFAULT_POSITION: Vec3 = [0, 0, 0.18];
const DEFAULT_VIEWPORT: ViewportState = { target: [0, 0], zoom: 1 };

export const DEFAULT_PANELS: BoardPanelState = {
  library: false,
  inspector: true,
  timeline: false,
  filters: false,
  'case-details': false,
  shortcuts: false,
};

export interface BoardSnapshot {
  caseFile: CaseFile;
  bounds: BoardBounds;
  nodes: EvidenceNode[];
  connections: EvidenceConnection[];
  selectedNodeIds: NodeId[];
}

export interface BoardHistory {
  past: BoardSnapshot[];
  future: BoardSnapshot[];
  limit: number;
}

export type EvidenceNodePatch = Partial<
  Omit<EvidenceNode, 'id' | 'metadata' | 'ai' | 'visual' | 'position' | 'rotation' | 'dimensions' | 'pins'>
> & {
  position?: Vec3;
  rotation?: Vec3;
  dimensions?: Partial<EvidenceDimensions>;
  pins?: EvidencePin[];
  visual?: Partial<EvidenceVisual>;
  metadata?: Partial<EvidenceMetadata>;
  ai?: Partial<EvidenceAIData>;
};

export type EvidenceConnectionPatch = Partial<
  Omit<EvidenceConnection, 'id' | 'metadata' | 'ai' | 'physics' | 'appearance'>
> & {
  metadata?: Partial<ConnectionMetadata>;
  ai?: Partial<EvidenceConnection['ai']>;
  physics?: Partial<RopePhysics>;
  appearance?: Partial<RopeAppearance>;
};

export type CompleteConnectionOptions = Omit<
  EvidenceConnectionDraft,
  'id' | 'sourceNodeId' | 'targetNodeId' | 'sourcePinId' | 'targetPinId'
>;

interface PersistedBoardState {
  schemaVersion: number;
  caseFile: CaseFile;
  bounds: BoardBounds;
  nodes: EvidenceNode[];
  connections: EvidenceConnection[];
  panels: BoardPanelState;
  activePanel: BoardPanelId | null;
  viewport: ViewportState;
}

export interface BoardStore {
  caseFile: CaseFile;
  bounds: BoardBounds;
  nodes: EvidenceNode[];
  connections: EvidenceConnection[];

  selectedNodeIds: NodeId[];
  hoveredNodeId: NodeId | null;
  mode: BoardMode;
  connectionDraft: ConnectionDraft | null;
  lasso: LassoState | null;

  panels: BoardPanelState;
  activePanel: BoardPanelId | null;
  viewport: ViewportState;
  hasHydrated: boolean;

  history: BoardHistory;
  /** Baseline used to group high-frequency pointer changes into one undo step. */
  transactionSnapshot: BoardSnapshot | null;

  selectNode: (nodeId: NodeId, options?: SelectionOptions | boolean) => void;
  selectNodes: (nodeIds: NodeId[], options?: SelectionOptions) => void;
  toggleNodeSelection: (nodeId: NodeId) => void;
  clearSelection: () => void;
  setHoveredNode: (nodeId: NodeId | null) => void;
  setMode: (mode: BoardMode) => void;

  startLasso: (point: Vec2) => void;
  updateLasso: (point: Vec2) => void;
  finishLasso: (nodeIds: NodeId[], options?: SelectionOptions) => void;
  cancelLasso: () => void;

  beginConnection: (sourceNodeId: NodeId, sourcePinId?: PinId) => boolean;
  beginConnectionFromSelection: (sourcePinId?: PinId) => boolean;
  updateConnectionPointer: (pointerWorld: Vec3) => void;
  completeConnection: (
    targetNodeId: NodeId,
    targetPinId?: PinId,
    options?: CompleteConnectionOptions,
  ) => ConnectionId | null;
  handlePinClick: (nodeId: NodeId, pinId?: PinId) => ConnectionId | null;
  cancelConnection: () => void;

  addNode: (draft: EvidenceNodeDraft) => NodeId;
  moveNode: (nodeId: NodeId, position: Vec3, options?: MutationOptions) => void;
  moveNodes: (nodeIds: NodeId[], delta: Vec3, options?: MutationOptions) => void;
  moveSelectedNodes: (delta: Vec3, options?: MutationOptions) => void;
  updateNode: (nodeId: NodeId, patch: EvidenceNodePatch, options?: MutationOptions) => void;
  duplicateNode: (nodeId: NodeId, offset?: Vec3) => NodeId | null;
  duplicateNodes: (nodeIds?: NodeId[], offset?: Vec3) => NodeId[];
  deleteNode: (nodeId: NodeId) => void;
  deleteNodes: (nodeIds?: NodeId[]) => void;
  deleteSelected: () => void;

  addConnection: (draft: EvidenceConnectionDraft) => ConnectionId | null;
  updateConnection: (connectionId: ConnectionId, patch: EvidenceConnectionPatch) => void;
  removeConnection: (connectionId: ConnectionId) => void;
  removeConnections: (connectionIds: ConnectionId[]) => void;

  updateCaseFile: (patch: Partial<Omit<CaseFile, 'id'>>) => void;
  setPanelOpen: (panel: BoardPanelId, open: boolean) => void;
  togglePanel: (panel: BoardPanelId) => void;
  closePanels: () => void;
  setViewport: (viewport: Partial<ViewportState>) => void;
  resetViewport: () => void;

  beginTransaction: () => void;
  commitTransaction: () => void;
  cancelTransaction: () => void;
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
  clearHistory: () => void;

  exportDocument: () => BoardDocument;
  serializeBoard: (pretty?: boolean) => string;
  importBoard: (source: string | BoardDocument) => boolean;
  resetBoard: () => void;
  setHasHydrated: (hydrated: boolean) => void;
}

let idSequence = 0;

const createId = (prefix: string): string => {
  const uuid = globalThis.crypto?.randomUUID?.();
  if (uuid) return `${prefix}-${uuid}`;

  idSequence += 1;
  return `${prefix}-${Date.now().toString(36)}-${idSequence.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
};

const clone = <T,>(value: T): T => {
  if (typeof globalThis.structuredClone === 'function') {
    return globalThis.structuredClone(value);
  }

  return JSON.parse(JSON.stringify(value)) as T;
};

const clamp = (value: number, minimum: number, maximum: number): number =>
  Math.min(maximum, Math.max(minimum, value));

const vectorsEqual = (a: Vec3, b: Vec3): boolean => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];

const defaultDimensions = (type: EvidenceType): EvidenceDimensions => {
  switch (type) {
    case 'sticky-note':
      return { width: 1.12, height: 0.96, depth: 0.035 };
    case 'suspect':
    case 'person':
      return { width: 1.42, height: 1.76, depth: 0.065 };
    case 'newspaper':
      return { width: 2.2, height: 1.4, depth: 0.04 };
    case 'photograph':
      return { width: 1.9, height: 1.38, depth: 0.055 };
    case 'floor-plan':
    case 'map':
      return { width: 2, height: 1.4, depth: 0.04 };
    default:
      return { width: 1.55, height: 1.28, depth: 0.045 };
  }
};

const defaultVisual = (type: EvidenceType): EvidenceVisual => {
  const paper: EvidenceVisual['paper'] =
    type === 'photograph'
      ? 'photographic'
      : type === 'newspaper'
        ? 'newsprint'
        : type === 'sticky-note'
          ? 'sticky'
          : type === 'suspect' || type === 'person'
            ? 'card'
            : 'bond';

  return {
    paper,
    paperColor: paper === 'sticky' ? '#d5b756' : paper === 'newsprint' ? '#d2c29f' : '#d7ceba',
    inkColor: '#24211c',
    roughness: paper === 'photographic' ? 0.32 : 0.8,
    metalness: 0,
    opacity: 1,
    curl: paper === 'sticky' ? 0.07 : 0.03,
    bend: 0.024,
    cornerRadius: 0.022,
    shadowStrength: 0.62,
    wear: 0.12,
    seed: Math.floor(Math.random() * 1_000_000),
  };
};

const defaultContent = (type: EvidenceType, title: string): EvidenceContent => {
  switch (type) {
    case 'photograph':
      return { kind: 'photograph', alt: title, caption: title };
    case 'document':
      return { kind: 'document', documentType: 'other', body: '' };
    case 'sticky-note':
      return { kind: 'sticky-note', text: title, color: 'yellow', handwriting: 'marker' };
    case 'suspect':
      return { kind: 'person', fullName: title, role: 'suspect', status: 'Unreviewed' };
    case 'person':
      return { kind: 'person', fullName: title, role: 'person-of-interest', status: 'Unreviewed' };
    case 'location':
      return { kind: 'location', address: '', description: title, locationType: 'other' };
    case 'newspaper':
      return {
        kind: 'newspaper',
        publication: 'Unknown publication',
        headline: title,
        publishedAt: new Date().toISOString(),
        body: '',
      };
    case 'fingerprint':
      return { kind: 'fingerprint', pattern: 'unknown' };
    case 'evidence':
      return { kind: 'physical-evidence', category: 'other', description: title };
    case 'floor-plan':
      return { kind: 'floor-plan', building: title, annotations: [] };
    case 'map':
      return { kind: 'map', area: title, annotations: [] };
    case 'license-plate':
      return { kind: 'license-plate', plate: title, jurisdiction: 'Unknown' };
    case 'note':
    default:
      return { kind: 'note', body: '', format: 'markdown', title };
  }
};

export const createEvidenceNode = (draft: EvidenceNodeDraft, caseId = initialCaseFile.id): EvidenceNode => {
  const timestamp = new Date().toISOString();
  const id = draft.id ?? createId('node');
  const dimensions = { ...defaultDimensions(draft.type), ...draft.dimensions };
  const baseVisual = defaultVisual(draft.type);
  const metadataDefaults: EvidenceMetadata = {
    caseId,
    status: 'unreviewed',
    priority: 'medium',
    classification: 'restricted',
    confidence: 0.5,
    tags: [],
    notes: [],
    createdAt: timestamp,
    updatedAt: timestamp,
    createdBy: 'Current investigator',
    chainOfCustody: [],
    custom: {},
  };
  const metadata: EvidenceMetadata = {
    ...metadataDefaults,
    ...draft.metadata,
    tags: [...(draft.metadata?.tags ?? [])],
    notes: [...(draft.metadata?.notes ?? [])],
    chainOfCustody: clone(draft.metadata?.chainOfCustody ?? []),
    custom: clone(draft.metadata?.custom ?? {}),
  };
  const aiDefaults: EvidenceAIData = {
    entities: [],
    annotations: [],
    hypothesisIds: [],
    reviewStatus: 'not-requested',
    custom: {},
  };
  const ai: EvidenceAIData = {
    ...aiDefaults,
    ...draft.ai,
    entities: clone(draft.ai?.entities ?? []),
    annotations: clone(draft.ai?.annotations ?? []),
    hypothesisIds: [...(draft.ai?.hypothesisIds ?? [])],
    custom: clone(draft.ai?.custom ?? {}),
  };
  const pins = draft.pins?.length
    ? clone(draft.pins)
    : [
        {
          id: `${id}-pin`,
          position: [0, dimensions.height * 0.42, dimensions.depth * 0.5 + 0.055] as Vec3,
          color: 'red' as const,
          style: 'push-pin' as const,
          radius: 0.085,
        },
      ];

  return {
    id,
    type: draft.type,
    title: draft.title,
    subtitle: draft.subtitle,
    position: draft.position ? [...draft.position] : [...DEFAULT_POSITION],
    rotation: draft.rotation ? [...draft.rotation] : [0, 0, (Math.random() - 0.5) * 0.055],
    scale: draft.scale ?? 1,
    dimensions,
    pins,
    content: clone(draft.content ?? defaultContent(draft.type, draft.title)),
    visual: { ...baseVisual, ...draft.visual },
    metadata,
    ai,
    locked: draft.locked ?? false,
    hidden: draft.hidden ?? false,
  };
};

const defaultRopePhysics = (): RopePhysics => ({
  particleCount: 56,
  gravity: -1.35,
  damping: 0.982,
  stiffness: 0.88,
  stretch: 0.055,
  solverIterations: 7,
  windResponse: 0.12,
  sleepThreshold: 0.0018,
});

const defaultRopeAppearance = (): RopeAppearance => ({
  material: 'red-yarn',
  color: '#a22120',
  radius: 0.026,
  fuzz: 0.48,
  roughness: 0.87,
  twist: 0.62,
  fiberDensity: 0.78,
  seed: Math.floor(Math.random() * 1_000_000),
});

const findPinId = (node: EvidenceNode | undefined, requested?: PinId): PinId | null => {
  if (!node) return null;
  if (requested && node.pins.some((pin) => pin.id === requested)) return requested;
  return node.pins[0]?.id ?? null;
};

export const createEvidenceConnection = (
  draft: EvidenceConnectionDraft,
  nodes: EvidenceNode[],
  caseId = initialCaseFile.id,
): EvidenceConnection | null => {
  const sourceNode = nodes.find((node) => node.id === draft.sourceNodeId);
  const targetNode = nodes.find((node) => node.id === draft.targetNodeId);
  if (!sourceNode || !targetNode || sourceNode.id === targetNode.id) return null;

  const sourcePinId = findPinId(sourceNode, draft.sourcePinId);
  const targetPinId = findPinId(targetNode, draft.targetPinId);
  if (!sourcePinId || !targetPinId) return null;

  const timestamp = new Date().toISOString();
  const metadataDefaults: ConnectionMetadata = {
    caseId,
    status: 'unverified',
    confidence: 0.5,
    strength: 'medium',
    direction: 'undirected',
    createdAt: timestamp,
    updatedAt: timestamp,
    createdBy: 'Current investigator',
    notes: [],
    evidenceBasis: [sourceNode.id, targetNode.id],
    custom: {},
  };
  const aiDefaults: EvidenceConnection['ai'] = {
    suggestedBy: 'human',
    reviewStatus: 'not-requested',
    relatedHypothesisIds: [],
    annotations: [],
    custom: {},
  };

  return {
    id: draft.id ?? createId('connection'),
    sourceNodeId: sourceNode.id,
    targetNodeId: targetNode.id,
    sourcePinId,
    targetPinId,
    relation: draft.relation ?? 'related-to',
    label: draft.label ?? 'Connected evidence',
    metadata: {
      ...metadataDefaults,
      ...draft.metadata,
      notes: [...(draft.metadata?.notes ?? [])],
      evidenceBasis: [...(draft.metadata?.evidenceBasis ?? [sourceNode.id, targetNode.id])],
      custom: clone(draft.metadata?.custom ?? {}),
    },
    ai: {
      ...aiDefaults,
      ...draft.ai,
      relatedHypothesisIds: [...(draft.ai?.relatedHypothesisIds ?? [])],
      annotations: clone(draft.ai?.annotations ?? []),
      custom: clone(draft.ai?.custom ?? {}),
    },
    physics: { ...defaultRopePhysics(), ...draft.physics },
    appearance: { ...defaultRopeAppearance(), ...draft.appearance },
  };
};

const snapshotFromState = (
  state: Pick<BoardStore, 'caseFile' | 'bounds' | 'nodes' | 'connections' | 'selectedNodeIds'>,
): BoardSnapshot =>
  clone({
    caseFile: state.caseFile,
    bounds: state.bounds,
    nodes: state.nodes,
    connections: state.connections,
    selectedNodeIds: state.selectedNodeIds,
  });

const snapshotContentEquals = (a: BoardSnapshot, b: BoardSnapshot): boolean => JSON.stringify(a) === JSON.stringify(b);

const historyAfterMutation = (
  state: BoardStore,
  options?: MutationOptions,
): BoardHistory => {
  if (options?.recordHistory === false || state.transactionSnapshot) return state.history;

  const past = [...state.history.past, snapshotFromState(state)].slice(-state.history.limit);
  return { ...state.history, past, future: [] };
};

const restoreSnapshot = (snapshot: BoardSnapshot): Pick<
  BoardStore,
  'caseFile' | 'bounds' | 'nodes' | 'connections' | 'selectedNodeIds'
> => ({
  caseFile: clone(snapshot.caseFile),
  bounds: clone(snapshot.bounds),
  nodes: clone(snapshot.nodes),
  connections: clone(snapshot.connections),
  selectedNodeIds: [...snapshot.selectedNodeIds],
});

const normalizeSelectionOptions = (options?: SelectionOptions | boolean): SelectionOptions =>
  typeof options === 'boolean' ? { additive: options } : (options ?? {});

const resolveSelection = (
  current: NodeId[],
  incoming: NodeId[],
  existingIds: Set<NodeId>,
  options: SelectionOptions = {},
): NodeId[] => {
  const valid = [...new Set(incoming)].filter((id) => existingIds.has(id));
  if (options.toggle) {
    const result = new Set(options.additive ? current : current);
    valid.forEach((id) => (result.has(id) ? result.delete(id) : result.add(id)));
    return [...result];
  }
  if (options.additive) return [...new Set([...current, ...valid])];
  return valid;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

const isVec2 = (value: unknown): value is Vec2 =>
  Array.isArray(value) && value.length === 2 && value.every(isFiniteNumber);

const isVec3 = (value: unknown): value is Vec3 =>
  Array.isArray(value) && value.length === 3 && value.every(isFiniteNumber);

const isBounds = (value: unknown): value is BoardBounds =>
  isRecord(value) &&
  isFiniteNumber(value.width) &&
  isFiniteNumber(value.height) &&
  isFiniteNumber(value.depth) &&
  isFiniteNumber(value.safeMargin) &&
  value.width > 0 &&
  value.height > 0;

const isCaseFile = (value: unknown): value is CaseFile =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  typeof value.caseNumber === 'string' &&
  typeof value.title === 'string' &&
  typeof value.status === 'string' &&
  typeof value.classification === 'string' &&
  typeof value.leadInvestigator === 'string' &&
  typeof value.location === 'string' &&
  typeof value.openedAt === 'string' &&
  typeof value.updatedAt === 'string' &&
  typeof value.summary === 'string' &&
  Array.isArray(value.tags) &&
  isRecord(value.custom);

const isEvidenceNode = (value: unknown): value is EvidenceNode => {
  if (!isRecord(value)) return false;
  if (
    typeof value.id !== 'string' ||
    typeof value.type !== 'string' ||
    typeof value.title !== 'string' ||
    !isVec3(value.position) ||
    !isVec3(value.rotation) ||
    !isFiniteNumber(value.scale) ||
    typeof value.locked !== 'boolean' ||
    typeof value.hidden !== 'boolean'
  ) {
    return false;
  }

  if (!isRecord(value.dimensions)) return false;
  if (
    !isFiniteNumber(value.dimensions.width) ||
    !isFiniteNumber(value.dimensions.height) ||
    !isFiniteNumber(value.dimensions.depth)
  ) {
    return false;
  }

  if (!Array.isArray(value.pins) || value.pins.length === 0) return false;
  const validPins = value.pins.every(
    (pin) =>
      isRecord(pin) &&
      typeof pin.id === 'string' &&
      isVec3(pin.position) &&
      typeof pin.color === 'string' &&
      typeof pin.style === 'string' &&
      isFiniteNumber(pin.radius),
  );

  return (
    validPins &&
    isRecord(value.content) &&
    typeof value.content.kind === 'string' &&
    isRecord(value.visual) &&
    isRecord(value.metadata) &&
    isRecord(value.ai)
  );
};

const isEvidenceConnection = (value: unknown): value is EvidenceConnection =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  typeof value.sourceNodeId === 'string' &&
  typeof value.targetNodeId === 'string' &&
  typeof value.sourcePinId === 'string' &&
  typeof value.targetPinId === 'string' &&
  typeof value.relation === 'string' &&
  typeof value.label === 'string' &&
  isRecord(value.metadata) &&
  isRecord(value.ai) &&
  isRecord(value.physics) &&
  isRecord(value.appearance);

const panelIds: BoardPanelId[] = ['library', 'inspector', 'timeline', 'filters', 'case-details', 'shortcuts'];

const isPanelId = (value: unknown): value is BoardPanelId =>
  typeof value === 'string' && panelIds.includes(value as BoardPanelId);

const sanitizePanels = (value: unknown): BoardPanelState => {
  if (!isRecord(value)) return { ...DEFAULT_PANELS };
  return {
    library: typeof value.library === 'boolean' ? value.library : DEFAULT_PANELS.library,
    inspector: typeof value.inspector === 'boolean' ? value.inspector : DEFAULT_PANELS.inspector,
    timeline: typeof value.timeline === 'boolean' ? value.timeline : DEFAULT_PANELS.timeline,
    filters: typeof value.filters === 'boolean' ? value.filters : DEFAULT_PANELS.filters,
    'case-details': typeof value['case-details'] === 'boolean' ? value['case-details'] : DEFAULT_PANELS['case-details'],
    shortcuts: typeof value.shortcuts === 'boolean' ? value.shortcuts : DEFAULT_PANELS.shortcuts,
  };
};

const sanitizeGraph = (
  nodesValue: unknown,
  connectionsValue: unknown,
): { nodes: EvidenceNode[]; connections: EvidenceConnection[] } | null => {
  if (!Array.isArray(nodesValue) || !Array.isArray(connectionsValue)) return null;

  const seenNodes = new Set<string>();
  const nodes = nodesValue
    .filter(isEvidenceNode)
    .filter((node) => {
      if (seenNodes.has(node.id)) return false;
      seenNodes.add(node.id);
      return true;
    })
    .slice(0, 5_000)
    .map(clone);
  if (nodes.length !== nodesValue.length) return null;

  const nodeIds = new Set(nodes.map((node) => node.id));
  const seenConnections = new Set<string>();
  const connections = connectionsValue
    .filter(isEvidenceConnection)
    .filter((connection) => {
      if (
        seenConnections.has(connection.id) ||
        !nodeIds.has(connection.sourceNodeId) ||
        !nodeIds.has(connection.targetNodeId) ||
        connection.sourceNodeId === connection.targetNodeId
      ) {
        return false;
      }
      seenConnections.add(connection.id);
      return true;
    })
    .slice(0, 10_000)
    .map(clone);
  if (connections.length !== connectionsValue.length) return null;

  return { nodes, connections };
};

const sanitizeDocument = (value: unknown): BoardDocument | null => {
  if (!isRecord(value) || !isCaseFile(value.caseFile) || !isBounds(value.bounds)) return null;
  const graph = sanitizeGraph(value.nodes, value.connections);
  if (!graph) return null;

  return {
    schemaVersion: BOARD_SCHEMA_VERSION,
    caseFile: clone(value.caseFile),
    bounds: clone(value.bounds),
    nodes: graph.nodes,
    connections: graph.connections,
    savedAt: typeof value.savedAt === 'string' ? value.savedAt : new Date().toISOString(),
  };
};

const initialPersistedState = (): PersistedBoardState => ({
  schemaVersion: BOARD_SCHEMA_VERSION,
  caseFile: clone(initialCaseFile),
  bounds: clone(BOARD_BOUNDS),
  nodes: clone(initialEvidenceNodes),
  connections: clone(initialConnections),
  panels: { ...DEFAULT_PANELS },
  activePanel: 'inspector',
  viewport: clone(DEFAULT_VIEWPORT),
});

const sanitizePersistedState = (value: unknown): PersistedBoardState | null => {
  if (!isRecord(value) || !isCaseFile(value.caseFile) || !isBounds(value.bounds)) return null;
  const graph = sanitizeGraph(value.nodes, value.connections);
  if (!graph) return null;

  const viewport = isRecord(value.viewport) && isVec2(value.viewport.target) && isFiniteNumber(value.viewport.zoom)
    ? { target: [...value.viewport.target] as Vec2, zoom: clamp(value.viewport.zoom, 0.35, 4) }
    : clone(DEFAULT_VIEWPORT);

  return {
    schemaVersion: BOARD_SCHEMA_VERSION,
    caseFile: clone(value.caseFile),
    bounds: clone(value.bounds),
    nodes: graph.nodes,
    connections: graph.connections,
    panels: sanitizePanels(value.panels),
    activePanel: value.activePanel === null || isPanelId(value.activePanel) ? value.activePanel : 'inspector',
    viewport,
  };
};

export const parseBoardDocument = (source: string | BoardDocument): BoardDocument | null => {
  try {
    const value: unknown = typeof source === 'string' ? JSON.parse(source) : source;
    return sanitizeDocument(value);
  } catch {
    return null;
  }
};

export const serializeBoardDocument = (document: BoardDocument, pretty = false): string =>
  JSON.stringify(document, null, pretty ? 2 : undefined);

const persistedStorage = createJSONStorage<PersistedBoardState>(() => {
  if (typeof window === 'undefined') throw new Error('localStorage is unavailable outside the browser');
  return window.localStorage;
});

export const useBoardStore = create<BoardStore>()(
  persist<BoardStore, [], [], PersistedBoardState>(
    (set, get) => ({
      caseFile: clone(initialCaseFile),
      bounds: clone(BOARD_BOUNDS),
      nodes: clone(initialEvidenceNodes),
      connections: clone(initialConnections),

      selectedNodeIds: ['scene-loft-4b'],
      hoveredNodeId: null,
      mode: 'select',
      connectionDraft: null,
      lasso: null,

      panels: { ...DEFAULT_PANELS },
      activePanel: 'inspector',
      viewport: clone(DEFAULT_VIEWPORT),
      hasHydrated: false,

      history: { past: [], future: [], limit: HISTORY_LIMIT },
      transactionSnapshot: null,

      selectNode: (nodeId, rawOptions) => {
        const options = normalizeSelectionOptions(rawOptions);
        set((state) => ({
          selectedNodeIds: resolveSelection(
            state.selectedNodeIds,
            [nodeId],
            new Set(state.nodes.map((node) => node.id)),
            options,
          ),
        }));
      },

      selectNodes: (nodeIds, options = {}) => {
        set((state) => ({
          selectedNodeIds: resolveSelection(
            state.selectedNodeIds,
            nodeIds,
            new Set(state.nodes.map((node) => node.id)),
            options,
          ),
        }));
      },

      toggleNodeSelection: (nodeId) => get().selectNode(nodeId, { additive: true, toggle: true }),
      clearSelection: () => set({ selectedNodeIds: [] }),
      setHoveredNode: (nodeId) => set({ hoveredNodeId: nodeId }),

      setMode: (mode) =>
        set((state) => ({
          mode,
          connectionDraft: mode === 'connect' ? state.connectionDraft : null,
          lasso: mode === 'lasso' ? state.lasso : null,
        })),

      startLasso: (point) => set({ mode: 'lasso', lasso: { start: [...point], current: [...point] } }),
      updateLasso: (point) =>
        set((state) => (state.lasso ? { lasso: { ...state.lasso, current: [...point] } } : {})),
      finishLasso: (nodeIds, options = {}) =>
        set((state) => ({
          selectedNodeIds: resolveSelection(
            state.selectedNodeIds,
            nodeIds,
            new Set(state.nodes.map((node) => node.id)),
            options,
          ),
          lasso: null,
          mode: 'select',
        })),
      cancelLasso: () => set({ lasso: null, mode: 'select' }),

      beginConnection: (sourceNodeId, requestedPinId) => {
        const state = get();
        const sourceNode = state.nodes.find((node) => node.id === sourceNodeId);
        const sourcePinId = findPinId(sourceNode, requestedPinId);
        if (!sourceNode || !sourcePinId) return false;

        set({
          mode: 'connect',
          connectionDraft: {
            sourceNodeId,
            sourcePinId,
            startedAt: Date.now(),
          },
        });
        return true;
      },

      beginConnectionFromSelection: (sourcePinId) => {
        const sourceNodeId = get().selectedNodeIds[0];
        return sourceNodeId ? get().beginConnection(sourceNodeId, sourcePinId) : false;
      },

      updateConnectionPointer: (pointerWorld) =>
        set((state) =>
          state.connectionDraft
            ? { connectionDraft: { ...state.connectionDraft, pointerWorld: [...pointerWorld] } }
            : {},
        ),

      completeConnection: (targetNodeId, targetPinId, options = {}) => {
        const state = get();
        const pending = state.connectionDraft;
        if (!pending || pending.sourceNodeId === targetNodeId) return null;

        const connection = createEvidenceConnection(
          {
            sourceNodeId: pending.sourceNodeId,
            targetNodeId,
            sourcePinId: pending.sourcePinId,
            targetPinId,
            ...options,
          },
          state.nodes,
          state.caseFile.id,
        );
        if (!connection) return null;

        set((current) => ({
          connections: [...current.connections, connection],
          history: historyAfterMutation(current),
          connectionDraft: null,
          mode: 'select',
        }));
        return connection.id;
      },

      handlePinClick: (nodeId, pinId) => {
        if (!get().connectionDraft) {
          get().beginConnection(nodeId, pinId);
          return null;
        }
        return get().completeConnection(nodeId, pinId);
      },

      cancelConnection: () => set({ connectionDraft: null, mode: 'select' }),

      addNode: (draft) => {
        let node = createEvidenceNode(draft, get().caseFile.id);
        if (get().nodes.some((existing) => existing.id === node.id)) {
          node = createEvidenceNode({ ...draft, id: undefined }, get().caseFile.id);
        }
        set((state) => ({
          nodes: [...state.nodes, node],
          selectedNodeIds: [node.id],
          history: historyAfterMutation(state),
        }));
        return node.id;
      },

      moveNode: (nodeId, position, options) =>
        set((state) => {
          const node = state.nodes.find((candidate) => candidate.id === nodeId);
          if (!node || node.locked || vectorsEqual(node.position, position)) return {};

          return {
            nodes: state.nodes.map((candidate) =>
              candidate.id === nodeId
                ? {
                    ...candidate,
                    position: [...position],
                    metadata: { ...candidate.metadata, updatedAt: new Date().toISOString() },
                  }
                : candidate,
            ),
            history: historyAfterMutation(state, options),
          };
        }),

      moveNodes: (nodeIds, delta, options) =>
        set((state) => {
          const ids = new Set(nodeIds);
          const movable = state.nodes.some((node) => ids.has(node.id) && !node.locked);
          if (!movable || (delta[0] === 0 && delta[1] === 0 && delta[2] === 0)) return {};
          const timestamp = new Date().toISOString();

          return {
            nodes: state.nodes.map((node) =>
              ids.has(node.id) && !node.locked
                ? {
                    ...node,
                    position: [
                      node.position[0] + delta[0],
                      node.position[1] + delta[1],
                      node.position[2] + delta[2],
                    ],
                    metadata: { ...node.metadata, updatedAt: timestamp },
                  }
                : node,
            ),
            history: historyAfterMutation(state, options),
          };
        }),

      moveSelectedNodes: (delta, options) => get().moveNodes(get().selectedNodeIds, delta, options),

      updateNode: (nodeId, patch, options) =>
        set((state) => {
          const existing = state.nodes.find((node) => node.id === nodeId);
          if (!existing) return {};

          const next: EvidenceNode = {
            ...existing,
            ...clone(patch),
            position: patch.position ? [...patch.position] : existing.position,
            rotation: patch.rotation ? [...patch.rotation] : existing.rotation,
            dimensions: { ...existing.dimensions, ...patch.dimensions },
            pins: patch.pins ? clone(patch.pins) : existing.pins,
            visual: { ...existing.visual, ...patch.visual },
            metadata: {
              ...existing.metadata,
              ...patch.metadata,
              updatedAt: patch.metadata?.updatedAt ?? new Date().toISOString(),
              tags: patch.metadata?.tags ? [...patch.metadata.tags] : existing.metadata.tags,
              notes: patch.metadata?.notes ? [...patch.metadata.notes] : existing.metadata.notes,
              chainOfCustody: patch.metadata?.chainOfCustody
                ? clone(patch.metadata.chainOfCustody)
                : existing.metadata.chainOfCustody,
              custom: patch.metadata?.custom ? clone(patch.metadata.custom) : existing.metadata.custom,
            },
            ai: {
              ...existing.ai,
              ...patch.ai,
              entities: patch.ai?.entities ? clone(patch.ai.entities) : existing.ai.entities,
              annotations: patch.ai?.annotations ? clone(patch.ai.annotations) : existing.ai.annotations,
              hypothesisIds: patch.ai?.hypothesisIds ? [...patch.ai.hypothesisIds] : existing.ai.hypothesisIds,
              custom: patch.ai?.custom ? clone(patch.ai.custom) : existing.ai.custom,
            },
          };

          return {
            nodes: state.nodes.map((node) => (node.id === nodeId ? next : node)),
            history: historyAfterMutation(state, options),
          };
        }),

      duplicateNode: (nodeId, offset) => get().duplicateNodes([nodeId], offset)[0] ?? null,

      duplicateNodes: (requestedIds, offset = [0.36, -0.34, 0.015]) => {
        const state = get();
        const ids = new Set(requestedIds?.length ? requestedIds : state.selectedNodeIds);
        const originals = state.nodes.filter((node) => ids.has(node.id));
        if (!originals.length) return [];

        const nodeIdMap = new Map<NodeId, NodeId>();
        const pinIdMap = new Map<PinId, PinId>();
        const timestamp = new Date().toISOString();
        const duplicates = originals.map((original) => {
          const id = createId('node');
          nodeIdMap.set(original.id, id);
          const duplicate = clone(original);
          duplicate.id = id;
          duplicate.title = `${original.title} copy`;
          duplicate.position = [
            original.position[0] + offset[0],
            original.position[1] + offset[1],
            original.position[2] + offset[2],
          ];
          duplicate.metadata = {
            ...duplicate.metadata,
            evidenceNumber: undefined,
            status: 'unreviewed',
            createdAt: timestamp,
            updatedAt: timestamp,
            createdBy: 'Current investigator',
            chainOfCustody: [],
          };
          duplicate.pins = duplicate.pins.map((pin, index) => {
            const idForPin = `${id}-pin-${index + 1}`;
            pinIdMap.set(pin.id, idForPin);
            return { ...pin, id: idForPin };
          });
          return duplicate;
        });

        const duplicatedConnections = state.connections.flatMap((connection) => {
          const sourceNodeId = nodeIdMap.get(connection.sourceNodeId);
          const targetNodeId = nodeIdMap.get(connection.targetNodeId);
          if (!sourceNodeId || !targetNodeId) return [];

          return [
            {
              ...clone(connection),
              id: createId('connection'),
              sourceNodeId,
              targetNodeId,
              sourcePinId: pinIdMap.get(connection.sourcePinId) ?? `${sourceNodeId}-pin-1`,
              targetPinId: pinIdMap.get(connection.targetPinId) ?? `${targetNodeId}-pin-1`,
              metadata: {
                ...clone(connection.metadata),
                createdAt: timestamp,
                updatedAt: timestamp,
                createdBy: 'Current investigator',
                evidenceBasis: [sourceNodeId, targetNodeId],
              },
            } satisfies EvidenceConnection,
          ];
        });
        const duplicateIds = duplicates.map((node) => node.id);

        set((current) => ({
          nodes: [...current.nodes, ...duplicates],
          connections: [...current.connections, ...duplicatedConnections],
          selectedNodeIds: duplicateIds,
          history: historyAfterMutation(current),
        }));
        return duplicateIds;
      },

      deleteNode: (nodeId) => get().deleteNodes([nodeId]),

      deleteNodes: (requestedIds) =>
        set((state) => {
          const ids = new Set(requestedIds?.length ? requestedIds : state.selectedNodeIds);
          if (!ids.size || !state.nodes.some((node) => ids.has(node.id))) return {};

          return {
            nodes: state.nodes.filter((node) => !ids.has(node.id)),
            connections: state.connections.filter(
              (connection) => !ids.has(connection.sourceNodeId) && !ids.has(connection.targetNodeId),
            ),
            selectedNodeIds: state.selectedNodeIds.filter((id) => !ids.has(id)),
            hoveredNodeId: state.hoveredNodeId && ids.has(state.hoveredNodeId) ? null : state.hoveredNodeId,
            connectionDraft:
              state.connectionDraft && ids.has(state.connectionDraft.sourceNodeId) ? null : state.connectionDraft,
            history: historyAfterMutation(state),
          };
        }),

      deleteSelected: () => get().deleteNodes(get().selectedNodeIds),

      addConnection: (draft) => {
        const state = get();
        let connection = createEvidenceConnection(draft, state.nodes, state.caseFile.id);
        if (!connection) return null;
        if (state.connections.some((candidate) => candidate.id === connection?.id)) {
          connection = createEvidenceConnection({ ...draft, id: undefined }, state.nodes, state.caseFile.id);
        }
        if (!connection) return null;

        set((current) => ({
          connections: [...current.connections, connection as EvidenceConnection],
          history: historyAfterMutation(current),
        }));
        return connection.id;
      },

      updateConnection: (connectionId, patch) =>
        set((state) => {
          const existing = state.connections.find((connection) => connection.id === connectionId);
          if (!existing) return {};

          const next: EvidenceConnection = {
            ...existing,
            ...clone(patch),
            metadata: {
              ...existing.metadata,
              ...patch.metadata,
              updatedAt: patch.metadata?.updatedAt ?? new Date().toISOString(),
              notes: patch.metadata?.notes ? [...patch.metadata.notes] : existing.metadata.notes,
              evidenceBasis: patch.metadata?.evidenceBasis
                ? [...patch.metadata.evidenceBasis]
                : existing.metadata.evidenceBasis,
              custom: patch.metadata?.custom ? clone(patch.metadata.custom) : existing.metadata.custom,
            },
            ai: {
              ...existing.ai,
              ...patch.ai,
              relatedHypothesisIds: patch.ai?.relatedHypothesisIds
                ? [...patch.ai.relatedHypothesisIds]
                : existing.ai.relatedHypothesisIds,
              annotations: patch.ai?.annotations ? clone(patch.ai.annotations) : existing.ai.annotations,
              custom: patch.ai?.custom ? clone(patch.ai.custom) : existing.ai.custom,
            },
            physics: { ...existing.physics, ...patch.physics },
            appearance: { ...existing.appearance, ...patch.appearance },
          };

          return {
            connections: state.connections.map((connection) =>
              connection.id === connectionId ? next : connection,
            ),
            history: historyAfterMutation(state),
          };
        }),

      removeConnection: (connectionId) => get().removeConnections([connectionId]),

      removeConnections: (connectionIds) =>
        set((state) => {
          const ids = new Set(connectionIds);
          if (!state.connections.some((connection) => ids.has(connection.id))) return {};
          return {
            connections: state.connections.filter((connection) => !ids.has(connection.id)),
            history: historyAfterMutation(state),
          };
        }),

      updateCaseFile: (patch) =>
        set((state) => ({
          caseFile: {
            ...state.caseFile,
            ...clone(patch),
            tags: patch.tags ? [...patch.tags] : state.caseFile.tags,
            custom: patch.custom ? clone(patch.custom) : state.caseFile.custom,
            updatedAt: patch.updatedAt ?? new Date().toISOString(),
          },
          history: historyAfterMutation(state),
        })),

      setPanelOpen: (panel, open) =>
        set((state) => ({
          panels: { ...state.panels, [panel]: open },
          activePanel: open ? panel : state.activePanel === panel ? null : state.activePanel,
        })),

      togglePanel: (panel) => get().setPanelOpen(panel, !get().panels[panel]),
      closePanels: () => set({ panels: { ...DEFAULT_PANELS, inspector: false }, activePanel: null }),

      setViewport: (viewport) =>
        set((state) => ({
          viewport: {
            target: viewport.target ? [...viewport.target] : state.viewport.target,
            zoom: viewport.zoom === undefined ? state.viewport.zoom : clamp(viewport.zoom, 0.35, 4),
          },
        })),
      resetViewport: () => set({ viewport: clone(DEFAULT_VIEWPORT) }),

      beginTransaction: () =>
        set((state) =>
          state.transactionSnapshot ? {} : { transactionSnapshot: snapshotFromState(state) },
        ),

      commitTransaction: () =>
        set((state) => {
          const baseline = state.transactionSnapshot;
          if (!baseline) return {};
          const current = snapshotFromState(state);
          if (snapshotContentEquals(baseline, current)) return { transactionSnapshot: null };

          return {
            history: {
              ...state.history,
              past: [...state.history.past, baseline].slice(-state.history.limit),
              future: [],
            },
            transactionSnapshot: null,
          };
        }),

      cancelTransaction: () =>
        set((state) =>
          state.transactionSnapshot
            ? {
                ...restoreSnapshot(state.transactionSnapshot),
                transactionSnapshot: null,
              }
            : {},
        ),

      undo: () =>
        set((state) => {
          const previous = state.history.past[state.history.past.length - 1];
          if (!previous) return {};
          const present = snapshotFromState(state);

          return {
            ...restoreSnapshot(previous),
            hoveredNodeId: null,
            connectionDraft: null,
            lasso: null,
            mode: 'select',
            transactionSnapshot: null,
            history: {
              ...state.history,
              past: state.history.past.slice(0, -1),
              future: [present, ...state.history.future].slice(0, state.history.limit),
            },
          };
        }),

      redo: () =>
        set((state) => {
          const next = state.history.future[0];
          if (!next) return {};
          const present = snapshotFromState(state);

          return {
            ...restoreSnapshot(next),
            hoveredNodeId: null,
            connectionDraft: null,
            lasso: null,
            mode: 'select',
            transactionSnapshot: null,
            history: {
              ...state.history,
              past: [...state.history.past, present].slice(-state.history.limit),
              future: state.history.future.slice(1),
            },
          };
        }),

      canUndo: () => get().history.past.length > 0,
      canRedo: () => get().history.future.length > 0,
      clearHistory: () => set((state) => ({ history: { ...state.history, past: [], future: [] } })),

      exportDocument: () => {
        const state = get();
        return clone({
          schemaVersion: BOARD_SCHEMA_VERSION,
          caseFile: state.caseFile,
          bounds: state.bounds,
          nodes: state.nodes,
          connections: state.connections,
          savedAt: new Date().toISOString(),
        });
      },

      serializeBoard: (pretty = false) => serializeBoardDocument(get().exportDocument(), pretty),

      importBoard: (source) => {
        const document = parseBoardDocument(source);
        if (!document) return false;

        set((state) => ({
          caseFile: document.caseFile,
          bounds: document.bounds,
          nodes: document.nodes,
          connections: document.connections,
          selectedNodeIds: [],
          hoveredNodeId: null,
          connectionDraft: null,
          lasso: null,
          mode: 'select',
          transactionSnapshot: null,
          history: historyAfterMutation(state),
        }));
        return true;
      },

      resetBoard: () =>
        set((state) => ({
          caseFile: clone(initialCaseDocument.caseFile),
          bounds: clone(initialCaseDocument.bounds),
          nodes: clone(initialCaseDocument.nodes),
          connections: clone(initialCaseDocument.connections),
          selectedNodeIds: ['scene-loft-4b'],
          hoveredNodeId: null,
          connectionDraft: null,
          lasso: null,
          mode: 'select',
          transactionSnapshot: null,
          history: historyAfterMutation(state),
        })),

      setHasHydrated: (hasHydrated) => set({ hasHydrated }),
    }),
    {
      name: STORAGE_KEY,
      version: BOARD_SCHEMA_VERSION,
      storage: persistedStorage,
      partialize: (state): PersistedBoardState => ({
        schemaVersion: BOARD_SCHEMA_VERSION,
        caseFile: state.caseFile,
        bounds: state.bounds,
        nodes: state.nodes,
        connections: state.connections,
        panels: state.panels,
        activePanel: state.activePanel,
        viewport: state.viewport,
      }),
      migrate: (persistedState) => sanitizePersistedState(persistedState) ?? initialPersistedState(),
      merge: (persistedState, currentState) => {
        const restored = sanitizePersistedState(persistedState);
        if (!restored) return currentState;

        return {
          ...currentState,
          caseFile: restored.caseFile,
          bounds: restored.bounds,
          nodes: restored.nodes,
          connections: restored.connections,
          panels: restored.panels,
          activePanel: restored.activePanel,
          viewport: restored.viewport,
          selectedNodeIds: [],
          hoveredNodeId: null,
          connectionDraft: null,
          lasso: null,
          history: { past: [], future: [], limit: HISTORY_LIMIT },
          transactionSnapshot: null,
        };
      },
      onRehydrateStorage: () => (state, error) => {
        if (!error) state?.setHasHydrated(true);
      },
    },
  ),
);

export const selectSelectedNodes = (state: BoardStore): EvidenceNode[] => {
  const selected = new Set(state.selectedNodeIds);
  return state.nodes.filter((node) => selected.has(node.id));
};

export const selectSelectedNode = (state: BoardStore): EvidenceNode | null =>
  state.nodes.find((node) => node.id === state.selectedNodeIds[0]) ?? null;

export const selectHoveredNode = (state: BoardStore): EvidenceNode | null =>
  state.nodes.find((node) => node.id === state.hoveredNodeId) ?? null;

export const selectNodeById = (nodeId: NodeId) => (state: BoardStore): EvidenceNode | undefined =>
  state.nodes.find((node) => node.id === nodeId);

export const selectConnectionsForNode = (nodeId: NodeId) => (state: BoardStore): EvidenceConnection[] =>
  state.connections.filter(
    (connection) => connection.sourceNodeId === nodeId || connection.targetNodeId === nodeId,
  );

export const selectCanUndo = (state: BoardStore): boolean => state.history.past.length > 0;
export const selectCanRedo = (state: BoardStore): boolean => state.history.future.length > 0;
