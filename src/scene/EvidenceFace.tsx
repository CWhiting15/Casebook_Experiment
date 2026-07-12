import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { EvidenceNode } from '../types'

const FACE_WIDTH = 768

export function EvidenceFace({ node }: { node: EvidenceNode }) {
  const resource = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = FACE_WIDTH
    canvas.height = Math.max(420, Math.min(1040, Math.round(FACE_WIDTH * node.dimensions.height / node.dimensions.width)))
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 8
    texture.generateMipmaps = true
    texture.minFilter = THREE.LinearMipmapLinearFilter
    texture.magFilter = THREE.LinearFilter
    return { canvas, texture }
  }, [node.id, node.dimensions.height, node.dimensions.width])

  useEffect(() => {
    let cancelled = false
    const draw = (image?: HTMLImageElement) => {
      if (cancelled) return
      paintEvidence(resource.canvas, node, image)
      resource.texture.needsUpdate = true
    }

    draw()
    const imageUrl = evidenceImageUrl(node)
    if (imageUrl) {
      const image = new Image()
      image.crossOrigin = 'anonymous'
      image.decoding = 'async'
      image.onload = () => draw(image)
      image.onerror = () => draw()
      image.src = imageUrl
    }
    return () => { cancelled = true }
  }, [resource, node.title, node.subtitle, node.content, node.visual.paperColor, node.visual.inkColor, node.metadata.evidenceNumber, node.metadata.createdAt])

  useEffect(() => () => resource.texture.dispose(), [resource])

  return (
    <mesh position={[0, 0, node.dimensions.depth / 2 + 0.005]} receiveShadow renderOrder={3} raycast={() => null}>
      <planeGeometry args={[node.dimensions.width * 0.965, node.dimensions.height * 0.955, 1, 1]} />
      <meshStandardMaterial
        map={resource.texture}
        color="#ffffff"
        roughness={node.visual.paper === 'photographic' ? 0.32 : Math.max(0.62, node.visual.roughness)}
        metalness={0}
        envMapIntensity={node.visual.paper === 'photographic' ? 0.62 : 0.2}
        polygonOffset
        polygonOffsetFactor={-2}
        polygonOffsetUnits={-2}
      />
    </mesh>
  )
}

function paintEvidence(canvas: HTMLCanvasElement, node: EvidenceNode, image?: HTMLImageElement) {
  const context = canvas.getContext('2d')
  if (!context) return
  const { width: width, height: height } = canvas
  context.clearRect(0, 0, width, height)
  paper(context, width, height, node.visual.paperColor || '#d7ccba', node.visual.seed)
  context.fillStyle = node.visual.inkColor || '#1d1915'
  context.textBaseline = 'top'

  switch (node.content.kind) {
    case 'photograph':
      photo(context, width, height, node, image)
      break
    case 'person':
      person(context, width, height, node, image)
      break
    case 'sticky-note':
      sticky(context, width, height, node)
      break
    case 'note':
      note(context, width, height, node)
      break
    case 'newspaper':
      newspaper(context, width, height, node)
      break
    case 'document':
      documentFace(context, width, height, node)
      break
    case 'location':
    case 'map':
    case 'floor-plan':
      mapFace(context, width, height, node)
      break
    case 'fingerprint':
      fingerprint(context, width, height, node)
      break
    case 'physical-evidence':
      evidenceBag(context, width, height, node)
      break
    case 'license-plate':
      licensePlate(context, width, height, node)
      break
  }

  wear(context, width, height, node.visual.seed, node.visual.wear)
}

function paper(context: CanvasRenderingContext2D, width: number, height: number, color: string, seed: number) {
  const gradient = context.createLinearGradient(0, 0, width, height)
  gradient.addColorStop(0, mixColor(color, '#ffffff', 0.09))
  gradient.addColorStop(0.55, color)
  gradient.addColorStop(1, mixColor(color, '#6d4d31', 0.08))
  context.fillStyle = gradient
  context.fillRect(0, 0, width, height)
  const random = seeded(seed)
  context.save()
  context.globalAlpha = 0.08
  for (let index = 0; index < 1300; index += 1) {
    const shade = 70 + Math.floor(random() * 100)
    context.fillStyle = `rgb(${shade},${shade - 8},${shade - 15})`
    const radius = 0.3 + random() * 1.25
    context.fillRect(random() * width, random() * height, radius, radius)
  }
  context.restore()
}

