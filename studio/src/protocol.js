// Hi75C Pro wired protocol. HID feature report 6, 519 payload bytes.
// Offsets below are payload offsets (the report ID is not counted).
export const REPORT = 6, SIZE = 519, KEYS = 126, LEDS = 122, MODEL = 0xa3;

// Knob patch: four levels ride in LED slots with no key behind them.
export const KNOB = { purple: 94, blue: 130, green: 131, red: 132, tag: 148 };

function head(cmd, count, index, lo, hi) {
  const p = new Uint8Array(SIZE);
  p[0] = cmd; p[3] = count; p[4] = index; p[5] = lo; p[6] = hi;
  return p;
}
export function modelQuery() { const p = head(0x82, 1, 0, 6, 0); p[1] = 1; return p; }
export function keymapQuery(layer) { return head(0x83, 1, layer, 0, 2); }
export function configQuery() { return head(0x84, 1, 0, 0x80, 0); }
export function keymapWrite(layer, table) {
  if (layer !== 0 && layer !== 1) throw new Error('Unknown layer');
  if (table.length !== 512) throw new Error('Key table must be 512 bytes');
  const p = head(0x03, 1, layer, 0, 2); p.set(table, 7); return p;
}
export function configValid(cfg) { return cfg.length === 128 && cfg[126] === 0x5a && cfg[127] === 0xa5; }
export function configWrite(cfg) {
  if (!configValid(cfg)) throw new Error('Lighting settings failed their signature check');
  const p = head(0x04, 1, 0, 0x80, 0); p.set(cfg, 7); return p;
}
// Colors stored on the board: three planes of 126.
export function paintWrite(colors) {
  const p = head(0x06, 1, 0, 0x7e, 1);
  for (let i = 0; i < KEYS; i++) {
    const c = colors[i]; if (!c) continue;
    p[7 + i] = c[0]; p[133 + i] = c[1]; p[259 + i] = c[2];
  }
  return p;
}
// Live frame, not stored. knob: {levels:[blue,purple,green,red]} | {release:true} | null
export function liveFrame(colors, knob) {
  const p = head(0x08, 1, 0, LEDS, 1);
  if (colors) for (let i = 0; i < LEDS; i++) { const c = colors[i]; if (c) p.set(c, 7 + i * 3); }
  // Unused slots stay clear so ordinary colors can never look like a knob command.
  for (const s of [29, 41, 47]) p.fill(0, 7 + s * 3, 10 + s * 3);
  if (knob) {
    const [b, u, g, r] = knob.levels || [0, 0, 0, 0];
    p[KNOB.blue] = b; p[KNOB.purple] = u; p[KNOB.green] = g; p[KNOB.red] = r;
    p.set([75, 78, knob.release ? 82 : 66], KNOB.tag);
  }
  return p;
}
export function parseReply(bytes, cmd, length) {
  const base = bytes[0] === REPORT && bytes[1] === cmd ? 1 : 0;
  if (bytes[base] !== cmd) throw new Error('Unexpected reply from the keyboard');
  const out = bytes.slice(base + 7, base + 7 + length);
  if (out.length !== length) throw new Error('Short reply from the keyboard');
  return out;
}
// Where the code sits in this reply varies, so accept it anywhere in the opening bytes.
export function parseModel(bytes) { const b = bytes.slice(bytes[0] === REPORT ? 1 : 0); return b.slice(7, 24).includes(MODEL) ? MODEL : b[12]; }

const BRIGHT = [0, 2, 5, 7, 9];
const slot = effect => 58 + (effect - 1) * 2;
export function readLight(cfg) {
  const effect = cfg[9] === 1 || cfg[10] === 32 ? 18 : cfg[10];
  const s = effect ? slot(effect) : slot(1), raw = cfg[s];
  let bright = 0; BRIGHT.forEach((v, i) => { if (Math.abs(v - raw) < Math.abs(BRIGHT[bright] - raw)) bright = i; });
  return { effect, bright, speed: Math.min(4, cfg[s + 1] >> 4), color: Math.min(7, cfg[s + 1] & 15) };
}
// Touches only the mode flag, effect ID and that effect's own two bytes.
export function patchLight(cfg, l) {
  const c = cfg.slice();
  c[9] = l.effect === 18 ? 1 : 0; c[10] = l.effect;
  if (l.effect) { c[slot(l.effect)] = BRIGHT[l.bright]; c[slot(l.effect) + 1] = (l.speed << 4) | (l.effect === 18 ? 7 : l.color); }
  return c;
}
export const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
export function looksLikeKeymap(t) {
  let used = 0; for (let i = 0; i < 90; i++) if (t[i * 4] || t[i * 4 + 1] || t[i * 4 + 3]) used++;
  return t.length === 512 && used >= 60;
}
const wait = ms => new Promise(r => setTimeout(r, ms));

