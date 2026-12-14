var AFrameColorwheel = (function(exports) {
	Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
	// src/color.js
	var clamp01 = (value) => Math.min(1, Math.max(0, value));
	function hexToRgb(hex) {
		if (typeof hex !== "string") return null;
		const normalized = hex.trim().replace(/^#?([a-f\d])([a-f\d])([a-f\d])$/i, "#$1$1$2$2$3$3").replace(/^#/, "");
		if (!/^[a-f\d]{6}$/i.test(normalized)) return null;
		return {
			r: parseInt(normalized.slice(0, 2), 16),
			g: parseInt(normalized.slice(2, 4), 16),
			b: parseInt(normalized.slice(4, 6), 16)
		};
	}
	function rgbToHex({ r, g, b }) {
		const part = (value) => Math.round(clamp01(value / 255) * 255).toString(16).padStart(2, "0");
		return `#${part(r)}${part(g)}${part(b)}`;
	}
	function rgbToHsv({ r, g, b }) {
		const red = r / 255;
		const green = g / 255;
		const blue = b / 255;
		const max = Math.max(red, green, blue);
		const delta = max - Math.min(red, green, blue);
		let h = 0;
		if (delta !== 0) {
			if (max === red) h = (green - blue) / delta % 6;
			else if (max === green) h = (blue - red) / delta + 2;
			else h = (red - green) / delta + 4;
			h /= 6;
			if (h < 0) h += 1;
		}
		return {
			h,
			s: max === 0 ? 0 : delta / max,
			v: max
		};
	}
	function hsvToRgb({ h, s, v }) {
		const hue = clamp01(h) * 6;
		const saturation = clamp01(s);
		const value = clamp01(v);
		const i = Math.floor(hue);
		const f = hue - i;
		const p = value * (1 - saturation);
		const q = value * (1 - f * saturation);
		const t = value * (1 - (1 - f) * saturation);
		let r;
		let g;
		let b;
		switch (i % 6) {
			case 0:
				r = value;
				g = t;
				b = p;
				break;
			case 1:
				r = q;
				g = value;
				b = p;
				break;
			case 2:
				r = p;
				g = value;
				b = t;
				break;
			case 3:
				r = p;
				g = q;
				b = value;
				break;
			case 4:
				r = t;
				g = p;
				b = value;
				break;
			default:
				r = value;
				g = p;
				b = q;
		}
		return {
			r: Math.round(r * 255),
			g: Math.round(g * 255),
			b: Math.round(b * 255)
		};
	}
	function hsvToHex(hsv) {
		return rgbToHex(hsvToRgb(hsv));
	}
	function hexToHsv(hex) {
		const rgb = hexToRgb(hex);
		return rgb ? rgbToHsv(rgb) : null;
	}
	/**
	* Hue and saturation for a point on the wheel, in the wheel's local space.
	*/
	function positionToHueSaturation(x, y, radius) {
		return {
			h: (Math.atan2(y, x) / (Math.PI * 2) + 1) % 1,
			s: clamp01(Math.sqrt(x * x + y * y) / radius)
		};
	}
	/**
	* Brightness from a vertical position on the slider, in the slider's local space.
	*/
	function positionToBrightness(y, height) {
		return clamp01((y + height / 2) / height);
	}
	function brightnessToPosition(brightness, height) {
		return (clamp01(brightness) - .5) * height;
	}
	function arraysEqual(a = [], b = []) {
		return a.length === b.length && a.every((value, index) => value === b[index]);
	}
	// src/ui.js
	function roundedRectShape(THREE, width, height, radius) {
		const halfWidth = width / 2;
		const halfHeight = height / 2;
		const r = Math.min(radius, halfWidth, halfHeight);
		const shape = new THREE.Shape();
		shape.moveTo(-halfWidth + r, -halfHeight);
		shape.lineTo(halfWidth - r, -halfHeight);
		shape.quadraticCurveTo(halfWidth, -halfHeight, halfWidth, -halfHeight + r);
		shape.lineTo(halfWidth, halfHeight - r);
		shape.quadraticCurveTo(halfWidth, halfHeight, halfWidth - r, halfHeight);
		shape.lineTo(-halfWidth + r, halfHeight);
		shape.quadraticCurveTo(-halfWidth, halfHeight, -halfWidth, halfHeight - r);
		shape.lineTo(-halfWidth, -halfHeight + r);
		shape.quadraticCurveTo(-halfWidth, -halfHeight, -halfWidth + r, -halfHeight);
		return shape;
	}
	function createWheelMaterial(THREE, brightness) {
		return new THREE.ShaderMaterial({
			uniforms: { brightness: { value: brightness } },
			vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
			fragmentShader: `
      #define M_PI2 6.28318530718
      uniform float brightness;
      varying vec2 vUv;

      vec3 hsb2rgb(in vec3 c) {
        vec3 rgb = clamp(abs(mod(c.x * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
        rgb = rgb * rgb * (3.0 - 2.0 * rgb);
        return c.z * mix(vec3(1.0), rgb, c.y);
      }

      void main() {
        vec2 toCenter = vec2(0.5) - vUv;
        float angle = atan(toCenter.y, toCenter.x);
        float radius = length(toCenter) * 2.0;
        vec3 color = hsb2rgb(vec3((angle / M_PI2) + 0.5, radius, brightness));
        gl_FragColor = vec4(color, 1.0);
      }
    `,
			side: THREE.DoubleSide,
			depthWrite: true,
			fog: false
		});
	}
	function createBrightnessMaterial(THREE) {
		return new THREE.ShaderMaterial({
			uniforms: {
				color1: { value: new THREE.Color(0xffffff) },
				color2: { value: new THREE.Color(0) }
			},
			vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
			fragmentShader: `
      uniform vec3 color1;
      uniform vec3 color2;
      varying vec2 vUv;

      void main() {
        vec4 c1 = vec4(color1, 1.0);
        vec4 c2 = vec4(color2, 1.0);
        vec4 color = mix(c2, c1, smoothstep(0.0, 1.0, vUv.y));
        gl_FragColor = color;
      }
    `,
			side: THREE.DoubleSide,
			fog: false
		});
	}
	async function copyText(text) {
		if (navigator.clipboard && navigator.clipboard.writeText) try {
			await navigator.clipboard.writeText(text);
			return true;
		} catch (error) {}
		try {
			const field = document.createElement("textarea");
			field.value = text;
			field.setAttribute("readonly", "");
			field.style.position = "fixed";
			field.style.opacity = "0";
			document.body.appendChild(field);
			field.select();
			const copied = document.execCommand("copy");
			document.body.removeChild(field);
			return copied;
		} catch (error) {
			return false;
		}
	}
	// src/tween.js
	var easings = {
		linear: (t) => t,
		cubicOut: (t) => 1 - Math.pow(1 - t, 3),
		cubicInOut: (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
	};
	/**
	* Drive a value from 0 to 1 over time. Returns a stop function.
	*/
	function tween({ duration = 280, easing = easings.cubicOut, onUpdate, onComplete }) {
		if (typeof requestAnimationFrame !== "function") {
			onUpdate(1);
			if (onComplete) onComplete();
			return () => {};
		}
		const start = performance.now();
		let frame = 0;
		let stopped = false;
		const step = (now) => {
			if (stopped) return;
			const progress = duration <= 0 ? 1 : Math.min(1, (now - start) / duration);
			onUpdate(easing(progress));
			if (progress < 1) frame = requestAnimationFrame(step);
			else if (onComplete) onComplete();
		};
		frame = requestAnimationFrame(step);
		return () => {
			stopped = true;
			cancelAnimationFrame(frame);
		};
	}
	// src/colorwheel.js
	if (typeof AFRAME === "undefined") throw new Error("aframe-colorwheel-component must be loaded after A-Frame");
	var THREE = AFRAME.THREE;
	var PADDING = .15;
	var SLIDER_WIDTH = .1;
	var HEX_HEIGHT = .1;
	var SWATCH_HEIGHT = .15;
	var TWEEN_DURATION = 280;
	var OBJECT3D_NAMES = [
		"background",
		"wheel",
		"slider",
		"selection",
		"swatches"
	];
	var DEFAULT_SWATCHES = [
		"#000000",
		"#FFFFFF",
		"#ff0045",
		"#2aa8dc",
		"#ffed00",
		"#4c881d",
		"#b14bff"
	];
	function disposeObject(object) {
		object.traverse((child) => {
			if (child.geometry) child.geometry.dispose();
			if (child.material) (Array.isArray(child.material) ? child.material : [child.material]).forEach((material) => {
				if (material.map) material.map.dispose();
				material.dispose();
			});
		});
	}
	/**
	* Colour wheel picker for A-Frame.
	*
	* The wheel, brightness slider, swatches and cursors are plain THREE meshes owned
	* by the entity, so the UI is ready in the same tick instead of waiting for child
	* primitives to load. Clicks are routed by the intersected mesh.
	*/
	AFRAME.registerComponent("colorwheel", {
		schema: {
			disabled: {
				type: "boolean",
				default: false
			},
			backgroundColor: {
				type: "color",
				default: "#FFFFFF"
			},
			wheelSize: {
				type: "number",
				default: .4
			},
			showSelection: {
				type: "boolean",
				default: true
			},
			selectionSize: {
				type: "number",
				default: .1
			},
			showHexValue: {
				type: "boolean",
				default: false
			},
			showSwatches: {
				type: "boolean",
				default: false
			},
			swatches: {
				type: "array",
				default: DEFAULT_SWATCHES
			}
		},
		init: function() {
			this.hsv = {
				h: 0,
				s: 0,
				v: 1
			};
			this.ui = {};
			this.tweens = /* @__PURE__ */ new Map();
			this.hexValue = hsvToHex(this.hsv);
			this.onClick = this.onClick.bind(this);
			this.onHexClick = this.onHexClick.bind(this);
			this.el.addEventListener("click", this.onClick);
			this.el.setColor = this.setColor.bind(this);
			this.el.getColor = () => hsvToHex(this.hsv);
			this.buildUi();
		},
		update: function(previousData) {
			if (!this.ui.wheel) return;
			if ([
				"wheelSize",
				"showSelection",
				"selectionSize",
				"showHexValue",
				"showSwatches"
			].some((key) => previousData[key] !== void 0 && previousData[key] !== this.data[key])) {
				this.buildUi();
				return;
			}
			if (previousData.backgroundColor !== void 0) this.ui.background.material.color.set(this.data.backgroundColor);
			if (previousData.swatches !== void 0 && !arraysEqual(previousData.swatches, this.data.swatches)) this.buildSwatches();
		},
		buildUi: function() {
			this.teardownUi();
			const radius = this.data.wheelSize;
			const width = 2 * radius + 2 * PADDING;
			const height = 2 * radius + 2 * PADDING;
			this.ui.background = new THREE.Mesh(new THREE.ShapeGeometry(roundedRectShape(THREE, width, height, .02)), new THREE.MeshBasicMaterial({
				color: this.data.backgroundColor,
				side: THREE.DoubleSide,
				fog: false
			}));
			this.ui.background.position.z = -.001;
			this.el.setObject3D("background", this.ui.background);
			this.ui.wheel = new THREE.Mesh(new THREE.CircleGeometry(radius, 64), createWheelMaterial(THREE, this.hsv.v));
			this.ui.wheel.position.z = .001;
			this.el.setObject3D("wheel", this.ui.wheel);
			this.ui.slider = new THREE.Mesh(new THREE.PlaneGeometry(SLIDER_WIDTH, (radius + PADDING) * 2), createBrightnessMaterial(THREE));
			this.ui.slider.position.set(radius + SLIDER_WIDTH, 0, .001);
			this.el.setObject3D("slider", this.ui.slider);
			if (this.data.showSelection) {
				this.ui.selection = new THREE.Mesh(new THREE.CircleGeometry(this.data.selectionSize, 48), new THREE.MeshBasicMaterial({
					color: "#ffffff",
					side: THREE.DoubleSide,
					fog: false
				}));
				this.ui.selection.position.set(-radius, radius, .002);
				this.el.setObject3D("selection", this.ui.selection);
			}
			this.buildCursors(radius);
			this.buildSwatches();
			this.buildHexValue(radius);
			this.restoreCursors();
			this.updateColor(false);
			this.refreshRaycasters();
		},
		buildCursors: function(radius) {
			const cursorRadius = .025;
			const tube = Math.max(.002, .005000000000000001);
			this.ui.wheelCursor = new THREE.Mesh(new THREE.TorusGeometry(cursorRadius, tube, 12, 36), new THREE.MeshBasicMaterial({
				color: 0,
				transparent: true,
				side: THREE.DoubleSide,
				fog: false
			}));
			this.ui.wheelCursor.position.z = .006;
			this.ui.wheel.add(this.ui.wheelCursor);
			this.ui.brightnessCursor = new THREE.Mesh(new THREE.TorusGeometry(cursorRadius, tube, 12, 36), new THREE.MeshBasicMaterial({
				color: 0,
				transparent: true,
				side: THREE.DoubleSide,
				fog: false
			}));
			this.ui.brightnessCursor.position.set(0, 0, .006);
			this.ui.slider.add(this.ui.brightnessCursor);
			this.ui.sliderHeight = (radius + PADDING) * 2;
		},
		buildSwatches: function() {
			const existing = this.el.getObject3D("swatches");
			if (existing) {
				this.el.removeObject3D("swatches");
				disposeObject(existing);
			}
			if (!this.data.showSwatches) return;
			const swatchData = this.data.swatches;
			if (!Array.isArray(swatchData) || swatchData.length === 0) return;
			const radius = this.data.wheelSize;
			const containerWidth = (radius + PADDING) * 2;
			const swatchWidth = containerWidth / swatchData.length;
			const group = new THREE.Group();
			group.rotation.x = THREE.MathUtils.degToRad(-30);
			group.position.set(0, -(radius * 2) + SWATCH_HEIGHT, .03);
			swatchData.forEach((color, index) => {
				const swatch = new THREE.Mesh(new THREE.PlaneGeometry(swatchWidth, SWATCH_HEIGHT), new THREE.MeshBasicMaterial({
					color,
					side: THREE.DoubleSide,
					fog: false
				}));
				swatch.position.set(-(containerWidth - swatchWidth) / 2 + index * swatchWidth, 0, .001);
				swatch.userData.swatchColor = color;
				group.add(swatch);
			});
			this.el.setObject3D("swatches", group);
			this.refreshRaycasters();
		},
		buildHexValue: function(radius) {
			if (!this.data.showHexValue) return;
			const width = 2 * (radius + PADDING) - SLIDER_WIDTH;
			this.hexEntity = document.createElement("a-entity");
			this.hexEntity.setAttribute("geometry", {
				primitive: "plane",
				width,
				height: HEX_HEIGHT
			});
			this.hexEntity.setAttribute("material", {
				shader: "flat",
				color: "#000000",
				opacity: 0,
				transparent: true
			});
			this.hexEntity.setAttribute("text", {
				value: this.hexValue.toUpperCase(),
				width,
				height: HEX_HEIGHT,
				align: "right",
				baseline: "center",
				wrapCount: 20.4,
				color: "#666666"
			});
			this.hexEntity.setAttribute("position", {
				x: -.1,
				y: radius + HEX_HEIGHT,
				z: 0
			});
			this.hexEntity.addEventListener("click", this.onHexClick);
			this.el.appendChild(this.hexEntity);
		},
		restoreCursors: function() {
			const radius = this.data.wheelSize;
			const wheelRadius = this.hsv.s * radius;
			const angle = this.hsv.h * Math.PI * 2;
			this.ui.wheelCursor.position.set(wheelRadius * Math.cos(angle), wheelRadius * Math.sin(angle), this.ui.wheelCursor.position.z);
			this.ui.brightnessCursor.position.set(0, brightnessToPosition(this.hsv.v, this.ui.sliderHeight), this.ui.brightnessCursor.position.z);
			this.ui.wheel.material.uniforms.brightness.value = this.hsv.v;
		},
		onClick: function(event) {
			if (this.data.disabled) return;
			const intersection = event.detail && event.detail.intersection;
			const object = intersection && intersection.object;
			if (!object) return;
			if (object === this.ui.wheel) this.onHueDown(intersection.point);
			else if (object === this.ui.slider) this.onBrightnessDown(intersection.point);
			else if (object.userData && object.userData.swatchColor) this.setColor(object.userData.swatchColor);
		},
		onHexClick: function() {
			copyText(this.hexValue).then((copied) => {
				this.el.emit("colorwheel-copied", {
					value: this.hexValue,
					copied
				});
			});
		},
		onHueDown: function(worldPosition) {
			this.ui.wheel.updateMatrixWorld();
			const local = this.ui.wheel.worldToLocal(worldPosition.clone());
			const radius = this.data.wheelSize;
			const { h, s } = positionToHueSaturation(local.x, local.y, radius);
			this.hsv.h = h;
			this.hsv.s = s;
			this.tweenPosition("wheelCursor", this.ui.wheelCursor, new THREE.Vector3(local.x, local.y, this.ui.wheelCursor.position.z));
			this.updateColor();
		},
		onBrightnessDown: function(worldPosition) {
			this.ui.slider.updateMatrixWorld();
			const brightness = positionToBrightness(this.ui.slider.worldToLocal(worldPosition.clone()).y, this.ui.sliderHeight);
			const clampedY = brightnessToPosition(brightness, this.ui.sliderHeight);
			this.hsv.v = brightness;
			this.ui.wheel.material.uniforms.brightness.value = brightness;
			this.tweenPosition("brightnessCursor", this.ui.brightnessCursor, new THREE.Vector3(0, clampedY, this.ui.brightnessCursor.position.z));
			this.updateColor();
		},
		setColor: function(hex) {
			const hsv = hexToHsv(hex);
			if (!hsv) return false;
			this.hsv = hsv;
			this.restoreCursors();
			this.updateColor();
			return true;
		},
		updateColor: function(emit = true) {
			const rgb = hsvToRgb(this.hsv);
			const hex = hsvToHex(this.hsv);
			const style = `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
			this.hexValue = hex;
			if (this.ui.selection) this.tweenColor("selection", this.ui.selection.material, new THREE.Color(style));
			const contrast = this.hsv.v >= .5 ? 0 : 0xffffff;
			this.tweenColor("wheelCursorColor", this.ui.wheelCursor.material, new THREE.Color(contrast));
			this.tweenColor("brightnessCursorColor", this.ui.brightnessCursor.material, new THREE.Color(contrast));
			if (this.hexEntity) this.hexEntity.setAttribute("text", "value", hex.toUpperCase());
			if (!emit) return;
			const detail = {
				style,
				rgb,
				hsv: { ...this.hsv },
				hex
			};
			this.el.emit("changecolor", detail);
			if (document.body) {
				const event = new CustomEvent("didchangecolor", { detail });
				document.body.dispatchEvent(event);
			}
		},
		tweenPosition: function(key, object, to) {
			const from = object.position.clone();
			this.startTween(key, tween({
				duration: TWEEN_DURATION,
				onUpdate: (progress) => object.position.lerpVectors(from, to, progress)
			}));
		},
		tweenColor: function(key, material, to) {
			const from = material.color.clone();
			const target = to.clone();
			this.startTween(key, tween({
				duration: TWEEN_DURATION,
				onUpdate: (progress) => material.color.copy(from).lerp(target, progress)
			}));
		},
		startTween: function(key, stop) {
			this.stopTween(key);
			this.tweens.set(key, stop);
		},
		stopTween: function(key) {
			const stop = this.tweens.get(key);
			if (!stop) return;
			stop();
			this.tweens.delete(key);
		},
		stopAllTweens: function() {
			this.tweens.forEach((stop) => stop());
			this.tweens.clear();
		},
		refreshRaycasters: function() {
			const sceneEl = this.el.sceneEl;
			if (!sceneEl) return;
			sceneEl.querySelectorAll("[raycaster]").forEach((element) => {
				const raycaster = element.components && element.components.raycaster;
				if (raycaster && raycaster.refreshObjects) raycaster.refreshObjects();
			});
		},
		teardownUi: function() {
			this.stopAllTweens();
			OBJECT3D_NAMES.forEach((name) => {
				const object = this.el.getObject3D(name);
				if (!object) return;
				this.el.removeObject3D(name);
				disposeObject(object);
			});
			if (this.hexEntity) {
				this.hexEntity.removeEventListener("click", this.onHexClick);
				this.hexEntity.parentNode && this.hexEntity.parentNode.removeChild(this.hexEntity);
				this.hexEntity = null;
			}
			this.ui = {};
		},
		remove: function() {
			this.el.removeEventListener("click", this.onClick);
			this.teardownUi();
			delete this.el.setColor;
			delete this.el.getColor;
		}
	});
	AFRAME.registerPrimitive("a-colorwheel", {
		defaultComponents: { colorwheel: {} },
		mappings: {
			disabled: "colorwheel.disabled",
			backgroundcolor: "colorwheel.backgroundColor",
			showselection: "colorwheel.showSelection",
			wheelsize: "colorwheel.wheelSize",
			selectionsize: "colorwheel.selectionSize",
			showhexvalue: "colorwheel.showHexValue",
			showswatches: "colorwheel.showSwatches",
			swatches: "colorwheel.swatches"
		}
	});
	exports.arraysEqual = arraysEqual;
	exports.brightnessToPosition = brightnessToPosition;
	exports.copyText = copyText;
	exports.hexToHsv = hexToHsv;
	exports.hexToRgb = hexToRgb;
	exports.hsvToHex = hsvToHex;
	exports.hsvToRgb = hsvToRgb;
	exports.positionToBrightness = positionToBrightness;
	exports.positionToHueSaturation = positionToHueSaturation;
	exports.rgbToHex = rgbToHex;
	exports.rgbToHsv = rgbToHsv;
	return exports;
})({});
