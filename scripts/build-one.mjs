import { build } from 'vite'

const minify = process.env.MIN === '1'

await build({
  configFile: false,
  logLevel: 'warn',
  build: {
    target: 'es2022',
    outDir: minify ? 'dist/min' : 'dist',
    emptyOutDir: true,
    minify,
    lib: {
      entry: 'index.js',
      formats: ['iife'],
      name: 'AFrameColorwheel',
      fileName: () => (minify ? 'aframe-colorwheel-component.min.js' : 'aframe-colorwheel-component.js')
    }
  }
})

