import type {
  BoardBounds,
  BoardDocument,
  CaseFile,
  ConnectionAIData,
  ConnectionMetadata,
  ConnectionRelation,
  ConnectionStatus,
  ConnectionStrength,
  EvidenceAIData,
  EvidenceConnection,
  EvidenceContent,
  EvidenceDimensions,
  EvidenceMetadata,
  EvidenceNode,
  EvidencePriority,
  EvidenceType,
  EvidenceVisual,
  PinColor,
  RopeAppearance,
  RopeMaterial,
  RopePhysics,
  Vec3,
} from '../types';

export const BOARD_SCHEMA_VERSION = 1;
export const BLACKWOOD_CASE_ID = 'case-blackwood-47';

export const BOARD_BOUNDS: BoardBounds = {
  width: 15,
  height: 8,
  depth: 0.34,
  safeMargin: 0.34,
};

const CREATED_BY = 'Det. Elena R. Parker';
const CASE_CREATED_AT = '2023-10-12T23:41:00-04:00';
const CASE_UPDATED_AT = '2026-06-28T19:17:00-04:00';

export const initialCaseFile: CaseFile = {
  id: BLACKWOOD_CASE_ID,
  caseNumber: 'BW-47-0924',
  title: 'The Blackwood Dossier',
  subtitle: 'Death at Loft 4B',
  status: 'cold',
  classification: 'confidential',
  leadInvestigator: CREATED_BY,
  location: 'Blackwood Building, 47 Mercer Street, New York',
  openedAt: CASE_CREATED_AT,
  updatedAt: CASE_UPDATED_AT,
  summary:
    'Technology executive Richard Blackwood was found dead in his locked fourth-floor loft. The scene suggests a staged burglary, but trace evidence and a disputed witness timeline point inward.',
  tags: ['homicide', 'cold case', 'locked room', 'financial crime', 'trace evidence'],
  custom: {
    division: 'Major Crimes — Cold Case Review',
    clearanceCode: 'OBSIDIAN-4',
    archiveBox: 'CCU-19-884',
  },
};

const defaultAI = (summary?: string): EvidenceAIData => ({
  summary,
  entities: [],
  annotations: [],
  hypothesisIds: [],
  reviewStatus: 'human-reviewed',
  custom: {},
});

const makeMetadata = (
  evidenceNumber: string,
  tags: string[],
  confidence: number,
  priority: EvidencePriority,
  overrides: Partial<EvidenceMetadata> = {},
): EvidenceMetadata => ({
  caseId: BLACKWOOD_CASE_ID,
  evidenceNumber,
  status: 'active',
  priority,
  classification: 'confidential',
  confidence,
  tags,
  notes: [],
  createdAt: CASE_CREATED_AT,
  updatedAt: CASE_UPDATED_AT,
  createdBy: CREATED_BY,
  chainOfCustody: [],
  custom: {},
  ...overrides,
});

const visualFor = (
  paper: EvidenceVisual['paper'],
  seed: number,
  overrides: Partial<EvidenceVisual> = {},
): EvidenceVisual => ({
  paper,
  paperColor: paper === 'newsprint' ? '#d7c49a' : paper === 'sticky' ? '#d5b95d' : '#d8d0bd',
  inkColor: '#1d1b18',
  roughness: paper === 'photographic' ? 0.34 : 0.78,
  metalness: 0,
  opacity: 1,
  curl: 0.035,
  bend: 0.018,
  cornerRadius: paper === 'sticky' ? 0.025 : 0.018,
  shadowStrength: 0.62,
  wear: 0.22,
  seed,
  ...overrides,
});

interface NodeSeed {
  id: string;
  type: EvidenceType;
  title: string;
  subtitle?: string;
  position: Vec3;
  rotation?: Vec3;
  dimensions: EvidenceDimensions;
  content: EvidenceContent;
  visual: EvidenceVisual;
  metadata: EvidenceMetadata;
  ai?: EvidenceAIData;
  pinColor?: PinColor;
}