function photo(context: CanvasRenderingContext2D, width: number, height: number, node: EvidenceNode, image?: HTMLImageElement) {
  const margin = width * 0.052
  const footer = Math.max(62, height * 0.17)
  const frameHeight = height - footer - margin * 1.1
  context.fillStyle = '#e7e1d6'
  context.fillRect(0, 0, width, height)
  if (image) drawCover(context, image, margin, margin, width - margin * 2, frameHeight)
  else darkPhotoPlaceholder(context, margin, margin, width - margin * 2, frameHeight)
  context.fillStyle = '#211c17'
  context.font = `600 ${Math.max(17, width * 0.027)}px ui-monospace, SFMono-Regular, monospace`
  context.letterSpacing = `${width * 0.002}px`
  const caption = node.content.kind === 'photograph' ? node.content.caption || node.title : node.title
  context.fillText(caption.toUpperCase().slice(0, 66), margin, height - footer + footer * 0.3, width - margin * 2)
  context.font = `${Math.max(11, width * 0.017)}px ui-monospace, monospace`
  context.fillStyle = 'rgba(32,27,22,.58)'
  context.fillText(node.subtitle?.toUpperCase() || node.metadata.evidenceNumber || '', margin, height - footer + footer * 0.67, width - margin * 2)
}

function person(context: CanvasRenderingContext2D, width: number, height: number, node: EvidenceNode, image?: HTMLImageElement) {
  if (node.content.kind !== 'person') return
  const margin = width * 0.055
  const photoHeight = height * 0.69
  context.fillStyle = '#d0c1a8'
  context.fillRect(0, 0, width, height)
  if (image) drawCover(context, image, margin, margin, width - margin * 2, photoHeight)
  else silhouette(context, margin, margin, width - margin * 2, photoHeight, initials(node.content.fullName))
  context.fillStyle = '#201a15'
  context.font = `700 ${Math.max(19, width * 0.046)}px Georgia, serif`
  wrapText(context, node.content.fullName.toUpperCase(), margin, height * 0.78, width - margin * 2, width * 0.055, 2)
  const role = node.content.role.replaceAll('-', ' ').toUpperCase()
  stamp(context, role, width - margin, height - margin, node.content.role === 'victim' ? '#92271f' : '#7c2d27')
}

function sticky(context: CanvasRenderingContext2D, width: number, height: number, node: EvidenceNode) {
  if (node.content.kind !== 'sticky-note') return
  const gradient = context.createLinearGradient(0, 0, width, height)
  gradient.addColorStop(0, '#efd17b')
  gradient.addColorStop(1, '#cda34b')
  context.fillStyle = gradient
  context.fillRect(0, 0, width, height)
  context.fillStyle = '#2f281c'
  context.font = `italic ${Math.max(26, width * 0.086)}px "Bradley Hand", "Comic Sans MS", cursive`
  wrapText(context, node.content.text, width * 0.13, height * 0.17, width * 0.74, width * 0.102, 5)
  context.beginPath()
  context.moveTo(width * 0.82, height)
  context.lineTo(width, height * 0.78)
  context.lineTo(width, height)
  context.closePath()
  context.fillStyle = 'rgba(255,236,168,.72)'
  context.fill()
}

function note(context: CanvasRenderingContext2D, width: number, height: number, node: EvidenceNode) {
  if (node.content.kind !== 'note') return
  const margin = width * 0.085
  context.fillStyle = '#332a22'
  context.font = `600 ${width * 0.026}px ui-monospace, monospace`
  context.fillText((node.content.title || 'FIELD NOTE').toUpperCase(), margin, height * 0.09)
  context.strokeStyle = 'rgba(51,42,34,.45)'
  context.beginPath(); context.moveTo(margin, height * 0.16); context.lineTo(width - margin, height * 0.16); context.stroke()
  context.font = `italic ${Math.max(22, width * 0.056)}px "Bradley Hand", "Comic Sans MS", cursive`
  context.fillStyle = '#29231d'
  wrapText(context, node.content.body, margin, height * 0.22, width - margin * 2, width * 0.071, 8)
}

