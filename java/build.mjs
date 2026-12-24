// Локальный файл без внешних запросов. Открывается двойным щелчком по HTML.
import { build } from 'esbuild';
await build({
  entryPoints: ['java/main.jsx'],
  outfile: 'java/build/pena.js',
  bundle: true,
  platform: 'browser',
  target: ['chrome80', 'firefox79', 'safari14'],
  minify: true,
  legalComments: 'eof',
  define: { 'process.env.NODE_ENV': '"production"' },
});
