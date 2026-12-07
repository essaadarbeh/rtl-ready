import { defineConfig } from 'tsup'

export default defineConfig([
  {
    // The CLI and the Node API.
    entry: { cli: 'src/cli.ts', index: 'src/index.ts' },
    format: ['esm'],
    target: 'node20',
    platform: 'node',
    // tsup's declaration step still passes baseUrl, which TypeScript 6 deprecates.
    dts: { entry: { index: 'src/index.ts' }, compilerOptions: { ignoreDeprecations: '6.0' } },
    clean: true,
  },
  {
    // The script injected into audited pages.
    entry: { page: 'src/page/entry.ts' },
    format: ['iife'],
    target: 'es2020',
    platform: 'browser',
    minify: true,
  },
])