function newspaper(context: CanvasRenderingContext2D, width: number, height: number, node: EvidenceNode) {
  if (node.content.kind !== 'newspaper') return
  const margin = width * 0.055
  context.fillStyle = '#241f18'
  context.font = `700 ${width * 0.042}px Georgia, serif`
  context.textAlign = 'center'
  context.fillText(node.content.publication.toUpperCase(), width / 2, height * 0.045)
  context.lineWidth = 2
  context.beginPath(); context.moveTo(margin, height * 0.115); context.lineTo(width - margin, height * 0.115); context.stroke()
  context.font = `700 ${Math.max(28, width * 0.071)}px Georgia, serif`
  wrapText(context, node.content.headline.toUpperCase(), margin, height * 0.15, width - margin * 2, width * 0.071, 3, 'center')
  context.font = `${Math.max(12, width * 0.02)}px Georgia, serif`
  context.textAlign = 'left'
  context.fillStyle = 'rgba(35,30,23,.78)'
  drawColumns(context, node.content.body, margin, height * 0.52, width - margin * 2, height * 0.4, 3)
}

function documentFace(context: CanvasRenderingContext2D, width: number, height: number, node: EvidenceNode) {
  if (node.content.kind !== 'document') return
  const margin = width * 0.075
  context.fillStyle = '#3c3329'
  context.font = `600 ${width * 0.021}px ui-monospace, monospace`
  context.fillText(`${node.content.documentType.toUpperCase()}  ·  CASE FILE`, margin, height * 0.08)
  context.strokeStyle = 'rgba(46,37,29,.45)'
  context.beginPath(); context.moveTo(margin, height * 0.15); context.lineTo(width - margin, height * 0.15); context.stroke()
  context.fillStyle = '#211b16'
  context.font = `700 ${width * 0.064}px Georgia, serif`
  wrapText(context, node.title, margin, height * 0.2, width - margin * 2, width * 0.072, 3)
  context.fillStyle = 'rgba(40,32,25,.76)'
  context.font = `${Math.max(14, width * 0.026)}px Georgia, serif`
  wrapText(context, node.content.body, margin, height * 0.45, width - margin * 2, width * 0.038, 8)
  context.strokeStyle = 'rgba(46,37,29,.28)'
  context.beginPath(); context.moveTo(margin, height * 0.86); context.lineTo(width - margin, height * 0.86); context.stroke()
  context.font = `${width * 0.018}px ui-monospace, monospace`
  context.fillText(`FILED ${node.metadata.createdAt.slice(0, 10)}  ·  ${node.content.pageCount || 1} PAGE`, margin, height * 0.9)
}

function mapFace(context: CanvasRenderingContext2D, width: number, height: number, node: EvidenceNode) {
  const margin = width * 0.055
  const mapBottom = height * 0.84
  context.fillStyle = '#b9aa8d'
  context.fillRect(margin, margin, width - margin * 2, mapBottom - margin)
  context.strokeStyle = 'rgba(58,52,42,.28)'
  context.lineWidth = 1.4
  for (let x = margin; x < width - margin; x += width * 0.083) { context.beginPath(); context.moveTo(x, margin); context.lineTo(x, mapBottom); context.stroke() }
  for (let y = margin; y < mapBottom; y += height * 0.11) { context.beginPath(); context.moveTo(margin, y); context.lineTo(width - margin, y); context.stroke() }
  context.strokeStyle = 'rgba(67,59,47,.55)'
  context.lineWidth = width * 0.018
  context.beginPath(); context.moveTo(margin, height * 0.72); context.lineTo(width * 0.46, height * 0.28); context.lineTo(width - margin, height * 0.7); context.stroke()
  context.lineWidth = width * 0.011
  context.beginPath(); context.moveTo(width * 0.18, margin); context.lineTo(width * 0.72, mapBottom); context.stroke()
  context.strokeStyle = '#9d2d25'
  context.lineWidth = width * 0.018
  context.beginPath(); context.ellipse(width * 0.61, height * 0.56, width * 0.08, width * 0.07, -0.15, 0, Math.PI * 2); context.stroke()
  context.fillStyle = '#2d2922'
  context.font = `600 ${width * 0.026}px ui-monospace, monospace`
  let label = node.title
  if (node.content.kind === 'location') label = node.content.address
  else if (node.content.kind === 'map') label = node.content.area
  else if (node.content.kind === 'floor-plan') label = node.content.building
  context.fillText(label.toUpperCase(), margin, height * 0.89, width - margin * 2)
}

