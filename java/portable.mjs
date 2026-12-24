// Вариант плаката для быстрого просмотра из одного локального файла.
// Исходники остаются раздельными. Сценарий запускается из корня PENA.
import { readFile, writeFile } from 'node:fs/promises';
import './build.mjs';

const read = (file) => readFile(file, 'utf8');
const css = (await read('css/style.css')) + '\n' + (await read('css/listening.css'));
const js = (await read('java/build/pena.js')).replace(/<\/script/gi, '<\\/script');

let page = (await read('html/index.html'))
  .replace(/^\s*<link rel="(?:preload|stylesheet)"[^>]+>\s*$/gm, '')
  .replace(/<script defer.*?<\/script>/, () => '<style>' + css + '</style>')
  .replace('</body>', () => '<script>' + js + '</script>\n</body>');

for (const file of ['wet-tiles.webp', 'bath.png', 'glass.png']) {
  const data = await readFile('assets/' + file);
  const type = file.endsWith('.png') ? 'image/png' : 'image/webp';
  page = page.split('../assets/' + file).join('data:' + type + ';base64,' + data.toString('base64'));
}
if (page.includes('../assets/') || /<script[^>]+\bsrc=/.test(page))
  throw Error('Не встроены все ресурсы');
await writeFile('PENA_listen_v7.0.1.html', page);