export class Board {
  constructor(device) { this.device = device; this.tail = Promise.resolve(); this.knob = null; this.colors = null; }
  run(fn) { const p = this.tail.then(fn); this.tail = p.catch(() => {}); return p; }
  send(p) { return this.device.sendFeatureReport(REPORT, p); }
  async ask(q, ms = 25) {
    await this.send(q); await wait(ms);
    const v = await this.device.receiveFeatureReport(REPORT);
    return new Uint8Array(v.buffer, v.byteOffset, v.byteLength).slice();
  }
  // Every report lands in the memory the knob patch reads, so restate the knob after other traffic.
  async restateKnob() { if (this.knob) await this.send(liveFrame(this.colors, this.knob)); }
  job(fn) { return this.run(async () => { try { return await fn(); } finally { await this.restateKnob().catch(() => {}); } }); }

  async table(layer) { return parseReply(await this.ask(keymapQuery(layer)), 0x83, 512); }
  async config() { return parseReply(await this.ask(configQuery(), 35), 0x84, 128); }
  load() {
    return this.job(async () => {
      await this.ask(modelQuery());
      const reply = await this.ask(modelQuery()), model = parseModel(reply);
      const layers = [await this.table(0), await this.table(1)], config = await this.config();
      if (!looksLikeKeymap(layers[0])) throw new Error('The key table came back unreadable');
      return { model, reply: reply.slice(0, 32), layers, config, fnReadable: looksLikeKeymap(layers[1]) && !same(layers[0], layers[1]) };
    });
  }
  // before = what the app last read. next = what it wants. Reads both layers back and undoes on any surprise.
  saveKeys(before, next) {
    return this.job(async () => {
      const now = [await this.table(0), await this.table(1)];
      if (!same(now[0], before[0]) || !same(now[1], before[1])) throw new Error('Keys changed outside this app. Reconnect to load the current ones');
      let touched = false;
      try {
        for (const layer of [1, 0]) {
          if (same(now[layer], next[layer])) continue;
          touched = true;
          await this.send(keymapWrite(layer, next[layer])); await wait(120);
        }
        for (const layer of [0, 1]) if (!same(await this.table(layer), next[layer])) throw new Error('The keyboard did not keep the new keys');
      } catch (e) {
        if (!touched) throw e;
        try {
          for (const layer of [1, 0]) { await this.send(keymapWrite(layer, now[layer])); await wait(120); }
          for (const layer of [0, 1]) if (!same(await this.table(layer), now[layer])) throw 0;
        } catch { throw new Error(e.message + '. Undoing it failed too. Hold Fn + Esc for 3 seconds to factory reset'); }
        throw new Error(e.message + '. Your previous keys were put back');
      }
    });
  }
  saveLight(light, colors) {
    return this.job(async () => {
      const cfg = await this.config(), next = patchLight(cfg, light);
      if (!configValid(cfg)) throw new Error('Lighting settings failed their signature check');
      if (light.effect === 18) { await this.send(paintWrite(colors)); await wait(45); }
      await this.send(configWrite(next)); await wait(60);
      const got = await this.config();
      if (!same(got, next)) {
        await this.send(configWrite(cfg));
        throw new Error('The keyboard did not keep the lighting. Previous settings were put back');
      }
      return { before: cfg, after: got };
    });
  }
  // Puts back settings exactly as they were read earlier.
  restoreLight(cfg, colors) {
    return this.job(async () => {
      if (!configValid(cfg)) throw new Error('Lighting settings failed their signature check');
      if (colors) { await this.send(paintWrite(colors)); await wait(45); }
      await this.send(configWrite(cfg)); await wait(60);
      if (!same(await this.config(), cfg)) throw new Error('The keyboard did not keep the lighting');
    });
  }
  live(colors) { this.colors = colors; return this.job(() => this.send(liveFrame(colors, null))); }
  setKnob(levels) { this.knob = { levels }; return this.run(() => this.restateKnob()); }
  releaseKnob() { this.knob = null; return this.run(() => this.send(liveFrame(this.colors, { release: true }))); }
}
