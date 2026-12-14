import { describe, expect, it } from 'vitest'
import {
  arraysEqual,
  brightnessToPosition,
  hexToHsv,
  hexToRgb,
  hsvToHex,
  hsvToRgb,
  positionToBrightness,
  positionToHueSaturation,
  rgbToHex,
  rgbToHsv
} from '../src/color.js'

describe('hex and rgb', () => {
  it('parses short and long hex values', () => {
    expect(hexToRgb('#fff')).toEqual({ r: 255, g: 255, b: 255 })
    expect(hexToRgb('#ff0045')).toEqual({ r: 255, g: 0, b: 69 })
    expect(hexToRgb('2aa8dc')).toEqual({ r: 42, g: 168, b: 220 })
  })

  it('rejects malformed hex values', () => {
    expect(hexToRgb('#12')).toBeNull()
    expect(hexToRgb('nope')).toBeNull()
    expect(hexToRgb(null)).toBeNull()
  })

  it('formats rgb as a padded hex string', () => {
    expect(rgbToHex({ r: 255, g: 0, b: 69 })).toBe('#ff0045')
    expect(rgbToHex({ r: 0, g: 8, b: 16 })).toBe('#000810')
  })

  it('round-trips hex through hsv', () => {
    ;['#000000', '#ffffff', '#ff0045', '#2aa8dc', '#ffed00', '#4c881d', '#b14bff'].forEach(hex => {
      expect(hsvToHex(hexToHsv(hex))).toBe(hex)
    })
  })
})

describe('hsv conversions', () => {
  it('converts primaries', () => {
    expect(rgbToHsv({ r: 255, g: 0, b: 0 })).toEqual({ h: 0, s: 1, v: 1 })
    expect(rgbToHsv({ r: 0, g: 255, b: 0 }).h).toBeCloseTo(1 / 3)
    expect(rgbToHsv({ r: 0, g: 0, b: 255 }).h).toBeCloseTo(2 / 3)
    expect(rgbToHsv({ r: 128, g: 128, b: 128 }).s).toBe(0)
  })

  it('clamps out-of-range hsv values', () => {
    expect(hsvToRgb({ h: 1.4, s: 2, v: 3 })).toEqual({ r: 255, g: 0, b: 0 })
    expect(hsvToRgb({ h: -0.2, s: -1, v: -1 })).toEqual({ r: 0, g: 0, b: 0 })
  })
})

describe('wheel geometry helpers', () => {
  it('maps the wheel edges to hues', () => {
    expect(positionToHueSaturation(1, 0, 1).h).toBeCloseTo(0)
    expect(positionToHueSaturation(0, 1, 1).h).toBeCloseTo(0.25)
    expect(positionToHueSaturation(-1, 0, 1).h).toBeCloseTo(0.5)
    expect(positionToHueSaturation(0, -1, 1).h).toBeCloseTo(0.75)
  })

  it('clamps saturation to the wheel radius', () => {
    expect(positionToHueSaturation(0, 0, 1).s).toBe(0)
    expect(positionToHueSaturation(0.5, 0, 1).s).toBe(0.5)
    expect(positionToHueSaturation(4, 0, 1).s).toBe(1)
  })

  it('maps slider positions to brightness and back', () => {
    expect(positionToBrightness(-0.5, 1)).toBe(0)
    expect(positionToBrightness(0, 1)).toBe(0.5)
    expect(positionToBrightness(0.5, 1)).toBe(1)
    expect(brightnessToPosition(0, 1)).toBe(-0.5)
    expect(brightnessToPosition(1, 1)).toBe(0.5)
  })

  it('compares swatch arrays', () => {
    expect(arraysEqual(['a', 'b'], ['a', 'b'])).toBe(true)
    expect(arraysEqual(['a'], ['b'])).toBe(false)
    expect(arraysEqual([], [])).toBe(true)
  })
})
