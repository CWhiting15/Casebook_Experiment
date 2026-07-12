import * as THREE from 'three'

function seededNoise(seed: number) {
  let value = seed >>> 0
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0
    return value / 4294967296
  }
}

export function createCorkTexture(size = 512) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  if (!context) return new THREE.CanvasTexture(canvas)

  const random = seededNoise(47)
  const image = context.createImageData(size, size)
  for (let i = 0; i < image.data.length; i += 4) {
    const grain = random()
    const pore = random() > 0.982
    image.data[i] = pore ? 65 : 126 + grain * 34
    image.data[i + 1] = pore ? 38 : 76 + grain * 28
    image.data[i + 2] = pore ? 19 : 39 + grain * 18
    image.data[i + 3] = 255
  }
  context.putImageData(image, 0, 0)

  context.globalAlpha = 0.22
  for (let index = 0; index < 1400; index += 1) {
    const x = random() * size
    const y = random() * size
    const length = 1 + random() * 7
    context.strokeStyle = random() > 0.5 ? '#e0ad6b' : '#4c2814'
    context.lineWidth = 0.35 + random() * 0.8
    context.beginPath()
    context.moveTo(x, y)
    context.lineTo(x + length, y + (random() - 0.5) * 2)
    context.stroke()
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(3.2, 2.1)
  texture.anisotropy = 8
  return texture
}

export function createCorkBumpTexture(size = 256) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  if (!context) return new THREE.CanvasTexture(canvas)
  const random = seededNoise(91)
  const image = context.createImageData(size, size)
  for (let i = 0; i < image.data.length; i += 4) {
    const value = 105 + random() * 85 + (random() > 0.97 ? -55 : 0)
    image.data[i] = value
    image.data[i + 1] = value
    image.data[i + 2] = value
    image.data[i + 3] = 255
  }
  context.putImageData(image, 0, 0)
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(4.4, 2.7)
  texture.anisotropy = 8
  return texture
}

export function createWoodTexture(size = 512) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  if (!context) return new THREE.CanvasTexture(canvas)
  const random = seededNoise(118)
  const gradient = context.createLinearGradient(0, 0, 0, size)
  gradient.addColorStop(0, '#6d3519')
  gradient.addColorStop(0.25, '#3b190b')
  gradient.addColorStop(0.58, '#7a3d1d')
  gradient.addColorStop(1, '#2d1209')
  context.fillStyle = gradient
  context.fillRect(0, 0, size, size)
  context.globalAlpha = 0.48
  for (let y = 0; y < size; y += 3) {
    const wobble = Math.sin(y * 0.12) * 4 + Math.sin(y * 0.031) * 9
    context.strokeStyle = random() > 0.45 ? '#bf6d33' : '#160905'
    context.lineWidth = 0.5 + random() * 1.4
    context.beginPath()
    context.moveTo(0, y)
    for (let x = 0; x <= size; x += 16) {
      context.lineTo(x, y + wobble + Math.sin(x * 0.04 + y) * 1.8)
    }
    context.stroke()
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(2.2, 1)
  texture.anisotropy = 8
  return texture
}

export function disposeTextures(textures: THREE.Texture[]) {
  textures.forEach((texture) => texture.dispose())
}