function fingerprint(context: CanvasRenderingContext2D, width: number, height: number, node: EvidenceNode) {
  if (node.content.kind !== 'fingerprint') return
  context.save()
  context.translate(width / 2, height * 0.47)
  context.rotate(-0.08)
  context.strokeStyle = 'rgba(28,26,22,.72)'
  context.lineWidth = Math.max(2, width * 0.006)
  for (let index = 0; index < 15; index += 1) {
    context.beginPath()
    context.ellipse(0, height * 0.08, width * (0.07 + index * 0.024), height * (0.1 + index * 0.026), 0, Math.PI * 0.12, Math.PI * 1.88)
    context.stroke()
  }
  context.restore()
  context.fillStyle = '#28241e'
  context.font = `600 ${width * 0.026}px ui-monospace, monospace`
  context.fillText(node.content.comparisonId || 'LATENT / F-12', width * 0.08, height * 0.88)
  context.textAlign = 'right'
  context.fillText(node.content.pattern.toUpperCase(), width * 0.92, height * 0.88)
  context.textAlign = 'left'
}

function evidenceBag(context: CanvasRenderingContext2D, width: number, height: number, node: EvidenceNode) {
  if (node.content.kind !== 'physical-evidence') return
  const margin = width * 0.07
  context.save()
  context.setLineDash([width * 0.018, width * 0.012])
  context.lineWidth = 2
  context.strokeStyle = 'rgba(48,39,30,.72)'
  context.strokeRect(margin, margin, width - margin * 2, height - margin * 2)
  context.restore()
  context.fillStyle = '#241e18'
  context.font = `700 ${width * 0.052}px Georgia, serif`
  context.fillText(`EVIDENCE / ${node.content.bagNumber || 'UNSEALED'}`, margin * 1.5, height * 0.15)
  context.font = `${width * 0.027}px ui-monospace, monospace`
  const lines = [
    `TYPE    ${node.content.category.toUpperCase()}`,
    `DESC    ${node.content.description}`,
    `LAB     ${node.content.laboratory || 'PENDING'}`,
    `STATUS  ${node.metadata.status.toUpperCase()}`,
  ]
  lines.forEach((line, index) => context.fillText(line, margin * 1.5, height * (0.35 + index * 0.13), width - margin * 3))
}

function licensePlate(context: CanvasRenderingContext2D, width: number, height: number, node: EvidenceNode) {
  if (node.content.kind !== 'license-plate') return
  context.fillStyle = '#eee9dc'; context.fillRect(0, 0, width, height)
  context.strokeStyle = '#294d76'; context.lineWidth = width * 0.035; context.strokeRect(width * 0.04, height * 0.08, width * 0.92, height * 0.84)
  context.fillStyle = '#294d76'; context.textAlign = 'center'
  context.font = `700 ${width * 0.16}px ui-monospace, monospace`
  context.fillText(node.content.plate, width / 2, height * 0.38)
  context.font = `600 ${width * 0.034}px ui-monospace, monospace`
  context.fillText(node.content.jurisdiction.toUpperCase(), width / 2, height * 0.16)
  context.textAlign = 'left'
}

function darkPhotoPlaceholder(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number) {
  const gradient = context.createLinearGradient(x, y, x + width, y + height)
  gradient.addColorStop(0, '#403a33'); gradient.addColorStop(1, '#161615')
  context.fillStyle = gradient; context.fillRect(x, y, width, height)
  context.strokeStyle = 'rgba(221,198,162,.22)'; context.lineWidth = 3
  context.beginPath(); context.moveTo(x + width * 0.15, y + height * 0.75); context.lineTo(x + width * 0.45, y + height * 0.35); context.lineTo(x + width * 0.8, y + height * 0.72); context.stroke()
}

function silhouette(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, label: string) {
  const gradient = context.createLinearGradient(x, y, x + width, y + height)
  gradient.addColorStop(0, '#4b453f'); gradient.addColorStop(1, '#1d1c1b')
  context.fillStyle = gradient; context.fillRect(x, y, width, height)
  context.fillStyle = '#6f6153'; context.beginPath(); context.arc(x + width / 2, y + height * 0.35, width * 0.13, 0, Math.PI * 2); context.fill()
  context.beginPath(); context.ellipse(x + width / 2, y + height * 0.87, width * 0.33, height * 0.33, 0, Math.PI, Math.PI * 2); context.fill()
  context.fillStyle = 'rgba(233,220,202,.7)'; context.textAlign = 'center'; context.font = `${width * 0.13}px Georgia, serif`; context.fillText(label, x + width / 2, y + height * 0.45); context.textAlign = 'left'
}

function stamp(context: CanvasRenderingContext2D, text: string, right: number, bottom: number, color: string) {
  context.font = `600 15px ui-monospace, monospace`
  const width = context.measureText(text).width + 24
  context.fillStyle = color
  context.fillRect(right - width, bottom - 27, width, 27)
  context.fillStyle = '#eee0c9'
  context.textAlign = 'center'
  context.fillText(text, right - width / 2, bottom - 21)
  context.textAlign = 'left'
}

