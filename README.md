# aframe-colorwheel-component

A colour wheel picker for [A-Frame](https://aframe.io): hue/saturation wheel,
brightness slider, optional swatches, optional hex readout and copy to clipboard.

- A-Frame 1.5+ (tested on 1.8)
- Works with the mouse cursor, controller cursors and laser controls
- UI is built from plain THREE meshes owned by the entity, so it is interactive
  in the same tick it is created

**Live demo:** https://mokargas.github.io/aframe-colorwheel-component/

[Sky tint](https://mokargas.github.io/aframe-colorwheel-component/examples/basic/) · [Swatches](https://mokargas.github.io/aframe-colorwheel-component/examples/swatches/) · [Hex readout](https://mokargas.github.io/aframe-colorwheel-component/examples/hex/) · [Props](https://mokargas.github.io/aframe-colorwheel-component/examples/props/)

## Install

### Script tag

```html
<script src="https://aframe.io/releases/1.8.0/aframe.min.js"></script>
<script src="https://unpkg.com/aframe-colorwheel-component/dist/aframe-colorwheel-component.min.js"></script>
```

### npm

```bash
npm install aframe aframe-colorwheel-component
```

```js
import 'aframe'
import 'aframe-colorwheel-component'
```

## Usage

```html
<a-scene>
  <a-entity camera look-controls="pointerLockEnabled: false">
    <a-entity cursor="rayOrigin: mouse" raycaster="far: 20"></a-entity>
  </a-entity>

  <a-colorwheel position="-1 1.4 -1.8" rotation="0 18 0" showhexvalue="true"></a-colorwheel>
</a-scene>
```

Listen for the colour:

```js
AFRAME.registerComponent('colour-target', {
  init () {
    this.onColour = event => {
      this.el.setAttribute('material', 'color', event.detail.hex)
    }
    document.body.addEventListener('didchangecolor', this.onColour)
  },
  remove () {
    document.body.removeEventListener('didchangecolor', this.onColour)
  }
})
```

The event fires with:

```js
{
  style: 'rgb(42, 168, 220)',
  rgb: { r: 42, g: 168, b: 220 },
  hsv: { h: 0.55, s: 0.81, v: 0.86 },
  hex: '#2aa8dc'
}
```

## API

| Property | Type | Default | Description |
| --- | --- | --- | --- |
| `disabled` | boolean | `false` | Ignore clicks. |
| `backgroundColor` | color | `#FFFFFF` | Panel background. |
| `wheelSize` | number | `0.4` | Wheel radius in metres. The panel is sized from it. |
| `showSelection` | boolean | `true` | Show the selected-colour circle in the top-left corner. |
| `selectionSize` | number | `0.1` | Radius of the selection circle. |
| `showHexValue` | boolean | `false` | Show the current hex value above the panel. Click it to copy. |
| `showSwatches` | boolean | `false` | Show a swatch strip below the panel. |
| `swatches` | array | black, white, red, blue, yellow, green, purple | Swatch colours, as a comma-separated attribute or an array. |

The `a-colorwheel` primitive maps the lowercase attribute names
(`backgroundcolor`, `wheelsize`, `showselection`, `selectionsize`,
`showhexvalue`, `showswatches`).

All properties are reactive. `swatches` rebuilds the strip in place; `wheelSize`,
`showSelection`, `selectionSize`, `showHexValue` and `showSwatches` rebuild the UI.

## Events and methods

| Event | Detail | When |
| --- | --- | --- |
| `changecolor` | `{ style, rgb, hsv, hex }` | Emitted on the colour wheel entity after a pick. |
| `didchangecolor` | same detail | Emitted on `document.body` for legacy listeners. |
| `colorwheel-copied` | `{ value, copied }` | The hex readout was clicked. |

```js
const wheel = document.querySelector('a-colorwheel')
wheel.setColor('#2aa8dc')   // returns false for an invalid value
wheel.getColor()            // '#2aa8dc'
```

`setColor` moves both cursors and emits `changecolor`.

## Notes

- The component does not depend on `aframe-rounded`, A-Frame Material, TWEEN,
  lodash or clipboard libraries. Rounded corners come from a THREE.Shape, tweens
  from a local rAF helper and copying from `navigator.clipboard` with a
  `document.execCommand` fallback.
- The examples leave the raycaster unfiltered. If your scene has other
  interactive geometry, give the wheel entity a class and filter with
  `objects: .colorwheel` so only the picker can receive the click.
- The picker is flat, so it is best mounted on a wall, panel or controller menu.

## Development

```bash
npm install
npm run dev       # examples at http://localhost:5173
npm test
npm run lint
npm run build     # dist/aframe-colorwheel-component{,.min}.js
```

## Licence

MIT. Original component by Mo Kargas (DEVLAD).
