// Joins src/ into one file that opens by double-click, plus a ZIP for the README download link.
// --check fails if the committed files are out of date.
import fs from 'node:fs'; import zlib from 'node:zlib';
const r = f => fs.readFileSync(new URL('src/' + f, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const js = ['protocol.js', 'data.js', 'theme.js', 'native.js', 'app.js'].map(f => r(f).replace(/^export /gm, '')).join('\n');
const license = fs.readFileSync(new URL('../LICENSE', import.meta.url), 'utf8').replace(/\r\n/g, '\n').trim();
const html = r('index.html').replace('<html', () => `<!--\nHi75C Studio\n\n${license}\n-->\n<html`).replace('/*STYLE*/', () => r('style.css')).replace('/*SCRIPT*/', () => `(()=>{'use strict';\n${js}\n})();`);
function zip(name, data) {
  const n = Buffer.from(name), z = zlib.deflateRawSync(data, { level: 9 }), h = Buffer.alloc(26);
  h.writeUInt16LE(20, 0); h.writeUInt16LE(8, 4); h.writeUInt16LE(0x5b96, 8); // fixed date keeps builds repeatable
  h.writeUInt32LE(zlib.crc32(data), 10); h.writeUInt32LE(z.length, 14); h.writeUInt32LE(data.length, 18); h.writeUInt16LE(n.length, 22);
  const local = Buffer.concat([Buffer.from('PK\x03\x04'), h, n, z]);
  const central = Buffer.concat([Buffer.from('PK\x01\x02'), Buffer.from([20, 0]), h, Buffer.alloc(14), n]);
  const end = Buffer.alloc(22); end.write('PK\x05\x06', 'latin1'); end.writeUInt16LE(1, 8); end.writeUInt16LE(1, 10); end.writeUInt32LE(central.length, 12); end.writeUInt32LE(local.length, 16);
  return Buffer.concat([local, central, end]);
}
const page = new URL('../Hi75C-Studio.html', import.meta.url), pack = new URL('../Hi75C-Studio.zip', import.meta.url), data = Buffer.from(html);
if (process.argv.includes('--check')) {
  if (fs.readFileSync(page, 'utf8').replace(/\r\n/g, '\n') !== html) throw new Error('Hi75C-Studio.html is out of date. Run node build.mjs');
  const z = fs.readFileSync(pack), at = 30 + z.readUInt16LE(26);
  if (!zlib.inflateRawSync(z.subarray(at, at + z.readUInt32LE(18))).equals(data)) throw new Error('Hi75C-Studio.zip is out of date. Run node build.mjs');
  console.log('Built files match the source');
} else { fs.writeFileSync(page, data); fs.writeFileSync(pack, zip('Hi75C-Studio.html', data)); }
