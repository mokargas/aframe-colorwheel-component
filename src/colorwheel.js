import {
  arraysEqual,
  brightnessToPosition,
  hexToHsv,
  hsvToHex,
  hsvToRgb,
  positionToBrightness,
  positionToHueSaturation
} from './color.js'
import { copyText, createBrightnessMaterial, createWheelMaterial, roundedRectShape } from './ui.js'
import { tween } from './tween.js'

if (typeof AFRAME === 'undefined') {
  throw new Error('aframe-colorwheel-component must be loaded after A-Frame')
}

const THREE = AFRAME.THREE

const PADDING = 0.15
const SLIDER_WIDTH = 0.1
const HEX_HEIGHT = 0.1
const SWATCH_HEIGHT = 0.15
const TWEEN_DURATION = 280

const OBJECT3D_NAMES = ['background', 'wheel', 'slider', 'selection', 'swatches']

const DEFAULT_SWATCHES = ['#000000', '#FFFFFF', '#ff0045', '#2aa8dc', '#ffed00', '#4c881d', '#b14bff']

function disposeObject (object) {
  object.traverse(child => {
    if (child.geometry) child.geometry.dispose()

    if (child.material) {
      const materials = Array.isArray(child.material) ? child.material : [child.material]
      materials.forEach(material => {
        if (material.map) material.map.dispose()
        material.dispose()
      })
    }
  })
}

/**
 * Colour wheel picker for A-Frame.
 *
 * The wheel, brightness slider, swatches and cursors are plain THREE meshes owned
 * by the entity, so the UI is ready in the same tick instead of waiting for child
 * primitives to load. Clicks are routed by the intersected mesh.
 */