function drawCover(context: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, width: number, height: number) {
  const sourceRatio = image.naturalWidth / image.naturalHeight
  const targetRatio = width / height
  let sourceWidth = image.naturalWidth
  let sourceHeight = image.naturalHeight
  let sourceX = 0
  let sourceY = 0
  if (sourceRatio > targetRatio) { sourceWidth = sourceHeight * targetRatio; sourceX = (image.naturalWidth - sourceWidth) / 2 }
  else { sourceHeight = sourceWidth / targetRatio; sourceY = (image.naturalHeight - sourceHeight) / 2 }
  context.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, x, y, width, height)
  const wash = context.createLinearGradient(x, y, x + width, y + height)
  wash.addColorStop(0, 'rgba(255,201,142,.08)'); wash.addColorStop(1, 'rgba(8,19,29,.12)')
  context.fillStyle = wash; context.fillRect(x, y, width, height)
}

function drawColumns(context: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, height: number, count: number) {
  const gap = width * 0.035
  const columnWidth = (width - gap * (count - 1)) / count
  const words = `${text} ${text}`.split(/\s+/)
  let wordIndex = 0
  for (let column = 0; column < count; column += 1) {
    let line = ''
    let lineY = y
    while (wordIndex < words.length && lineY < y + height) {
      const test = `${line}${words[wordIndex]} `
      if (context.measureText(test).width > columnWidth && line) { context.fillText(line, x + column * (columnWidth + gap), lineY); line = ''; lineY += 18 }
      else { line = test; wordIndex += 1 }
    }
  }
}

function wrapText(context: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number, maxLines: number, align: CanvasTextAlign = 'left') {
  const prior = context.textAlign
  context.textAlign = align
  const drawX = align === 'center' ? x + maxWidth / 2 : x
  const paragraphs = text.split(/\n/)
  let lineIndex = 0
  for (const paragraph of paragraphs) {
    let line = ''
    for (const word of paragraph.split(/\s+/)) {
      const test = line ? `${line} ${word}` : word
      if (context.measureText(test).width > maxWidth && line) {
        context.fillText(line, drawX, y + lineIndex * lineHeight, maxWidth)
        line = word
        lineIndex += 1
        if (lineIndex >= maxLines) break
      } else line = test
    }
    if (lineIndex < maxLines && line) { context.fillText(line, drawX, y + lineIndex * lineHeight, maxWidth); lineIndex += 1 }
    if (lineIndex >= maxLines) break
  }
  context.textAlign = prior
}

function wear(context: CanvasRenderingContext2D, width: number, height: number, seed: number, amount: number) {
  if (amount <= 0) return
  const random = seeded(seed + 71)
  context.save()
  context.globalAlpha = amount * 0.18
  context.strokeStyle = '#51341f'
  for (let index = 0; index < 24; index += 1) {
    const edge = Math.floor(random() * 4)
    const x = edge < 2 ? random() * width : edge === 2 ? random() * 18 : width - random() * 18
    const y = edge >= 2 ? random() * height : edge === 0 ? random() * 15 : height - random() * 15
    context.beginPath(); context.moveTo(x, y); context.lineTo(x + (random() - .5) * 22, y + (random() - .5) * 12); context.stroke()
  }
  context.restore()
}

function evidenceImageUrl(node: EvidenceNode) {
  if (node.content.kind === 'photograph') return node.content.imageUrl
  if (node.content.kind === 'person') return node.content.portraitUrl
  if (node.content.kind === 'physical-evidence') return node.content.imageUrl
  if (node.content.kind === 'newspaper') return node.content.imageUrl
  if (node.content.kind === 'location') return node.content.mapImageUrl
  if (node.content.kind === 'map' || node.content.kind === 'floor-plan' || node.content.kind === 'fingerprint' || node.content.kind === 'license-plate') return node.content.imageUrl
  return undefined
}

function initials(value: string) { return value.split(/\s+/).slice(0, 2).map((part) => part[0]).join('') }

function seeded(seed: number) {
  let value = (seed || 1) >>> 0
  return () => { value = (value * 1664525 + 1013904223) >>> 0; return value / 4294967296 }
}

function mixColor(a: string, b: string, amount: number) {
  const first = new THREE.Color(a)
  const second = new THREE.Color(b)
  first.lerp(second, amount)
  return `#${first.getHexString()}`
}