const makeNode = (seed: NodeSeed): EvidenceNode => ({
  id: seed.id,
  type: seed.type,
  title: seed.title,
  subtitle: seed.subtitle,
  position: seed.position,
  rotation: seed.rotation ?? [0, 0, 0],
  scale: 1,
  dimensions: seed.dimensions,
  pins: [
    {
      id: `${seed.id}-pin`,
      position: [0, seed.dimensions.height * 0.42, seed.dimensions.depth * 0.5 + 0.055],
      color: seed.pinColor ?? 'red',
      style: 'push-pin',
      radius: 0.085,
    },
  ],
  content: seed.content,
  visual: seed.visual,
  metadata: seed.metadata,
  ai: seed.ai ?? defaultAI(),
  locked: false,
  hidden: false,
});

/**
 * Hand-composed against a 15 × 8 board. The centre crime-scene photograph is
 * the visual hub, while people form a loose perimeter and paper evidence fills
 * the negative space without looking grid-aligned.
 */
export const initialEvidenceNodes: EvidenceNode[] = [
  makeNode({
    id: 'scene-loft-4b',
    type: 'photograph',
    title: 'Crime Scene — Loft 4B',
    subtitle: 'Primary scene · 23:58',
    position: [-0.35, 0.38, 0.19],
    rotation: [-0.012, 0.018, -0.018],
    dimensions: { width: 2.34, height: 1.66, depth: 0.055 },
    content: {
      kind: 'photograph',
      imageUrl: '/evidence/forensic-ledger-tabletop.png',
      alt: 'A dim industrial loft with an overturned chair, a low table, and a warm lamp beside the far window.',
      caption: 'Overall view facing the north windows. No obvious point of forced entry.',
      photographer: 'Crime Scene Unit 12',
      takenAt: '2023-10-12T23:58:00-04:00',
      camera: 'Nikon D850 · 28 mm',
    },
    visual: visualFor('photographic', 1047, {
      paperColor: '#e5dfd2',
      roughness: 0.29,
      curl: 0.026,
      shadowStrength: 0.83,
      wear: 0.11,
    }),
    metadata: makeMetadata('BW47-P001', ['crime scene', 'loft', 'interior', 'primary'], 0.99, 'critical', {
      occurredAt: {
        start: '2023-10-12T22:00:00-04:00',
        end: '2023-10-12T23:41:00-04:00',
        precision: 'hour',
        timezone: 'America/New_York',
      },
      geo: {
        label: 'Blackwood Building — Loft 4B',
        address: '47 Mercer Street, New York, NY',
        latitude: 40.72245,
        longitude: -74.00174,
      },
    }),
    ai: defaultAI('Primary scene image. The overturned chair and clean door hardware are inconsistent with a hurried burglary.'),
  }),

  makeNode({
    id: 'victim-richard-blackwood',
    type: 'person',
    title: 'Richard Blackwood',
    subtitle: 'Victim · Founder & CEO',
    position: [-4.86, -2.56, 0.21],
    rotation: [-0.01, -0.014, 0.026],
    dimensions: { width: 1.44, height: 1.78, depth: 0.07 },
    content: {
      kind: 'person',
      fullName: 'Richard Elias Blackwood',
      role: 'victim',
      occupation: 'Founder and CEO, Blackwood Systems',
      dateOfBirth: '1966-04-19',
      status: 'Deceased — blunt-force trauma',
      lastKnownLocation: 'Loft 4B, Blackwood Building',
    },
    visual: visualFor('card', 2231, { paperColor: '#c7b89d', accentColor: '#8f2d27', wear: 0.37 }),
    metadata: makeMetadata('BW47-PER-01', ['victim', 'executive', 'Blackwood Systems'], 1, 'critical', {
      occurredAt: {
        start: '2023-10-12T21:50:00-04:00',
        end: '2023-10-12T22:20:00-04:00',
        precision: 'approximate',
        timezone: 'America/New_York',
        source: 'Medical examiner interval',
      },
    }),
    ai: defaultAI('Victim. Board minutes indicate he intended to disclose accounting irregularities the following morning.'),
    pinColor: 'brass',
  }),

  makeNode({
    id: 'suspect-marcus-lowell',
    type: 'suspect',
    title: 'Marcus Lowell',
    subtitle: 'Person of interest · Co-founder',
    position: [5.22, 2.13, 0.22],
    rotation: [-0.015, 0.01, -0.021],
    dimensions: { width: 1.42, height: 1.78, depth: 0.07 },
    content: {
      kind: 'person',
      fullName: 'Marcus Adrian Lowell',
      role: 'person-of-interest',
      portraitUrl: '/evidence/person-of-interest-portrait.png',
      occupation: 'Chief Strategy Officer, Blackwood Systems',
      dateOfBirth: '1972-11-03',
      aliases: ['M. Lowell'],
      lastKnownLocation: 'Lowell residence, 21:32 (claimed)',
      status: 'Interviewed · counsel present',
    },
    visual: visualFor('card', 3119, { paperColor: '#cdbfa8', accentColor: '#9c3b30', wear: 0.24 }),
    metadata: makeMetadata('BW47-PER-02', ['person of interest', 'co-founder', 'financial motive'], 0.82, 'critical'),
    ai: defaultAI('Lowell stood to gain voting control after Blackwood’s death. His stated departure time conflicts with garage telemetry.'),
    pinColor: 'black',
  }),

  makeNode({
    id: 'witness-nadia-carter',
    type: 'person',
    title: 'Nadia Carter',
    subtitle: 'Witness · Unit 4A',
    position: [5.02, -0.72, 0.205],
    rotation: [-0.008, 0.016, 0.018],
    dimensions: { width: 1.42, height: 1.74, depth: 0.065 },
    content: {
      kind: 'person',
      fullName: 'Nadia Elise Carter',
      role: 'witness',
      occupation: 'Architectural conservator',
      dateOfBirth: '1987-07-14',
      lastKnownLocation: 'Apartment 4A, opposite the scene',
      status: 'Cooperative · statement amended once',
    },
    visual: visualFor('card', 4217, { paperColor: '#c8baa3', accentColor: '#4d6570', wear: 0.2 }),
    metadata: makeMetadata('BW47-PER-03', ['witness', 'neighbor', 'timeline'], 0.73, 'high'),
    ai: defaultAI('Witness heard a heavy impact near 22:00. Her first statement omitted seeing the service elevator illuminated.'),
    pinColor: 'blue',
  }),

  makeNode({
    id: 'associate-dylan-mercer',
    type: 'suspect',
    title: 'Dylan Mercer',
    subtitle: 'Associate · Security consultant',
    position: [2.64, -2.61, 0.215],
    rotation: [-0.016, -0.008, -0.024],
    dimensions: { width: 1.42, height: 1.72, depth: 0.07 },
    content: {
      kind: 'person',
      fullName: 'Dylan James Mercer',
      role: 'associate',
      occupation: 'Private security consultant',
      dateOfBirth: '1979-01-26',
      aliases: ['D. M.'],
      lastKnownLocation: 'Mercer Security offices, 21:45 (unverified)',
      status: 'Former Blackwood Systems contractor',
    },
    visual: visualFor('card', 5323, { paperColor: '#c5b69e', accentColor: '#654438', wear: 0.32 }),
    metadata: makeMetadata('BW47-PER-04', ['associate', 'security', 'access control'], 0.65, 'high'),
    ai: defaultAI('Mercer installed the loft access controller and retained an undocumented maintenance credential.'),
    pinColor: 'black',
  }),

  makeNode({
    id: 'clipping-daily-herald',
    type: 'newspaper',
    title: 'CEO Found Dead in Downtown Loft',
    subtitle: 'The Daily Herald · Oct 13, 2023',
    position: [0.22, 2.73, 0.175],
    rotation: [-0.009, 0.012, -0.012],
    dimensions: { width: 2.26, height: 1.38, depth: 0.038 },
    content: {
      kind: 'newspaper',
      publication: 'The Daily Herald',
      headline: 'TECH CEO FOUND DEAD IN DOWNTOWN LOFT',
      byline: 'J. Whitmore',
      publishedAt: '2023-10-13T06:10:00-04:00',
      body:
        'Richard Blackwood, founder of Blackwood Systems, was discovered late Thursday in his Mercer Street residence. Police would not comment on reports of missing company files.',
    },
    visual: visualFor('newsprint', 6173, { roughness: 0.91, curl: 0.052, bend: 0.035, wear: 0.43 }),
    metadata: makeMetadata('BW47-DOC-08', ['press', 'leak', 'missing files'], 0.52, 'medium', {
      source: 'Daily Herald morgue archive',
      classification: 'public',
    }),
    ai: defaultAI('Published before police disclosed the missing files, suggesting a source with direct case knowledge.'),
    pinColor: 'brass',
  }),

  makeNode({
    id: 'map-downtown-district',
    type: 'map',
    title: 'Downtown District',
    subtitle: 'Mercer St. access routes',
    position: [-4.66, 0.55, 0.175],
    rotation: [-0.015, 0.008, -0.035],
    dimensions: { width: 2.05, height: 1.52, depth: 0.042 },
    content: {
      kind: 'map',
      area: 'SoHo / Lower Manhattan',
      center: [40.72245, -74.00174],
      scale: '1:8,000',
      annotations: ['Blackwood Building', 'service-alley camera', 'garage exit', 'Lowell vehicle sighting'],
    },
    visual: visualFor('bond', 7013, { paperColor: '#bdb095', inkColor: '#42392f', wear: 0.49, bend: 0.046 }),
    metadata: makeMetadata('BW47-MAP-02', ['map', 'route', 'camera', 'vehicle'], 0.78, 'high', {
      geo: {
        label: 'Blackwood Building',
        address: '47 Mercer Street, New York, NY',
        latitude: 40.72245,
        longitude: -74.00174,
        radiusMeters: 850,
      },
    }),
    ai: defaultAI('The service alley offers an unobserved route between the private garage and the freight elevator.'),
    pinColor: 'brass',
  }),

  makeNode({
    id: 'fingerprint-f12',
    type: 'fingerprint',
    title: 'Latent Print F-12',
    subtitle: 'Partial loop · west window',
    position: [-2.72, 2.68, 0.19],
    rotation: [-0.012, -0.009, 0.022],
    dimensions: { width: 1.62, height: 1.1, depth: 0.05 },
    content: {
      kind: 'fingerprint',
      pattern: 'loop',
      comparisonId: 'AFIS-66-211',
      matchCandidate: 'Marcus Lowell',
      matchConfidence: 0.71,
      ridgeNotes: 'Nine corresponding ridge characteristics; substrate distortion prevents conclusive identification.',
    },
    visual: visualFor('bond', 8243, { paperColor: '#d1c7b1', inkColor: '#28251f', wear: 0.16 }),
    metadata: makeMetadata('BW47-FP-12', ['fingerprint', 'window', 'partial match'], 0.71, 'high', {
      collectedAt: '2023-10-13T01:22:00-04:00',
      collectedBy: 'CSI Lena Ortiz',
      chainOfCustody: [
        {
          id: 'custody-f12-1',
          timestamp: '2023-10-13T01:22:00-04:00',
          actor: 'CSI Lena Ortiz',
          action: 'collected',
          location: 'Loft 4B — west window',
        },
        {
          id: 'custody-f12-2',
          timestamp: '2023-10-13T04:08:00-04:00',
          actor: 'Latent Print Unit',
          action: 'examined',
          location: 'Central Laboratory',
        },
      ],
    }),
    ai: defaultAI('Partial latent print tentatively aligns with Lowell, but predates are possible because he visited the loft socially.'),
    pinColor: 'yellow',
  }),

  makeNode({
    id: 'evidence-black-fiber',
    type: 'evidence',
    title: 'Black Fiber',
    subtitle: 'Bag 14-8397 · window latch',
    position: [-2.77, -1.47, 0.205],
    rotation: [-0.01, 0.013, 0.028],
    dimensions: { width: 1.52, height: 1.18, depth: 0.08 },
    content: {
      kind: 'physical-evidence',
      category: 'fiber',
      description: 'Three black synthetic fibers recovered beneath the west window latch.',
      bagNumber: '14-8397',
      laboratory: 'Trace Materials Unit',
      analysis: 'Black para-aramid blend with red acrylic transfer; uncommon in consumer clothing.',
    },
    visual: visualFor('kraft', 9341, { paperColor: '#bca47d', inkColor: '#282017', wear: 0.46, opacity: 0.97 }),
    metadata: makeMetadata('BW47-TR-14', ['fiber', 'trace', 'window latch', 'para-aramid'], 0.88, 'critical', {
      collectedAt: '2023-10-13T00:46:00-04:00',
      collectedBy: 'Det. Elena R. Parker',
      chainOfCustody: [
        {
          id: 'custody-fiber-1',
          timestamp: '2023-10-13T00:46:00-04:00',
          actor: 'Det. Elena R. Parker',
          action: 'collected',
          location: 'Loft 4B — west window latch',
        },
        {
          id: 'custody-fiber-2',
          timestamp: '2023-10-13T02:14:00-04:00',
          actor: 'Property Clerk M. Soto',
          action: 'sealed',
          location: 'Property Intake',
        },
      ],
    }),
    ai: defaultAI('Fiber composition is consistent with protective security gloves issued by Mercer Security in 2023.'),
    pinColor: 'white',
  }),

  makeNode({
    id: 'statement-nadia-carter',
    type: 'document',
    title: 'Witness Statement',
    subtitle: 'N. Carter · first interview',
    position: [2.68, 0.66, 0.18],
    rotation: [-0.016, 0.006, 0.027],
    dimensions: { width: 1.76, height: 1.55, depth: 0.045 },
    content: {
      kind: 'document',
      documentType: 'statement',
      author: 'Det. Elena R. Parker',
      signedBy: ['Nadia Carter'],
      pageCount: 2,
      body:
        '“I heard one heavy thud at about ten. I thought it was furniture. A few minutes later the service elevator indicator was lit, but I did not hear its doors.”',
    },
    visual: visualFor('bond', 10211, { paperColor: '#d3c6aa', inkColor: '#30291f', curl: 0.06, bend: 0.048, wear: 0.31 }),
    metadata: makeMetadata('BW47-WS-03', ['statement', 'witness', 'service elevator', 'timeline'], 0.76, 'high', {
      occurredAt: {
        start: '2023-10-12T21:55:00-04:00',
        end: '2023-10-12T22:08:00-04:00',
        precision: 'approximate',
        timezone: 'America/New_York',
        source: 'Witness recollection',
      },
    }),
    ai: defaultAI('The amended elevator detail corroborates an access-controller event at 22:04 but weakens witness reliability.'),
    pinColor: 'brass',
  }),

  makeNode({
    id: 'plan-loft-4b',
    type: 'floor-plan',
    title: 'Loft 4B Floor Plan',
    subtitle: 'Renovation drawing · 1:100',
    position: [-0.18, -2.56, 0.17],
    rotation: [-0.014, -0.006, 0.034],
    dimensions: { width: 2.18, height: 1.42, depth: 0.04 },
    content: {
      kind: 'floor-plan',
      building: 'Blackwood Building',
      level: 'Fourth floor / Loft 4B',
      scale: '1:100',
      annotations: ['west window', 'service elevator', 'concealed utility chase', 'victim position'],
    },
    visual: visualFor('bond', 11317, { paperColor: '#c9bea5', inkColor: '#41453f', wear: 0.35, bend: 0.04 }),
    metadata: makeMetadata('BW47-PLN-04', ['floor plan', 'service elevator', 'utility chase', 'access'], 0.91, 'high'),
    ai: defaultAI('A concealed maintenance panel links the service-elevator vestibule to the loft utility chase.'),
    pinColor: 'brass',
  }),

  makeNode({
    id: 'note-financial-motive',
    type: 'sticky-note',
    title: 'Financial motive?',
    position: [-5.61, 2.77, 0.2],
    rotation: [-0.018, 0.011, -0.048],
    dimensions: { width: 1.08, height: 0.9, depth: 0.035 },
    content: {
      kind: 'sticky-note',
      text: 'MOTIVE?\nBoard vote Friday.\nWho benefits?',
      color: 'amber',
      handwriting: 'marker',
    },
    visual: visualFor('sticky', 12421, {
      paperColor: '#d3ae50',
      inkColor: '#2f291d',
      roughness: 0.84,
      curl: 0.09,
      bend: 0.075,
      cornerRadius: 0.03,
      wear: 0.18,
    }),
    metadata: makeMetadata('BW47-NOTE-11', ['motive', 'board vote', 'financial'], 0.58, 'medium', {
      classification: 'restricted',
      notes: ['Investigative working note — not evidence.'],
    }),
    ai: defaultAI('Working theory linking the scheduled board vote, the audit disclosure, and succession rights.'),
    pinColor: 'yellow',
  }),

  makeNode({
    id: 'photo-mercer-warehouse',
    type: 'photograph',
    title: 'Mercer Street Warehouse',
    subtitle: 'North elevation · 21:47',
    position: [-6.28, -0.76, 0.19],
    rotation: [-0.012, 0.014, -0.032],
    dimensions: { width: 1.82, height: 1.28, depth: 0.052 },
    content: {
      kind: 'photograph',
      imageUrl: '/evidence/warehouse-rain-night.png',
      alt: 'Rain-slicked brick warehouse exterior at night with one lit upper window.',
      caption: 'North elevation. Upper office light active 14 min after stated departure.',
      photographer: 'Traffic camera 7B',
      takenAt: '2023-10-12T21:47:00-04:00',
    },
    visual: visualFor('photographic', 13931, {
      paperColor: '#ded8cc',
      roughness: 0.3,
      curl: 0.03,
      shadowStrength: 0.8,
      wear: 0.16,
    }),
    metadata: makeMetadata('BW47-P009', ['warehouse', 'timeline', 'exterior', 'traffic camera'], 0.86, 'high'),
    ai: defaultAI('The upstairs office remained occupied after Lowell claimed he had left the Mercer Street block.'),
    pinColor: 'red',
  }),
];

