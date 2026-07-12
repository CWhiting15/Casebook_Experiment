# Blackwood Casebook

A tactile, browser-based investigation workspace built around a real-time Three.js evidence board. Evidence is modeled as serializable graph data and rendered as physical paper/card objects; connections are 56-particle Verlet ropes rebuilt every frame as procedural tube geometry.

## Run

```bash
npm install
npm run dev
```

Production verification:

```bash
npm run build
```

## Controls

- Drag an evidence item to move it. Its connected threads lag, whip, and settle.
- Scroll to zoom; drag empty board space or choose the Hand tool to pan.
- Shift-click for multi-selection. Use the context bar to duplicate, connect, or delete.
- Choose **Connect**, then click two physical pins. New rope grows from the first pin.
- Choose **Lasso** and drag across the board for marquee selection.
- Use the inspector to edit Markdown-capable copy, notes, tags, and remove a connection with its release animation.
- Keyboard: `⌘/Ctrl+Z`, `⌘/Ctrl+Shift+Z`, `⌘/Ctrl+D`, `Delete`, `Esc`.

## Architecture

- `src/scene` — R3F scene, cork/wood board, evidence meshes, lighting, camera, dust, post-effect hooks, pins, and dynamic rope renderer.
- `src/engine/RopeSolver.ts` — fixed-step, allocation-light Verlet solver with endpoint velocity injection, sleeping, constraints, grow/release state.
- `src/store/useBoardStore.ts` — graph mutations, transactions, selection/lasso, complete undo/redo, import/export, and safe local persistence.
- `src/data/initialCase.ts` — hand-composed Blackwood dossier with AI-ready metadata and connection confidence/provenance.
- `src/types.ts` — serializable evidence, chain-of-custody, temporal/geographic, AI annotation, rope physics, and graph schemas.
- `src/components` — accessible application chrome, upload pipeline, inspector, rich-text controls, filters, timeline, and shortcuts.
- `public/evidence` — bespoke generated evidence photography; prompt provenance is documented in `docs/evidence-prompts.md`.

The renderer uses a low-FOV perspective camera, ACES filmic tone mapping, PBR paper/wood/cork materials, soft shadows, procedural textures, and adaptive rope sleeping. Rope connections never use SVG, CSS borders, Canvas strokes, or line geometry.
# Casebook_Experiment
