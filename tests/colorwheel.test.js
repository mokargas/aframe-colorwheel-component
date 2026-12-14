import { beforeAll, describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'

const registered = {}
const primitives = {}

const defaults = {
  disabled: false,
  backgroundColor: '#ffffff',
  wheelSize: 0.4,
  showSelection: true,
  selectionSize: 0.1,
  showHexValue: false,
  showSwatches: false,
  swatches: ['#000000', '#FFFFFF', '#ff0045', '#2aa8dc', '#ffed00', '#4c881d', '#b14bff']
}

beforeAll(async () => {
  vi.stubGlobal('requestAnimationFrame', undefined)
  vi.stubGlobal('AFRAME', {
    THREE,
    registerComponent: (name, definition) => {
      registered[name] = definition
    },
    registerPrimitive: (name, definition) => {
      primitives[name] = definition
    }
  })

  await import('../index.js')
})

function createEl () {
  const objects = new Map()
  const listeners = new Map()

  return {
    object3D: new THREE.Group(),
    sceneEl: {
      object3D: new THREE.Group(),
      querySelectorAll: () => []
    },
    emit: vi.fn(),
    setObject3D (name, object) {
      objects.set(name, object)
      this.object3D.add(object)
    },
    getObject3D (name) {
      return objects.get(name)
    },
    removeObject3D (name) {
      const object = objects.get(name)
      if (object) this.object3D.remove(object)
      objects.delete(name)
    },
    addEventListener (type, handler) {
      listeners.set(type, handler)
    },
    removeEventListener (type) {
      listeners.delete(type)
    },
    listeners
  }
}

function createComponent (overrides = {}) {
  const definition = registered.colorwheel
  if (!definition) throw new Error('colorwheel component was not registered')

  const el = createEl()
  const component = Object.create(definition)
  component.el = el
  component.data = { ...defaults, ...overrides }

  definition.init.call(component)

  return { component, el, definition }
}

function clickAt (component, object, point) {
  component.onClick({
    detail: {
      intersection: { object, point: new THREE.Vector3(point.x, point.y, point.z) }
    }
  })
}

describe('colorwheel', () => {
  it('registers the a-colorwheel primitive', () => {
    expect(primitives['a-colorwheel']).toBeDefined()
    expect(primitives['a-colorwheel'].defaultComponents.colorwheel).toEqual({})
  })

  it('builds the wheel, slider, background and selection synchronously', () => {
    const { component, el } = createComponent()

    expect(el.getObject3D('background')).toBeDefined()
    expect(el.getObject3D('wheel')).toBeDefined()
    expect(el.getObject3D('slider')).toBeDefined()
    expect(el.getObject3D('selection')).toBeDefined()
    expect(component.ui.wheel.material.uniforms.brightness.value).toBe(1)
    expect(component.ui.wheelCursor.parent).toBe(component.ui.wheel)
    expect(component.ui.brightnessCursor.parent).toBe(component.ui.slider)
  })

  it('omits the selection circle when disabled by data', () => {
    const { el } = createComponent({ showSelection: false })

    expect(el.getObject3D('selection')).toBeUndefined()
  })

  it('reads hue and saturation from a wheel click', () => {
    const { component, el } = createComponent()

    clickAt(component, component.ui.wheel, { x: 0, y: 0.4, z: 0 })

    expect(component.hsv.h).toBeCloseTo(0.25)
    expect(component.hsv.s).toBeCloseTo(1)
    expect(el.emit).toHaveBeenCalledWith('changecolor', expect.objectContaining({ hex: '#80ff00' }))
  })

  it('reads brightness from a slider click', () => {
    const { component } = createComponent()

    clickAt(component, component.ui.slider, { x: 0.5, y: 0.275, z: 0 })

    expect(component.hsv.v).toBeCloseTo(0.75)
    expect(component.ui.wheel.material.uniforms.brightness.value).toBeCloseTo(0.75)
  })

  it('ignores clicks while disabled', () => {
    const { component, el } = createComponent({ disabled: true })

    clickAt(component, component.ui.wheel, { x: 0, y: 0.4, z: 0 })

    expect(el.emit).not.toHaveBeenCalled()
    expect(component.hsv.h).toBe(0)
  })

  it('creates swatches and applies their colour', () => {
    const { component, el } = createComponent({ showSwatches: true })
    const group = el.getObject3D('swatches')

    expect(group.children).toHaveLength(7)

    clickAt(component, group.children[3], { x: 0, y: 0, z: 0 })

    expect(component.el.getColor()).toBe('#2aa8dc')
  })

  it('sets and reports colours through the public helpers', () => {
    const { el } = createComponent()

    expect(el.setColor('#ff0045')).toBe(true)
    expect(el.getColor()).toBe('#ff0045')
    expect(el.setColor('not-a-colour')).toBe(false)
    expect(el.getColor()).toBe('#ff0045')
  })

  it('updates the background colour in place', () => {
    const { component, definition, el } = createComponent()

    component.data = { ...component.data, backgroundColor: '#00ff00' }
    definition.update.call(component, { ...defaults })

    expect(el.getObject3D('background').material.color.getHexString()).toBe('00ff00')
  })

  it('rebuilds swatches when the list changes', () => {
    const { component, definition, el } = createComponent({ showSwatches: true })

    component.data = { ...component.data, swatches: ['#111111', '#222222'] }
    definition.update.call(component, { ...defaults, showSwatches: true })

    const group = el.getObject3D('swatches')
    expect(group.children).toHaveLength(2)
    expect(group.children[0].material.color.getHexString()).toBe('111111')
  })

  it('rebuilds when wheel size changes', () => {
    const { component, definition, el } = createComponent()
    const wheel = el.getObject3D('wheel')

    component.data = { ...component.data, wheelSize: 0.8 }
    definition.update.call(component, { ...defaults })

    expect(el.getObject3D('wheel')).not.toBe(wheel)
    expect(el.getObject3D('wheel').geometry.parameters.radius).toBe(0.8)
  })

  it('cleans up meshes, tweens and listeners on remove', () => {
    const { component, definition, el } = createComponent({ showSwatches: true })

    definition.remove.call(component)

    expect(el.object3D.children).toHaveLength(0)
    expect(el.listeners.size).toBe(0)
    expect(el.setColor).toBeUndefined()
    expect(el.getColor).toBeUndefined()
    expect(component.tweens.size).toBe(0)
  })
})