AFRAME.registerComponent('colorwheel', {
  schema: {
    disabled: { type: 'boolean', default: false },
    backgroundColor: { type: 'color', default: '#FFFFFF' },
    wheelSize: { type: 'number', default: 0.4 },
    showSelection: { type: 'boolean', default: true },
    selectionSize: { type: 'number', default: 0.1 },
    showHexValue: { type: 'boolean', default: false },
    showSwatches: { type: 'boolean', default: false },
    swatches: { type: 'array', default: DEFAULT_SWATCHES }
  },

  init: function () {
    this.hsv = { h: 0, s: 0, v: 1 }
    this.ui = {}
    this.tweens = new Map()
    this.hexValue = hsvToHex(this.hsv)

    this.onClick = this.onClick.bind(this)
    this.onHexClick = this.onHexClick.bind(this)

    this.el.addEventListener('click', this.onClick)
    this.el.setColor = this.setColor.bind(this)
    this.el.getColor = () => hsvToHex(this.hsv)

    this.buildUi()
  },

  update: function (previousData) {
    if (!this.ui.wheel) return

    const structural = ['wheelSize', 'showSelection', 'selectionSize', 'showHexValue', 'showSwatches']
      .some(key => previousData[key] !== undefined && previousData[key] !== this.data[key])

    if (structural) {
      this.buildUi()
      return
    }

    if (previousData.backgroundColor !== undefined) {
      this.ui.background.material.color.set(this.data.backgroundColor)
    }

    if (previousData.swatches !== undefined && !arraysEqual(previousData.swatches, this.data.swatches)) {
      this.buildSwatches()
    }
  },

  buildUi: function () {
    this.teardownUi()

    const radius = this.data.wheelSize
    const width = 2 * radius + 2 * PADDING
    const height = 2 * radius + 2 * PADDING

    this.ui.background = new THREE.Mesh(
      new THREE.ShapeGeometry(roundedRectShape(THREE, width, height, 0.02)),
      new THREE.MeshBasicMaterial({
        color: this.data.backgroundColor,
        side: THREE.DoubleSide,
        fog: false
      })
    )
    this.ui.background.position.z = -0.001
    this.el.setObject3D('background', this.ui.background)

    this.ui.wheel = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 64),
      createWheelMaterial(THREE, this.hsv.v)
    )
    this.ui.wheel.position.z = 0.001
    this.el.setObject3D('wheel', this.ui.wheel)

    this.ui.slider = new THREE.Mesh(
      new THREE.PlaneGeometry(SLIDER_WIDTH, (radius + PADDING) * 2),
      createBrightnessMaterial(THREE)
    )
    this.ui.slider.position.set(radius + SLIDER_WIDTH, 0, 0.001)
    this.el.setObject3D('slider', this.ui.slider)

    if (this.data.showSelection) {
      this.ui.selection = new THREE.Mesh(
        new THREE.CircleGeometry(this.data.selectionSize, 48),
        new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide, fog: false })
      )
      this.ui.selection.position.set(-radius, radius, 0.002)
      this.el.setObject3D('selection', this.ui.selection)
    }

    this.buildCursors(radius)
    this.buildSwatches()
    this.buildHexValue(radius)

    this.restoreCursors()
    this.updateColor(false)
    this.refreshRaycasters()
  },

  buildCursors: function (radius) {
    const cursorRadius = 0.025
    const tube = Math.max(0.002, cursorRadius - 0.02)

    this.ui.wheelCursor = new THREE.Mesh(
      new THREE.TorusGeometry(cursorRadius, tube, 12, 36),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, side: THREE.DoubleSide, fog: false })
    )
    this.ui.wheelCursor.position.z = 0.006
    this.ui.wheel.add(this.ui.wheelCursor)

    this.ui.brightnessCursor = new THREE.Mesh(
      new THREE.TorusGeometry(cursorRadius, tube, 12, 36),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, side: THREE.DoubleSide, fog: false })
    )
    this.ui.brightnessCursor.position.set(0, 0, 0.006)
    this.ui.slider.add(this.ui.brightnessCursor)

    this.ui.sliderHeight = (radius + PADDING) * 2
  },

  buildSwatches: function () {
    const existing = this.el.getObject3D('swatches')

    if (existing) {
      this.el.removeObject3D('swatches')
      disposeObject(existing)
    }

    if (!this.data.showSwatches) return

    const swatchData = this.data.swatches
    if (!Array.isArray(swatchData) || swatchData.length === 0) return

    const radius = this.data.wheelSize
    const containerWidth = (radius + PADDING) * 2
    const swatchWidth = containerWidth / swatchData.length

    const group = new THREE.Group()
    group.rotation.x = THREE.MathUtils.degToRad(-30)
    group.position.set(0, -(radius * 2) + SWATCH_HEIGHT, 0.03)

    swatchData.forEach((color, index) => {
      const swatch = new THREE.Mesh(
        new THREE.PlaneGeometry(swatchWidth, SWATCH_HEIGHT),
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, fog: false })
      )

      swatch.position.set(-(containerWidth - swatchWidth) / 2 + index * swatchWidth, 0, 0.001)
      swatch.userData.swatchColor = color
      group.add(swatch)
    })

    this.el.setObject3D('swatches', group)
    this.refreshRaycasters()
  },

  buildHexValue: function (radius) {
    if (!this.data.showHexValue) return

    const width = 2 * (radius + PADDING) - SLIDER_WIDTH

    this.hexEntity = document.createElement('a-entity')
    this.hexEntity.setAttribute('geometry', {
      primitive: 'plane',
      width,
      height: HEX_HEIGHT
    })
    this.hexEntity.setAttribute('material', {
      shader: 'flat',
      color: '#000000',
      opacity: 0,
      transparent: true
    })
    this.hexEntity.setAttribute('text', {
      value: this.hexValue.toUpperCase(),
      width,
      height: HEX_HEIGHT,
      align: 'right',
      baseline: 'center',
      wrapCount: 20.4,
      color: '#666666'
    })
    this.hexEntity.setAttribute('position', { x: -SLIDER_WIDTH, y: radius + HEX_HEIGHT, z: 0 })
    this.hexEntity.addEventListener('click', this.onHexClick)
    this.el.appendChild(this.hexEntity)
  },

  restoreCursors: function () {
    const radius = this.data.wheelSize
    const wheelRadius = this.hsv.s * radius
    const angle = this.hsv.h * Math.PI * 2

    this.ui.wheelCursor.position.set(
      wheelRadius * Math.cos(angle),
      wheelRadius * Math.sin(angle),
      this.ui.wheelCursor.position.z
    )

    this.ui.brightnessCursor.position.set(
      0,
      brightnessToPosition(this.hsv.v, this.ui.sliderHeight),
      this.ui.brightnessCursor.position.z
    )

    this.ui.wheel.material.uniforms.brightness.value = this.hsv.v
  },

  onClick: function (event) {
    if (this.data.disabled) return

    const intersection = event.detail && event.detail.intersection
    const object = intersection && intersection.object
    if (!object) return

    if (object === this.ui.wheel) {
      this.onHueDown(intersection.point)
    } else if (object === this.ui.slider) {
      this.onBrightnessDown(intersection.point)
    } else if (object.userData && object.userData.swatchColor) {
      this.setColor(object.userData.swatchColor)
    }
  },

  onHexClick: function () {
    copyText(this.hexValue).then(copied => {
      this.el.emit('colorwheel-copied', { value: this.hexValue, copied })
    })
  },

  onHueDown: function (worldPosition) {
    this.ui.wheel.updateMatrixWorld()
    const local = this.ui.wheel.worldToLocal(worldPosition.clone())
    const radius = this.data.wheelSize
    const { h, s } = positionToHueSaturation(local.x, local.y, radius)

    this.hsv.h = h
    this.hsv.s = s

    this.tweenPosition(
      'wheelCursor',
      this.ui.wheelCursor,
      new THREE.Vector3(local.x, local.y, this.ui.wheelCursor.position.z)
    )

    this.updateColor()
  },

  onBrightnessDown: function (worldPosition) {
    this.ui.slider.updateMatrixWorld()
    const local = this.ui.slider.worldToLocal(worldPosition.clone())
    const brightness = positionToBrightness(local.y, this.ui.sliderHeight)
    const clampedY = brightnessToPosition(brightness, this.ui.sliderHeight)

    this.hsv.v = brightness
    this.ui.wheel.material.uniforms.brightness.value = brightness

    this.tweenPosition(
      'brightnessCursor',
      this.ui.brightnessCursor,
      new THREE.Vector3(0, clampedY, this.ui.brightnessCursor.position.z)
    )

    this.updateColor()
  },

  setColor: function (hex) {
    const hsv = hexToHsv(hex)
    if (!hsv) return false

    this.hsv = hsv
    this.restoreCursors()
    this.updateColor()
    return true
  },

  updateColor: function (emit = true) {
    const rgb = hsvToRgb(this.hsv)
    const hex = hsvToHex(this.hsv)
    const style = `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`

    this.hexValue = hex

    if (this.ui.selection) {
      this.tweenColor('selection', this.ui.selection.material, new THREE.Color(style))
    }

    const contrast = this.hsv.v >= 0.5 ? 0x000000 : 0xffffff
    this.tweenColor('wheelCursorColor', this.ui.wheelCursor.material, new THREE.Color(contrast))
    this.tweenColor('brightnessCursorColor', this.ui.brightnessCursor.material, new THREE.Color(contrast))

    if (this.hexEntity) {
      this.hexEntity.setAttribute('text', 'value', hex.toUpperCase())
    }

    if (!emit) return

    const detail = {
      style,
      rgb,
      hsv: { ...this.hsv },
      hex
    }

    this.el.emit('changecolor', detail)

    if (document.body) {
      const event = new CustomEvent('didchangecolor', { detail })
      document.body.dispatchEvent(event)
    }
  },

  tweenPosition: function (key, object, to) {
    const from = object.position.clone()

    this.startTween(key, tween({
      duration: TWEEN_DURATION,
      onUpdate: progress => object.position.lerpVectors(from, to, progress)
    }))
  },

  tweenColor: function (key, material, to) {
    const from = material.color.clone()
    const target = to.clone()

    this.startTween(key, tween({
      duration: TWEEN_DURATION,
      onUpdate: progress => material.color.copy(from).lerp(target, progress)
    }))
  },

  startTween: function (key, stop) {
    this.stopTween(key)
    this.tweens.set(key, stop)
  },

  stopTween: function (key) {
    const stop = this.tweens.get(key)
    if (!stop) return
    stop()
    this.tweens.delete(key)
  },

  stopAllTweens: function () {
    this.tweens.forEach(stop => stop())
    this.tweens.clear()
  },

  refreshRaycasters: function () {
    const sceneEl = this.el.sceneEl
    if (!sceneEl) return

    sceneEl.querySelectorAll('[raycaster]').forEach(element => {
      const raycaster = element.components && element.components.raycaster
      if (raycaster && raycaster.refreshObjects) raycaster.refreshObjects()
    })
  },

  teardownUi: function () {
    this.stopAllTweens()

    OBJECT3D_NAMES.forEach(name => {
      const object = this.el.getObject3D(name)
      if (!object) return
      this.el.removeObject3D(name)
      disposeObject(object)
    })

    if (this.hexEntity) {
      this.hexEntity.removeEventListener('click', this.onHexClick)
      this.hexEntity.parentNode && this.hexEntity.parentNode.removeChild(this.hexEntity)
      this.hexEntity = null
    }

    this.ui = {}
  },

  remove: function () {
    this.el.removeEventListener('click', this.onClick)
    this.teardownUi()
    delete this.el.setColor
    delete this.el.getColor
  }
})

AFRAME.registerPrimitive('a-colorwheel', {
  defaultComponents: {
    colorwheel: {}
  },
  mappings: {
    disabled: 'colorwheel.disabled',
    backgroundcolor: 'colorwheel.backgroundColor',
    showselection: 'colorwheel.showSelection',
    wheelsize: 'colorwheel.wheelSize',
    selectionsize: 'colorwheel.selectionSize',
    showhexvalue: 'colorwheel.showHexValue',
    showswatches: 'colorwheel.showSwatches',
    swatches: 'colorwheel.swatches'
  }
})

