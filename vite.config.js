import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [
    {
      name: 'public-distribution',
      apply: 'build',
      generateBundle(_, bundle) {
        for (const file of Object.keys(bundle)) {
          if (/\.(smc|sfc)$/i.test(file)) this.error('ROM in public build: ' + file)
        }

        const licenses = [
          'LICENSE',
          'src/vendor/LICENSE.txt',
          'node_modules/lucide/LICENSE',
          'node_modules/@fontsource-variable/inter/LICENSE',
          'node_modules/@fontsource-variable/space-grotesk/LICENSE',
          'node_modules/@fontsource/ibm-plex-mono/LICENSE',
        ]
        this.emitFile({
          type: 'asset',
          fileName: 'licenses.txt',
          source: licenses.map((path) => path + '\n\n' + readFileSync(path, 'utf8')).join('\n\n'),
        })
      },
    },
  ],
})
