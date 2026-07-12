import { AnimatePresence, motion } from 'framer-motion'
import {
  Bell,
  Bold,
  BoxSelect,
  ChevronDown,
  CircleUserRound,
  Copy,
  Crosshair,
  FileText,
  Fingerprint,
  FolderClock,
  Hand,
  Highlighter,
  ImagePlus,
  KeyRound,
  LassoSelect,
  List,
  MapPin,
  Menu,
  Minus,
  MoreHorizontal,
  MousePointer2,
  Newspaper,
  NotebookPen,
  PackageSearch,
  PanelRight,
  Plus,
  Redo2,
  ScanLine,
  Search,
  Share2,
  Sparkles,
  StickyNote,
  Trash2,
  Undo2,
  Unlink,
  X,
  ZoomIn,
} from 'lucide-react'
import { cloneElement, useEffect, useRef, useState } from 'react'
import { useBoardStore } from '../store/useBoardStore'
import type { BoardMode, EvidenceNodeDraft, EvidenceType } from '../types'

export function AppChrome() {
  const nodes = useBoardStore((state) => state.nodes)
  const connections = useBoardStore((state) => state.connections)
  const selectedNodeIds = useBoardStore((state) => state.selectedNodeIds)
  const mode = useBoardStore((state) => state.mode)
  const draft = useBoardStore((state) => state.connectionDraft)
  const panels = useBoardStore((state) => state.panels)
  const caseFile = useBoardStore((state) => state.caseFile)
  const setMode = useBoardStore((state) => state.setMode)
  const setPanelOpen = useBoardStore((state) => state.setPanelOpen)
  const togglePanel = useBoardStore((state) => state.togglePanel)
  const addNode = useBoardStore((state) => state.addNode)
  const updateNode = useBoardStore((state) => state.updateNode)
  const duplicateNodes = useBoardStore((state) => state.duplicateNodes)
  const deleteSelected = useBoardStore((state) => state.deleteSelected)
  const beginConnectionFromSelection = useBoardStore((state) => state.beginConnectionFromSelection)
  const cancelConnection = useBoardStore((state) => state.cancelConnection)
  const undo = useBoardStore((state) => state.undo)
  const redo = useBoardStore((state) => state.redo)
  const canUndo = useBoardStore((state) => state.canUndo)
  const canRedo = useBoardStore((state) => state.canRedo)
  const imageInput = useRef<HTMLInputElement>(null)
  const documentInput = useRef<HTMLInputElement>(null)
  const [zoom, setZoom] = useState(100)
  const [toast, setToast] = useState<string | null>(null)

  const selectedNode = nodes.find((node) => node.id === selectedNodeIds[0]) ?? null

  useEffect(() => {
    if (selectedNode) setPanelOpen('inspector', true)
  }, [selectedNode?.id, setPanelOpen])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target?.matches('input, textarea, [contenteditable="true"]')) return
      const command = event.metaKey || event.ctrlKey
      if (command && event.key.toLowerCase() === 'z') {
        event.preventDefault()
        event.shiftKey ? redo() : undo()
      } else if (command && event.key.toLowerCase() === 'd') {
        event.preventDefault()
        duplicateNodes()
      } else if (event.key === 'Backspace' || event.key === 'Delete') {
        event.preventDefault()
        deleteSelected()
      } else if (event.key === 'Escape') {
        cancelConnection()
        setMode('select')
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [cancelConnection, deleteSelected, duplicateNodes, redo, setMode, undo])

  useEffect(() => {
    if (!toast) return
    const timeout = window.setTimeout(() => setToast(null), 2200)
    return () => window.clearTimeout(timeout)
  }, [toast])

  const requestCamera = (action: 'in' | 'out' | 'reset') => {
    window.dispatchEvent(new CustomEvent('casebook:camera', { detail: action }))
    setZoom((value) => action === 'reset' ? 100 : Math.max(45, Math.min(220, value + (action === 'in' ? 12 : -12))))
  }

  const addEvidence = (type: EvidenceType) => {
    const offset = ((nodes.length * 37) % 7) - 3
    const position: [number, number, number] = [offset * 0.22, 0.1 - (nodes.length % 4) * 0.16, 0.2]
    const drafts: Partial<Record<EvidenceType, EvidenceNodeDraft>> = {
      note: {
        type: 'note',
        title: 'Investigator note',
        position,
        content: { kind: 'note', title: 'FIELD NOTE', body: 'Double-click to expand this line of inquiry.', format: 'markdown', handwriting: 'cursive' },
      },
      'sticky-note': {
        type: 'sticky-note',
        title: 'New lead',
        position,
        content: { kind: 'sticky-note', text: 'NEW LEAD\nFollow up.', color: 'amber', handwriting: 'marker' },
      },
      suspect: {
        type: 'suspect',
        title: 'Unknown subject',
        position,
        content: { kind: 'person', fullName: 'Unknown Subject', role: 'person-of-interest', status: 'Unverified' },
      },
      location: {
        type: 'location',
        title: 'New location',
        position,
        content: { kind: 'location', address: 'Address pending', description: 'New location of interest', locationType: 'other' },
      },
      newspaper: {
        type: 'newspaper',
        title: 'Press clipping',
        position,
        content: { kind: 'newspaper', publication: 'THE DAILY RECORD', headline: 'NEW DEVELOPMENT IN COLD CASE', publishedAt: new Date().toISOString(), body: 'Investigators have reopened a dormant line of inquiry following a review of archived evidence.' },
      },
      fingerprint: {
        type: 'fingerprint',
        title: 'Latent print',
        position,
        content: { kind: 'fingerprint', pattern: 'unknown', comparisonId: `PRINT-${String(nodes.length + 1).padStart(3, '0')}` },
      },
      evidence: {
        type: 'evidence',
        title: 'Trace evidence',
        position,
        content: { kind: 'physical-evidence', category: 'trace', description: 'Awaiting laboratory classification', bagNumber: `BW-${nodes.length + 104}` },
      },
    }
    const draftForType = drafts[type]
    if (draftForType) addNode(draftForType)
    setMode('select')
  }

  const uploadImage = async (file: File) => {
    const imageUrl = await prepareEvidenceImage(file)
    if (imageUrl) {
      addNode({
        type: 'photograph',
        title: file.name.replace(/\.[^.]+$/, ''),
        subtitle: `${Math.round(file.size / 1024)} KB · uploaded`,
        position: [0.2, 0, 0.2],
        dimensions: { width: 2.15, height: 1.52, depth: 0.055 },
        content: { kind: 'photograph', imageUrl, alt: file.name, caption: 'Uploaded evidence photograph' },
        metadata: { tags: ['uploaded', 'image'], source: file.name },
      })
      setToast('Evidence photograph pinned')
    }
  }

  const uploadDocument = (file: File) => {
    const add = (body: string) => {
      addNode({
        type: 'document',
        title: file.name.replace(/\.[^.]+$/, ''),
        subtitle: `${Math.round(file.size / 1024)} KB · uploaded`,
        position: [0.1, -0.15, 0.2],
        content: { kind: 'document', documentType: file.type === 'application/pdf' ? 'report' : 'other', body: body.slice(0, 900) || 'Document attached to the case file.', pageCount: 1 },
        metadata: { tags: ['uploaded', file.type || 'document'], source: file.name },
      })
      setToast('Document added to case file')
    }
    if (file.type.startsWith('text/')) {
      const reader = new FileReader()
      reader.onload = () => add(String(reader.result))
      reader.readAsText(file)
    } else add(`Imported document: ${file.name}. Preview retained in the local case workspace.`)
  }

  return (
    <>
      <header className="topbar">
        <button className="menu-trigger" aria-label="Main menu"><Menu size={19} strokeWidth={1.55} /></button>
        <div className="brand"><span>CASEBOOK</span><span className="brand-mark" /></div>
        <span className="crumb-divider" />
        <div className="case-meta">
          <span className="case-name">{caseFile.title}</span>
          <ChevronDown size={11} color="#6f6b65" />
          <span className="case-code">CASE #{caseFile.caseNumber}</span>
        </div>
        <div className="topbar-spacer" />
        <div className="collaborators" aria-label="Case collaborators">
          <span className="avatar">EP</span><span className="avatar">RM</span><span className="avatar">JC</span><span className="avatar-count">+2</span>
        </div>
        <button className="share-button" onClick={() => setToast('Secure case link ready')}><Share2 size={14} /><span>Share</span></button>
        <button className="icon-button" aria-label="Notifications"><Bell size={17} /><span className="badge">3</span></button>
        <button className="icon-button" aria-label="More options"><MoreHorizontal size={19} /></button>
      </header>

      <aside className="left-toolbar" aria-label="Board tools">
        <ModeTool icon={<MousePointer2 />} label="Select" active={mode === 'select'} onClick={() => setMode('select')} />
        <ModeTool icon={<LassoSelect />} label="Lasso" active={mode === 'lasso'} onClick={() => setMode('lasso')} />
        <ModeTool icon={<Crosshair />} label="Connect" active={mode === 'connect'} onClick={() => selectedNodeIds.length ? beginConnectionFromSelection() : setMode('connect')} />
        <div className="tool-separator" />
        <ModeTool icon={<ImagePlus />} label="Image" onClick={() => imageInput.current?.click()} />
        <ModeTool icon={<FileText />} label="Document" onClick={() => documentInput.current?.click()} />
        <ModeTool icon={<NotebookPen />} label="Note" onClick={() => addEvidence('note')} />
        <ModeTool icon={<StickyNote />} label="Sticky" onClick={() => addEvidence('sticky-note')} />
        <ModeTool icon={<CircleUserRound />} label="Suspect" onClick={() => addEvidence('suspect')} />
        <ModeTool icon={<MapPin />} label="Location" onClick={() => addEvidence('location')} />
        <ModeTool icon={<Newspaper />} label="Clipping" onClick={() => addEvidence('newspaper')} />
        <ModeTool icon={<Fingerprint />} label="Print" onClick={() => addEvidence('fingerprint')} />
        <ModeTool icon={<PackageSearch />} label="Evidence" onClick={() => addEvidence('evidence')} />
        <div className="tool-spacer" />
        <ModeTool icon={<KeyRound />} label="Shortcuts" onClick={() => togglePanel('shortcuts')} />
      </aside>

      <input ref={imageInput} type="file" hidden accept="image/png,image/jpeg,image/webp,image/gif" onChange={(event) => {
        const file = event.target.files?.[0]
        if (file) uploadImage(file)
        event.target.value = ''
      }} />
      <input ref={documentInput} type="file" hidden accept="application/pdf,text/plain,text/markdown,.doc,.docx" onChange={(event) => {
        const file = event.target.files?.[0]
        if (file) uploadDocument(file)
        event.target.value = ''
      }} />

      <AnimatePresence>
        {selectedNodeIds.length > 0 && !draft && (
          <motion.div className="context-bar" initial={{ opacity: 0, y: -8, scale: .96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }}>
            <button onClick={() => duplicateNodes()}><Copy size={12} />&nbsp; Duplicate</button>
            <button onClick={() => beginConnectionFromSelection()}><Crosshair size={12} />&nbsp; Connect</button>
            <span className="context-divider" />
            <button className="danger" onClick={deleteSelected}><Trash2 size={12} />&nbsp; Delete</button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {mode === 'connect' && (
          <motion.div className="connect-toast" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
            <span className="connect-pulse" />
            {draft ? 'Choose a second pin to pull the thread across' : 'Choose the first evidence pin'}
            <button className="inspector-close" aria-label="Cancel connection" onClick={cancelConnection}><X size={13} /></button>
          </motion.div>
        )}
      </AnimatePresence>

      <Inspector
        node={selectedNode}
        open={panels.inspector}
        connections={connections}
        nodes={nodes}
        onClose={() => setPanelOpen('inspector', false)}
        onUpdateNotes={(notes) => selectedNode && updateNode(selectedNode.id, { metadata: { notes } })}
        onUpdateContent={(value) => {
          if (!selectedNode) return
          const content = selectedNode.content
          if (content.kind === 'note') updateNode(selectedNode.id, { content: { ...content, body: value } })
          if (content.kind === 'document') updateNode(selectedNode.id, { content: { ...content, body: value } })
          if (content.kind === 'sticky-note') updateNode(selectedNode.id, { content: { ...content, text: value } })
          if (content.kind === 'newspaper') updateNode(selectedNode.id, { content: { ...content, body: value } })
        }}
      />

      <div className="bottom-left">
        <button className={`dock-button ${panels.filters ? 'active' : ''}`} onClick={() => togglePanel('filters')}><ScanLine size={15} /> Filters <span className="counter-pill">2</span></button>
        <button className={`dock-button ${panels.timeline ? 'active' : ''}`} onClick={() => togglePanel('timeline')}><FolderClock size={15} /> Timeline</button>
        <button className="dock-button"><Sparkles size={15} /> Insight Graph</button>
      </div>

      <div className="bottom-controls">
        <div className="mini-map" />
        <button className={`mini-button ${mode === 'pan' ? 'active' : ''}`} aria-label="Pan tool" onClick={() => setMode(mode === 'pan' ? 'select' : 'pan')}><Hand size={16} /></button>
        <button className="mini-button" aria-label="Undo" disabled={!canUndo()} onClick={undo}><Undo2 size={15} /></button>
        <button className="mini-button" aria-label="Redo" disabled={!canRedo()} onClick={redo}><Redo2 size={15} /></button>
        <span className="context-divider" />
        <button className="mini-button" aria-label="Zoom out" onClick={() => requestCamera('out')}><Minus size={15} /></button>
        <span className="zoom-value">{zoom}%</span>
        <button className="mini-button" aria-label="Zoom in" onClick={() => requestCamera('in')}><Plus size={15} /></button>
        <button className="mini-button" aria-label="Fit board" onClick={() => requestCamera('reset')}><BoxSelect size={16} /></button>
      </div>

      <div className="help-hint">DRAG EVIDENCE · SCROLL TO ZOOM · SHIFT+CLICK TO MULTI-SELECT</div>

      <AnimatePresence>
        {(panels.filters || panels.timeline || panels.shortcuts) && (
          <UtilitySheet
            panel={panels.shortcuts ? 'shortcuts' : panels.timeline ? 'timeline' : 'filters'}
            onClose={() => panels.shortcuts ? setPanelOpen('shortcuts', false) : panels.timeline ? setPanelOpen('timeline', false) : setPanelOpen('filters', false)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toast && <motion.div className="action-toast" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}>{toast}</motion.div>}
      </AnimatePresence>
    </>
  )
}

function ModeTool({ icon, label, active = false, onClick }: { icon: React.ReactElement<{ size?: number; strokeWidth?: number }>; label: string; active?: boolean; onClick: () => void }) {
  return <button className={`tool-button ${active ? 'active' : ''}`} onClick={onClick} aria-label={label}>{cloneElement(icon, { size: 17, strokeWidth: 1.55 })}<span>{label}</span></button>
}

function Inspector({
  node,
  open,
  connections,
  nodes,
  onClose,
  onUpdateNotes,
  onUpdateContent,
}: {
  node: ReturnType<typeof useBoardStore.getState>['nodes'][number] | null
  open: boolean
  connections: ReturnType<typeof useBoardStore.getState>['connections']
  nodes: ReturnType<typeof useBoardStore.getState>['nodes']
  onClose: () => void
  onUpdateNotes: (notes: string[]) => void
  onUpdateContent: (value: string) => void
}) {
  const related = node ? connections.filter((connection) => connection.sourceNodeId === node.id || connection.targetNodeId === node.id) : []
  const image = node ? nodeImage(node) : null
  const confidence = Math.round((node?.metadata.confidence ?? 0) * 100)

  return (
    <aside className={`inspector ${open ? '' : 'closed'}`} aria-label="Evidence inspector">
      <div className="inspector-scroll">
        <div className="inspector-head"><span className="eyebrow">Item / Intelligence</span><button className="inspector-close" onClick={onClose}><X size={14} /></button></div>
        {!node ? (
          <div className="empty-inspector"><div><Search size={24} /><p>Select an item on the board to inspect its provenance and connections.</p></div></div>
        ) : (
          <>
            <div className="inspector-summary">
              <div className="inspector-thumb">{image ? <img src={image} alt="" /> : <div className="thumb-placeholder"><PackageSearch size={23} /></div>}</div>
              <div><span className="eyebrow">{node.metadata.evidenceNumber || 'Working note'}</span><h2 className="inspector-title">{node.title}</h2><p className="inspector-type">{node.type.replaceAll('-', ' ')} · {node.metadata.status}</p><p className="inspector-date">Added {formatDate(node.metadata.createdAt)}<br />by {node.metadata.createdBy}</p></div>
            </div>
            <section className="section">
              <h3 className="section-title">Connections ({related.length})</h3>
              {related.slice(0, 7).map((connection) => {
                const otherId = connection.sourceNodeId === node.id ? connection.targetNodeId : connection.sourceNodeId
                const other = nodes.find((candidate) => candidate.id === otherId)
                return <div className="connection-row" key={connection.id}><span className="connection-dot">{initials(other?.title || '?')}</span><span>{other?.title || 'Missing item'}</span><span className="connection-line" style={{ background: `linear-gradient(90deg, ${connection.appearance.color}, transparent)` }} /><span className="strength-label">{connection.metadata.strength}</span><button className="unlink-button" title="Remove connection" onClick={() => window.dispatchEvent(new CustomEvent('casebook:remove-connection', { detail: connection.id }))}><Unlink size={10} /></button></div>
              })}
              {related.length === 0 && <p className="empty-copy">No connections yet. Choose Connect and then two pins.</p>}
            </section>
            <section className="section"><h3 className="section-title">Tags</h3><div className="tag-list">{node.metadata.tags.map((tag) => <span className="tag" key={tag}>{tag}</span>)}<span className="tag">+</span></div></section>
            {editableText(node) !== null && <RichTextEditor key={`editor-${node.id}`} initialValue={editableText(node) || ''} onCommit={onUpdateContent} />}
            <section className="section"><h3 className="section-title">Evidence strength</h3><div className="strength-meter"><div className="strength-blocks">{Array.from({ length: 7 }, (_, index) => <span key={index} className={`strength-block ${index < Math.round(confidence / 14.3) ? 'filled' : ''}`} />)}</div><span className="strength-label">{node.metadata.priority}</span><span className="strength-value">{confidence}%</span></div></section>
            <section className="section"><h3 className="section-title">Investigator notes</h3><textarea className="note-input" placeholder="Add a note…" defaultValue={node.metadata.notes.join('\n')} key={node.id} onBlur={(event) => onUpdateNotes(event.target.value.split('\n').filter(Boolean))} /></section>
            {node.ai.summary && <section className="section ai-section"><h3 className="section-title"><Sparkles size={10} /> Analysis layer</h3><p>{node.ai.summary}</p></section>}
          </>
        )}
      </div>
    </aside>
  )
}

function RichTextEditor({ initialValue, onCommit }: { initialValue: string; onCommit: (value: string) => void }) {
  const [value, setValue] = useState(initialValue)
  const editor = useRef<HTMLTextAreaElement>(null)

  const format = (prefix: string, suffix = prefix, fallback = 'text') => {
    const textarea = editor.current
    if (!textarea) return
    const start = textarea.selectionStart
    const end = textarea.selectionEnd
    const selection = value.slice(start, end) || fallback
    const next = `${value.slice(0, start)}${prefix}${selection}${suffix}${value.slice(end)}`
    setValue(next)
    onCommit(next)
    requestAnimationFrame(() => {
      textarea.focus()
      textarea.setSelectionRange(start + prefix.length, start + prefix.length + selection.length)
    })
  }

  return (
    <section className="section rich-editor-section">
      <h3 className="section-title">Content <span className="markdown-label">Markdown</span></h3>
      <div className="rich-toolbar">
        <button title="Bold" onClick={() => format('**')}><Bold size={11} /></button>
        <button title="Bulleted list" onClick={() => format('- ', '', 'list item')}><List size={11} /></button>
        <button title="Highlight" onClick={() => format('==')}><Highlighter size={11} /></button>
      </div>
      <textarea ref={editor} className="rich-textarea" value={value} onChange={(event) => setValue(event.target.value)} onBlur={() => onCommit(value)} />
    </section>
  )
}

function UtilitySheet({ panel, onClose }: { panel: 'filters' | 'timeline' | 'shortcuts'; onClose: () => void }) {
  const content = panel === 'shortcuts'
    ? [['⌘ Z', 'Undo'], ['⌘ ⇧ Z', 'Redo'], ['⌘ D', 'Duplicate'], ['Del', 'Remove'], ['Esc', 'Cancel mode']]
    : panel === 'timeline'
      ? [['21:32', 'Lowell claims departure'], ['21:47', 'Warehouse light observed'], ['21:55', 'Nadia hears impact'], ['23:41', 'Body discovered']]
      : [['Type', 'Photographs, people, trace'], ['Strength', 'Medium or stronger'], ['Review', 'Human verified']]
  return <motion.aside className="utility-sheet" initial={{ opacity: 0, x: -18 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -14 }}><div className="utility-title"><span>{panel}</span><button onClick={onClose}><X size={13} /></button></div>{content.map(([label, value]) => <div className="utility-row" key={label}><strong>{label}</strong><span>{value}</span></div>)}</motion.aside>
}

function nodeImage(node: ReturnType<typeof useBoardStore.getState>['nodes'][number]) {
  if (node.content.kind === 'photograph') return node.content.imageUrl
  if (node.content.kind === 'person') return node.content.portraitUrl
  if (node.content.kind === 'physical-evidence') return node.content.imageUrl
  if (node.content.kind === 'newspaper') return node.content.imageUrl
  return null
}

function editableText(node: ReturnType<typeof useBoardStore.getState>['nodes'][number]) {
  if (node.content.kind === 'note' || node.content.kind === 'document' || node.content.kind === 'newspaper') return node.content.body
  if (node.content.kind === 'sticky-note') return node.content.text
  return null
}

function initials(name: string) {
  return name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('')
}

function formatDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.valueOf()) ? value : date.toLocaleDateString('en-AU', { day: '2-digit', month: 'short', year: 'numeric' })
}

async function prepareEvidenceImage(file: File) {
  const objectUrl = URL.createObjectURL(file)
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image()
      element.onload = () => resolve(element)
      element.onerror = reject
      element.src = objectUrl
    })
    const maxWidth = 1600
    const maxHeight = 1200
    const scale = Math.min(1, maxWidth / image.naturalWidth, maxHeight / image.naturalHeight)
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const context = canvas.getContext('2d')
    if (!context) return await fileToDataUrl(file)
    context.imageSmoothingEnabled = true
    context.imageSmoothingQuality = 'high'
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/webp', 0.86)
  } catch {
    return await fileToDataUrl(file)
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

function fileToDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}
