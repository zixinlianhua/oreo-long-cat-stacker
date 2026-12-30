import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';

const read = path => readFileSync(path, 'utf8');
const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
let html = read('dist/index.html');
const script = html.match(/<script [^>]*src="([^"]+)"[^>]*><\/script>/);
const style = html.match(/<link [^>]*href="([^"]+\.css)"[^>]*>/);
assert(script && style, 'Vite entry tags missing');
const images = new Set();
const js = read('dist/' + script[1]).replace(/\.\/assets\/[\w./-]+\.(png|jpg)/g, (path, ext) => {
  images.add(path);
  const base64 = readFileSync('dist/' + path).toString('base64');
  return 'data:image/' + (ext === 'jpg' ? 'jpeg' : ext) + ';base64,' + base64;
});
assert.equal(images.size, 4, 'Check the game image list');
const notices = [
  'CREDITS.md', 'notices/HachiPet/ARTWORK_LICENSE.md', 'notices/HachiPet/LICENSES/CC-BY-NC-SA-4.0.txt',
  'notices/HachiPet/LICENSE', 'notices/HachiPet/VOICE_LICENSE.md',
].map(path => escape(read(path))).join('\n\n');
assert(html.includes('<!-- embedded-notices -->'));
html = html.replace(script[0], '')
  .replace(style[0], () => '<style>' + read('dist/' + style[1]) + '</style>')
  .replace('<!-- embedded-notices -->', () => '<details><summary>完整署名和上游许可原文</summary><pre>' + notices + '</pre></details>')
  .replace('</body>', () => '<script>' + js.replace(/<\/script/gi, '<\\/script') + '</script></body>');
assert(!/<script[^>]+src=|<link[^>]+stylesheet|\.\/assets\//i.test(html));
mkdirSync('docs', { recursive: true });
writeFileSync('docs/index.html', html);
console.log('Offline HTML ready, ' + Buffer.byteLength(html) + ' bytes');