const basePhysics: RopePhysics = {
  particleCount: 56,
  gravity: -1.35,
  damping: 0.982,
  stiffness: 0.88,
  stretch: 0.055,
  solverIterations: 7,
  windResponse: 0.12,
  sleepThreshold: 0.0018,
};

interface ConnectionSeed {
  id: string;
  source: string;
  target: string;
  relation: ConnectionRelation;
  label: string;
  confidence: number;
  strength: ConnectionStrength;
  status: ConnectionStatus;
  rationale: string;
  seed: number;
  material?: RopeMaterial;
  color?: string;
  temporal?: ConnectionMetadata['temporal'];
}

const makeConnection = (seed: ConnectionSeed): EvidenceConnection => {
  const appearance: RopeAppearance = {
    material: seed.material ?? 'red-yarn',
    color: seed.color ?? '#9f1f1e',
    radius: seed.material === 'twine' ? 0.031 : 0.026,
    fuzz: seed.material === 'nylon' ? 0.12 : 0.48,
    roughness: seed.material === 'nylon' ? 0.46 : 0.87,
    twist: 0.62,
    fiberDensity: 0.78,
    seed: seed.seed,
  };

  const metadata: ConnectionMetadata = {
    caseId: BLACKWOOD_CASE_ID,
    status: seed.status,
    confidence: seed.confidence,
    strength: seed.strength,
    direction: 'undirected',
    createdAt: CASE_UPDATED_AT,
    updatedAt: CASE_UPDATED_AT,
    createdBy: CREATED_BY,
    temporal: seed.temporal,
    notes: [],
    evidenceBasis: [seed.source, seed.target],
    custom: {},
  };

  const ai: ConnectionAIData = {
    rationale: seed.rationale,
    suggestedBy: 'human',
    reviewStatus: 'human-reviewed',
    relatedHypothesisIds: [],
    annotations: [],
    custom: {},
  };

  return {
    id: seed.id,
    sourceNodeId: seed.source,
    targetNodeId: seed.target,
    sourcePinId: `${seed.source}-pin`,
    targetPinId: `${seed.target}-pin`,
    relation: seed.relation,
    label: seed.label,
    metadata,
    ai,
    physics: { ...basePhysics },
    appearance,
  };
};

