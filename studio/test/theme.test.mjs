import test from 'node:test'; import assert from 'node:assert/strict'; import { tokens, LOOKS } from '../src/theme.js';
const lum = s => { const [r, g, b] = s.match(/\d+/g).map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126*r + .7152*g + .0722*b; };
const cr = (a, b) => { a = lum(a); b = lum(b); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); };
test('text stays readable at every slider position', () => {
  let low = [99]; for (const light of [false, true]) for (const hue of [0, 60, 120, 180, 240, 300]) for (const color of [0, 50, 100]) for (const dark of [0, 50, 100]) for (const contrast of [0, 50, 100]) {
    const t = tokens({ light, hue, color, dark, contrast, glow: 50 });
    for (const [a, b] of [['text','bg'],['text','raised'],['muted','bg'],['muted','surface'],['text','hover'],['muted','sunk'],['muted','pop'],['on','accent'],['legend','cap']]) { const r = cr(t[a], t[b]); if (r < low[0]) low = [r, a, b, light, hue, color, dark, contrast]; }
  }
  assert.ok(low[0] >= 4.5, low.join(' '));
});
