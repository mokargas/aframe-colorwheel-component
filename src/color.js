const clamp01 = value => Math.min(1, Math.max(0, value))

export function hexToRgb (hex) {
  if (typeof hex !== 'string') return null

  const normalized = hex.trim().replace(/^#?([a-f\d])([a-f\d])([a-f\d])$/i, '#$1$1$2$2$3$3').replace(/^#/, '')

  if (!/^[a-f\d]{6}$/i.test(normalized)) return null

  return {
    r: parseInt(normalized.slice(0, 2), 16),
    g: parseInt(normalized.slice(2, 4), 16),
    b: parseInt(normalized.slice(4, 6), 16)
  }
}

export function rgbToHex ({ r, g, b }) {
  const part = value => Math.round(clamp01(value / 255) * 255).toString(16).padStart(2, '0')
  return `#${part(r)}${part(g)}${part(b)}`
}

export function rgbToHsv ({ r, g, b }) {
  const red = r / 255
  const green = g / 255
  const blue = b / 255

  const max = Math.max(red, green, blue)
  const min = Math.min(red, green, blue)
  const delta = max - min

  let h = 0

  if (delta !== 0) {
    if (max === red) h = ((green - blue) / delta) % 6
    else if (max === green) h = (blue - red) / delta + 2
    else h = (red - green) / delta + 4

    h /= 6
    if (h < 0) h += 1
  }

  return {
    h,
    s: max === 0 ? 0 : delta / max,
    v: max
  }
}

export function hsvToRgb ({ h, s, v }) {
  const hue = clamp01(h) * 6
  const saturation = clamp01(s)
  const value = clamp01(v)

  const i = Math.floor(hue)
  const f = hue - i
  const p = value * (1 - saturation)
  const q = value * (1 - f * saturation)
  const t = value * (1 - (1 - f) * saturation)

  let r
  let g
  let b

  switch (i % 6) {
    case 0: r = value; g = t; b = p; break
    case 1: r = q; g = value; b = p; break
    case 2: r = p; g = value; b = t; break
    case 3: r = p; g = q; b = value; break
    case 4: r = t; g = p; b = value; break
    default: r = value; g = p; b = q
  }

  return {
    r: Math.round(r * 255),
    g: Math.round(g * 255),
    b: Math.round(b * 255)
  }
}

export function hsvToHex (hsv) {
  return rgbToHex(hsvToRgb(hsv))
}

export function hexToHsv (hex) {
  const rgb = hexToRgb(hex)
  return rgb ? rgbToHsv(rgb) : null
}

/**
 * Hue and saturation for a point on the wheel, in the wheel's local space.
 */
export function positionToHueSaturation (x, y, radius) {
  const angle = Math.atan2(y, x)
  return {
    h: ((angle / (Math.PI * 2)) + 1) % 1,
    s: clamp01(Math.sqrt(x * x + y * y) / radius)
  }
}

/**
 * Brightness from a vertical position on the slider, in the slider's local space.
 */
export function positionToBrightness (y, height) {
  return clamp01((y + height / 2) / height)
}

export function brightnessToPosition (brightness, height) {
  return (clamp01(brightness) - 0.5) * height
}

export function arraysEqual (a = [], b = []) {
  return a.length === b.length && a.every((value, index) => value === b[index])
}