export const initialConnections: EvidenceConnection[] = [
  makeConnection({
    id: 'conn-scene-victim',
    source: 'scene-loft-4b',
    target: 'victim-richard-blackwood',
    relation: 'located-at',
    label: 'found at scene',
    confidence: 1,
    strength: 'critical',
    status: 'confirmed',
    rationale: 'The victim was documented in the loft by first responders and the medical examiner.',
    seed: 101,
  }),
  makeConnection({
    id: 'conn-scene-map',
    source: 'scene-loft-4b',
    target: 'map-downtown-district',
    relation: 'located-at',
    label: '47 Mercer St.',
    confidence: 0.99,
    strength: 'strong',
    status: 'confirmed',
    rationale: 'The map identifies the building and surrounding approach routes.',
    seed: 211,
    material: 'twine',
    color: '#8b6a42',
  }),
  makeConnection({
    id: 'conn-scene-statement',
    source: 'scene-loft-4b',
    target: 'statement-nadia-carter',
    relation: 'witnessed',
    label: 'heard impact',
    confidence: 0.76,
    strength: 'strong',
    status: 'supported',
    rationale: 'Carter heard a heavy impact during the medical examiner’s estimated death interval.',
    seed: 307,
    temporal: {
      start: '2023-10-12T21:55:00-04:00',
      end: '2023-10-12T22:08:00-04:00',
      precision: 'approximate',
      timezone: 'America/New_York',
    },
  }),
  makeConnection({
    id: 'conn-statement-witness',
    source: 'statement-nadia-carter',
    target: 'witness-nadia-carter',
    relation: 'related-to',
    label: 'signed statement',
    confidence: 1,
    strength: 'strong',
    status: 'confirmed',
    rationale: 'Carter signed and later amended this statement.',
    seed: 401,
    material: 'cotton',
    color: '#b02826',
  }),
  makeConnection({
    id: 'conn-scene-fiber',
    source: 'scene-loft-4b',
    target: 'evidence-black-fiber',
    relation: 'located-at',
    label: 'window latch',
    confidence: 0.96,
    strength: 'critical',
    status: 'confirmed',
    rationale: 'Fiber was collected from beneath the west-window latch in the photographed scene.',
    seed: 503,
  }),
  makeConnection({
    id: 'conn-fiber-mercer',
    source: 'evidence-black-fiber',
    target: 'associate-dylan-mercer',
    relation: 'trace-match',
    label: 'security glove fiber',
    confidence: 0.81,
    strength: 'strong',
    status: 'supported',
    rationale: 'Composition is consistent with a limited-run protective glove issued by Mercer Security.',
    seed: 601,
  }),
  makeConnection({
    id: 'conn-scene-plan',
    source: 'scene-loft-4b',
    target: 'plan-loft-4b',
    relation: 'located-at',
    label: 'concealed access',
    confidence: 0.91,
    strength: 'strong',
    status: 'confirmed',
    rationale: 'The plan documents a utility chase omitted from the original scene walkthrough.',
    seed: 701,
    material: 'evidence-thread',
    color: '#a32220',
  }),
  makeConnection({
    id: 'conn-plan-mercer',
    source: 'plan-loft-4b',
    target: 'associate-dylan-mercer',
    relation: 'opportunity',
    label: 'maintenance credential',
    confidence: 0.84,
    strength: 'strong',
    status: 'supported',
    rationale: 'Mercer knew the service route and retained a credential capable of opening it.',
    seed: 809,
  }),
  makeConnection({
    id: 'conn-fingerprint-scene',
    source: 'fingerprint-f12',
    target: 'scene-loft-4b',
    relation: 'located-at',
    label: 'west window',
    confidence: 0.98,
    strength: 'strong',
    status: 'confirmed',
    rationale: 'Latent print F-12 was lifted from the interior west-window frame.',
    seed: 907,
  }),
  makeConnection({
    id: 'conn-fingerprint-lowell',
    source: 'fingerprint-f12',
    target: 'suspect-marcus-lowell',
    relation: 'identity-match',
    label: 'partial AFIS match',
    confidence: 0.71,
    strength: 'medium',
    status: 'unverified',
    rationale: 'Nine ridge characteristics align, but distortion prevents a conclusive identification.',
    seed: 1009,
    material: 'nylon',
    color: '#8f1d24',
  }),
  makeConnection({
    id: 'conn-motive-victim',
    source: 'note-financial-motive',
    target: 'victim-richard-blackwood',
    relation: 'motive',
    label: 'audit disclosure',
    confidence: 0.58,
    strength: 'medium',
    status: 'hypothesis',
    rationale: 'Blackwood planned to disclose accounting irregularities at the Friday board meeting.',
    seed: 1103,
  }),
  makeConnection({
    id: 'conn-motive-lowell',
    source: 'note-financial-motive',
    target: 'suspect-marcus-lowell',
    relation: 'motive',
    label: 'voting control',
    confidence: 0.82,
    strength: 'strong',
    status: 'supported',
    rationale: 'Lowell gained interim voting control and could suppress the planned disclosure.',
    seed: 1201,
  }),
  makeConnection({
    id: 'conn-clipping-victim',
    source: 'clipping-daily-herald',
    target: 'victim-richard-blackwood',
    relation: 'related-to',
    label: 'premature leak',
    confidence: 0.66,
    strength: 'medium',
    status: 'unverified',
    rationale: 'The article referenced missing files before police publicly acknowledged them.',
    seed: 1301,
    material: 'cotton',
    color: '#a92722',
  }),
  makeConnection({
    id: 'conn-warehouse-lowell',
    source: 'photo-mercer-warehouse',
    target: 'suspect-marcus-lowell',
    relation: 'contradicts',
    label: 'alibi discrepancy',
    confidence: 0.78,
    strength: 'strong',
    status: 'supported',
    rationale: 'Traffic imagery shows the upstairs office light active after Lowell’s claimed departure from the block.',
    seed: 1409,
    material: 'red-yarn',
    color: '#ad2723',
  }),
];

export const initialCaseDocument: BoardDocument = {
  schemaVersion: BOARD_SCHEMA_VERSION,
  caseFile: initialCaseFile,
  bounds: BOARD_BOUNDS,
  nodes: initialEvidenceNodes,
  connections: initialConnections,
  savedAt: CASE_UPDATED_AT,
};

/** Ergonomic aliases for consumers that prefer shorter names. */
export const initialNodes = initialEvidenceNodes;
export const initialCase = initialCaseDocument;
