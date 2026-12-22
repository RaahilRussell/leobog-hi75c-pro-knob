import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as P from '../src/protocol.js'; import { defaultLayers } from '../src/data.js'; import { FakeBoard } from './fake.mjs';
const stock = defaultLayers();

test('knob frame is byte-identical to leobog-hi75c-pro-knob', () => {
  const html = fs.readFileSync(new URL('../../Knob.html', import.meta.url), 'utf8');
  const orig = new Function('return (' + html.slice(html.indexOf('function payload('), html.indexOf('function update(')).trim() + ')')();
  for (let i = 0; i <= 100; i++) for (const rel of [false, true]) {
    const v = [i, 100 - i, 23, 87, 100], lv = v.slice(0, 4).map(x => Math.round(255 * x / 100));
    assert.deepEqual(P.liveFrame(null, { levels: lv, release: rel }), orig(v, rel));
  }
});
test('key colors can never forge a knob tag', () => {
  const p = P.liveFrame(Array(126).fill([75, 78, 66]), null);
  assert.deepEqual([...p.slice(148, 151)], [0, 0, 0]);
});
test('light patch touches only its own bytes', () => {
  const c = Uint8Array.from({ length: 128 }, (_, i) => i); c[126] = 0x5a; c[127] = 0xa5;
  const n = P.patchLight(c, { effect: 2, bright: 4, speed: 3, color: 5 });
  assert.deepEqual([...n].flatMap((v, i) => v !== c[i] ? [i] : []), [9, 10, 60, 61]);
  assert.deepEqual(P.readLight(n), { effect: 2, bright: 4, speed: 3, color: 5 });
});
const setup = async o => { const f = new FakeBoard(stock, o), b = new P.Board(f); return { f, b, s: await b.load() }; };
test('load and model', async () => { const { s } = await setup(); assert.equal(s.model, 0xa3); assert.deepEqual(s.layers[0], stock[0]); assert.ok(s.fnReadable); });
test('remap one key on each layer, nothing else moves', async () => {
  const { f, b, s } = await setup(); const n = s.layers.map(x => x.slice()); n[0][3 * 4 + 3] = 0x29; n[1][9 * 4 + 3] = 5;
  await b.saveKeys(s.layers, n); assert.deepEqual(f.tables, n);
});
test('a board that ignores the layer byte is rolled back', async () => {
  const { f, b, s } = await setup(); f.oneTable = true; const n = s.layers.map(x => x.slice()); n[1][39] = 5;
  await assert.rejects(b.saveKeys(s.layers, n)); assert.deepEqual(f.tables[0], stock[0]);
});
test('a dropped write is reported and rolled back', async () => {
  const { f, b, s } = await setup(); f.dropWrites = 1; const n = s.layers.map(x => x.slice()); n[0][39] = 5;
  await assert.rejects(b.saveKeys(s.layers, n), /previous keys were put back/); assert.deepEqual(f.tables[0], stock[0]);
});
test('bad config signature is never written', async () => {
  const { f, b } = await setup(); f.config[126] = 0; f.log.length = 0;
  await assert.rejects(b.saveLight({ effect: 1, bright: 2, speed: 1, color: 2 }, [])); assert.ok(!f.log.includes(4) && !f.log.includes(6));
});
test('knob override survives reads, saves and live key color', async () => {
  const { f, b, s } = await setup(); await b.setKnob([10, 20, 30, 40]);
  assert.deepEqual(f.knob(), [10, 20, 30, 40]);
  const n = s.layers.map(x => x.slice()); n[0][39] = 5; await b.saveKeys(s.layers, n); assert.deepEqual(f.knob(), [10, 20, 30, 40]);
  const col = Array(126).fill([1, 2, 3]); await b.live(col); assert.deepEqual(f.knob(), [10, 20, 30, 40]); assert.deepEqual(f.shown.slice(0, 3), [1, 2, 3]);
  await b.releaseKnob(); assert.equal(f.knob(), null);
});
