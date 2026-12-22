const hidApi = host ? nativeHid(host) : navigator.hid;
const $ = id => document.getElementById(id);
const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('hi75c.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('hi75c.' + k, JSON.stringify(v)); } catch {} } };
const bytes = h => Uint8Array.from(h.match(/../g), x => parseInt(x, 16));
const hex = a => [...a].map(v => v.toString(16).padStart(2, '0')).join('');
const toHex = c => '#' + hex(c), fromHex = h => [...bytes(h.slice(1))];

const stock = defaultLayers();
let look = { ...LOOKS.Midnight, name: 'Midnight', ...store.get('look', {}) };
let view = 'Keys', layer = 0, sel = null, capture = false, query = '', chord = 0;
let board = null, hid = null, busy = false, allowed = false, model = null, known = false, fnOK = true;
let saved = stock.map(t => t.slice()), work = stock.map(t => t.slice()), config = null;
let lightSaved = { effect: 11, bright: 3, speed: 1, color: 2 }, light = { ...lightSaved };
let paintSaved = store.get('paint', null) || Array(126).fill(null), paint = paintSaved.slice();
let brush = [70, 120, 255], live = false;
let knob = { levels: [90, 60, 0, 0], master: 100, on: false, patched: false, ...store.get('knob', {}), on: false };
let first = store.get('first', null), undo = null, checking = false;
let trusted = store.get('trusted', []); if (!Array.isArray(trusted)) trusted = [];
const code = () => '0x' + (model ?? 0).toString(16);
let setups = store.get('setups', []); if (!Array.isArray(setups)) setups = [];

const rec = (t, i) => [...t.slice(i * 4, i * 4 + 4)];
const keyDiff = () => LAYOUT.reduce((n, [i]) => n + [0, 1].filter(l => rec(work[l], i).join() !== rec(saved[l], i).join()).length, 0);
const lightDirty = () => JSON.stringify(light) !== JSON.stringify(lightSaved) || light.effect === 18 && JSON.stringify(paint) !== JSON.stringify(paintSaved);

/* ---------- look ---------- */
function applyLook() {
  for (const [k, v] of Object.entries(tokens(look))) document.documentElement.style.setProperty('--' + k, v);
  document.documentElement.style.setProperty('--huebar', `linear-gradient(90deg,${Array.from({ length: 13 }, (_, i) => `rgb(${oklch(.72, .12, i * 30).join(' ')})`).join()})`);
  store.set('look', look); if (host) hidApi.call('look', '', hex(tokens(look).sunk.match(/\d+/g).map(Number)) + (look.light ? '1' : '0'));
}

/* ---------- board ---------- */
const keyEls = new Map(), byCode = new Map(), pressed = new Map();
function buildBoard() {
  for (const [i, x, y, w, label, code] of LAYOUT) {
    const b = el(`<button class="key${i === 84 ? ' knobkey' : ''}"><b></b></button>`);
    b.style.cssText = `left:${x / 16.25 * 100}%;top:${y / 6.5 * 100}%;width:${w / 16.25 * 100}%;height:${100 / 6.5}%`;
    b.dataset.i = i; $('keys').append(b); keyEls.set(i, b); if (code) byCode.set(code, i);
  }
  let dragging = false;
  const hit = e => document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.key');
  $('keys').addEventListener('pointerdown', e => { if (painting()) { dragging = true; stroke(hit(e)); } });
  addEventListener('pointermove', e => { if (dragging) stroke(hit(e)); });
  addEventListener('pointerup', () => dragging = false); addEventListener('pointercancel', () => dragging = false);
  $('keys').addEventListener('click', e => {
    const k = e.target.closest('.key'); if (!k) return; const i = +k.dataset.i;
    if (view === 'Keys') { sel = sel === i ? null : i; chord = sel === null ? 0 : startChord(); capture = false; render(); }
    else if (i === 84) go('Knob'); else if (painting() && e.detail === 0) stroke(k);
  });
}
const startChord = () => { const r = rec(work[layer], sel); return r[0] === 0 && r[3] ? r[1] : 0; };
const painting = () => view === 'Lights' && light.effect === 18;
function stroke(k) {
  if (!k || k.dataset.i === '84') return; const i = +k.dataset.i, c = brush && brush.join();
  if ((paint[i] && paint[i].join()) === c) return;
  paint[i] = brush && [...brush]; pushLive(); renderSave();
}
function renderKeys() {
  $('keys').classList.toggle('painting', painting());
  for (const [i, , , , label] of LAYOUT) {
    const e = keyEls.get(i), r = rec(work[layer], i), base = rec(stock[layer], i).join() === r.join(), t = i === 84 ? '' : base && (layer === 0 || r[0] !== 2 && r[0] !== 8) ? label : describe(r);
    const short = { 'Backspace': '⌫', 'Volume down': 'Vol −', 'Volume up': 'Vol +', 'Play or pause': 'Play', 'Previous track': 'Prev', 'Next track': 'Next', 'Print Screen': 'PrtSc', 'Caps Lock': 'Caps', 'Page Up': 'PgUp', 'Page Down': 'PgDn', 'Delete': 'Del', 'Nothing': '', 'Built-in': layer ? 'Fn+' + label : label, 'Calculator': 'Calc', 'Screen dimmer': 'Dim', 'Screen brighter': 'Bright' }[t] ?? t;
    e.firstChild.textContent = view === 'Keys' ? short : i === 84 ? '' : label === 'Backspace' ? '⌫' : label;
    e.classList.toggle('long', e.firstChild.textContent.length > 2);
    e.classList.toggle('sel', view === 'Keys' && sel === i);
    e.classList.toggle('changed', view === 'Keys' && r.join() !== rec(saved[layer], i).join());
    e.setAttribute('aria-label', view === 'Keys' ? `${label} key, does ${describe(r)}` : label);
    if (view === 'Keys') e.setAttribute('aria-pressed', sel === i); else e.removeAttribute('aria-pressed');
  }
}

/* ---------- on-screen light preview ---------- */
const hsv = (h, v = 1) => { const f = n => { const k = (n + h * 6) % 6; return 255 * v * (1 - Math.max(0, Math.min(k, 4 - k, 1))); }; return [f(5), f(3), f(1)]; };
const rnd = n => { const x = Math.sin(n * 127.1) * 43758.5; return x - Math.floor(x); };
const ctx = $('glow').getContext('2d'); let autoAt = 0, last = 0;
function effectColor(i, x, y, t) {
  const e = light.effect; if (e === 18) return paint[i] || [0, 0, 0]; if (!e) return [0, 0, 0];
  const rainbow = light.color === 7 || NOCOLOR.has(e), base = h => rainbow ? hsv(((h % 1) + 1) % 1) : SLOTS[light.color][1];
  const mul = (c, v) => c.map(a => a * Math.max(0, Math.min(1, v)));
  const near = f => { let v = 0; for (const [k, at] of pressed) { const p = pos.get(k); if (p) v = Math.max(v, f(Math.hypot(x - p[0], y - p[1]), t - at / 1000 * sp())); } return v; };
  switch (e) {
    case 1: return base(x / 16);
    case 2: return mul(base(t * .1), .5 + .5 * Math.sin(t * 1.4));
    case 3: return base(x / 16 - t * .15);
    case 4: return base(t * .08);
    case 5: case 16: return mul(base(x / 16), 1 - ((t * .7 + rnd(Math.round(x)) * 3 - y / 6 + 9) % 1.5));
    case 7: return mul(base(x / 16), near((d, a) => a < 2.4 ? 1 - Math.abs(d - a * 6) / 1.6 : 0));
    case 8: return mul(base(rnd(i)), Math.sin(t * (.6 + rnd(i)) + rnd(i + 9) * 6) ** 3);
    case 10: { const n = Math.floor(y) * 16 + (Math.floor(y) % 2 ? 15 - x : x); return mul(base(n / 96), 1 - ((t * 14 - n) % 96 + 96) % 96 / 14); }
    case 11: return mul(base(.55 + .15 * Math.sin(x * .3 + t * .5)), .55 + .45 * Math.sin(x * .55 + y * .5 - t * .9) * Math.cos(x * .2 + t * .4));
    case 12: return mul(base(x / 16), near((d, a) => d < .1 ? 1 - a / 1.6 : 0));
    case 13: return mul(base(x / 16), .5 + .5 * Math.sin(x * .8 - t * 2.4));
    case 15: return base(Math.atan2(y - 2.8, x - 8) / 6.283 + t * .15);
    case 17: return mul(base(x / 16 + t * .1), near((d, a) => (1 - a / 2) * (1 - d / (1 + a * 3))));
  }
  return [0, 0, 0];
}
const pos = new Map(LAYOUT.map(([i, x, y, w]) => [i, [x + w / 2, y + .5, w]])), sp = () => .35 + light.speed * .35;
const calm = matchMedia('(prefers-reduced-motion:reduce)');
function knobRGB() { const m = knob.master / 100, L = knob.levels.map(v => v * m / 255); return [[[66, 130, 255], L[0]], [[180, 90, 255], L[1]], [[50, 225, 150], L[2]], [[255, 85, 95], L[3]]]; }
function frame(now) {
  requestAnimationFrame(frame); if (now - last < 33 || document.hidden) return; last = now;
  const t = calm.matches ? 3 : now / 1000 * sp();
  if (!calm.matches && [7, 12, 17].includes(light.effect) && now - autoAt > 900) { autoAt = now; pressed.set(LAYOUT[Math.floor(rnd(now) * LAYOUT.length)][0], now); }
  for (const [k, at] of pressed) if (now - at > 7000) pressed.delete(k);
  ctx.clearRect(0, 0, 260, 104);
  const lv = light.effect === 18 ? 1 : [.12, .35, .6, .82, 1][light.bright], quiet = view === 'Keys' ? .55 : 1, s = 260 / 16.75, paper = look.light;
  for (const [i, x, y, w] of LAYOUT) {
    if (i === 84) continue; const c = effectColor(i, x + w / 2, y, t), e = Math.max(...c) / 255 * lv;
    if (e > .02) { const n = c.map(v => v / Math.max(...c) * 255); ctx.fillStyle = `rgb(${n.map(v => paper ? v * .75 + 60 : v * .74 + 52).join()},${(e * quiet).toFixed(3)})`; ctx.fillRect((x + .3) * s, (y + .3) * s, (w - .1) * s, .95 * s);
      if (view !== 'Keys') { const a = Math.round(Math.sqrt(e) * 72); keyEls.get(i).style.setProperty('--led', `color-mix(in oklab,rgb(${n.map(v => paper ? v * .55 : v * .72 + 72).join()}) ${a}%,var(--legend))`); continue; } }
    keyEls.get(i).style.removeProperty('--led');
  }
  knobRGB().forEach(([c, v], n) => { if (v <= 0) return; ctx.fillStyle = `rgb(${c.join()},${Math.min(1, Math.sqrt(v) * 1.15)})`; ctx.beginPath(); ctx.arc((15.6 + (n % 2) * .8) * s, (.38 + (n > 1) * .8) * s, .48 * s, 0, 7); ctx.fill(); });
}

/* ---------- panels ---------- */
const TABS = {
  Keys: '<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6.5 10h.01M10 10h.01M14 10h.01M17.5 10h.01M8 14h8"/>',
  Lights: '<circle cx="12" cy="12" r="3.8"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
  Knob: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12"/>',
  Look: '<path d="M12 3.5s6 6.2 6 10.5a6 6 0 0 1-12 0c0-4.3 6-10.5 6-10.5Z"/><path d="M12 17a3 3 0 0 0 3-3"/>',
  Backup: '<path d="M12 4v10M8 10.5l4 4 4-4M4.5 18.5h15"/>',
};
function go(v) { view = v; capture = false; render(); }
function slider(label, min, max, value, fmt, on, extra = '') {
  const f = el(`<label class="field"><span>${label}</span><input type="range" min="${min}" max="${max}" value="${value}" ${extra}><output></output></label>`), i = f.children[1];
  const show = () => { i.style.setProperty('--p', (i.value - min) / (max - min) * 100 + '%'); f.lastChild.textContent = fmt(+i.value); };
  i.oninput = () => { show(); on(+i.value); }; show(); return f;
}
function seg(items, cur, on, name) {
  const s = el(`<div class="seg" role="radiogroup" aria-label="${name}"></div>`);
  items.forEach(([v, l]) => { const b = el(`<button role="radio" aria-checked="${v === cur}">${l}</button>`); b.onclick = () => on(v); s.append(b); }); return s;
}
function btn(text, on, cls = '') { const b = el(`<button class="btn ${cls}">${esc(text)}</button>`); b.onclick = on; return b; }
function toggle(text, on, change) { const t = el(`<label class="toggle"><input type="checkbox" role="switch" ${on ? 'checked' : ''}><span>${text}</span></label>`); t.firstChild.onchange = e => change(e.target.checked, e.target); return t; }
const group = (...k) => { const d = el('<div class="stack"></div>'); d.append(...k.filter(Boolean)); return d; };
const row = (...k) => { const d = el('<div class="row"></div>'); d.append(...k.filter(Boolean)); return d; };

function render() {
  const f = document.activeElement, keep = f?.closest?.('#panel') && (f.getAttribute('aria-label') || f.textContent);
  $('title').textContent = view;
  $('tabs').replaceChildren(...Object.entries(TABS).map(([t, icon]) => { const b = el(`<button role="tab" aria-selected="${t === view}"><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>${t}</button>`); b.onclick = () => go(t); return b; }));
  const scroll = document.querySelector('.picks')?.scrollTop;
  $('panel').setAttribute('aria-label', view); $('panel').replaceChildren(PANELS[view]());
  if (scroll) { const p = document.querySelector('.picks'); if (p) p.scrollTop = scroll; }
  if (keep) [...$('panel').querySelectorAll('button,input')].find(b => (b.getAttribute('aria-label') || b.textContent) === keep)?.focus({ preventScroll: true });
  renderKeys(); renderSave(); renderConn();
}
function assign(usage, mods = chord) {
  if (sel === null) return; work[layer].set(encode(usage, usage < 224 ? mods : 0), sel * 4); capture = false; render();
}
const PANELS = {
  Keys() {
    const wrap = el('<div class="cols narrow"></div>');
    const pick = seg([[0, 'Normal'], [1, 'With Fn']], layer, v => { layer = v; if (sel !== null) chord = startChord(); render(); }, 'Layer');
    if (sel === null) {
      wrap.className = 'stack'; wrap.append(pick, group(el('<h2>Pick a key to change it</h2>'), el('<p class="note">Changes stay here until you save them to the keyboard. If saved changes do nothing, the keyboard is probably in Mac mode, which ignores custom keys. Press Fn + W for Windows mode.</p>'))); wrap.lastChild.classList.add('intro');
      return wrap;
    }
    const [, , , , label] = LAYOUT.find(k => k[0] === sel), r = rec(work[layer], sel), locked = r[0] === 13;
    const undo = r.join() !== rec(saved[layer], sel).join();
    const left = group(pick, group(el(`<p class="note">${layer ? 'Fn + ' : ''}${esc(sel === 84 ? 'Knob press' : label)} does</p>`), el(`<p class="big">${esc(describe(r) === 'Built-in' ? 'Built-in function' : describe(r))}</p>`)));
    left.lastChild.style.gap = '2px';
    if (locked) { left.append(el('<p class="note">Fn stays where it is, because it is also how you reset the keyboard.</p>')); wrap.append(left); return wrap; }
    const cap = btn(capture ? 'Press any key now' : 'Press a key to use it', () => { capture = !capture; render(); }, capture ? 'primary' : '');
    left.append(row(cap, undo && btn('Undo', () => { work[layer].set(rec(saved[layer], sel), sel * 4); chord = startChord(); render(); }, 'quiet')));
    if (layer && !fnOK) left.append(el('<p class="note">This keyboard did not report a separate Fn layer, so these changes can’t be saved.</p>'));
    const mods = el('<div class="chips" role="group" aria-label="Hold with it"></div>');
    ['Ctrl', 'Shift', 'Alt', 'Win'].forEach((m, n) => { const c = el(`<button class="chip" aria-pressed="${!!(chord & 1 << n)}">${m}</button>`); c.onclick = () => { chord ^= 1 << n; const q = rec(work[layer], sel); if (q[0] === 0 && q[3]) work[layer].set([0, chord, 0, q[3]], sel * 4); render(); }; mods.append(c); });
    const list = el('<div class="picks"></div>'), search = el('<input type="search" aria-label="Search keys" placeholder="Search keys, like volume or home">'); search.value = query;
    const fill = () => {
      const q = query.trim().toLowerCase(); list.replaceChildren();
      for (const [name, keys] of GROUPS) {
        const m = keys.filter(k => !q || k[1].toLowerCase().includes(q) || q.length > 2 && name.toLowerCase().includes(q)); if (!m.length) continue;
        const g = group(el(`<h3>${name}</h3>`), el('<div class="chips"></div>')); g.style.gap = '8px';
        m.forEach(([u, l]) => { const on = encode(u, u < 224 ? chord : 0).join() === r.join(), c = el(`<button class="chip" aria-pressed="${on}">${esc(l)}</button>`); c.onclick = () => assign(u); g.lastChild.append(c); }); list.append(g);
      }
      if (!list.children.length) list.append(el('<p class="note">No key matches that. Try a shorter word.</p>'));
    };
    search.oninput = () => { query = search.value; fill(); }; fill();
    wrap.append(left, group(row(el('<h3>Hold with it</h3>'), mods, btn('Make it do nothing', () => { chord = 0; assign(0, 0); }, 'quiet')), search, list)); return wrap;
  },
  Lights() {
    const custom = light.effect === 18, out = el('<div class="stack"></div>');
    out.append(seg([[false, 'Effects'], [true, 'Paint keys']], custom, v => { if (v === custom) return; if (v) { store.lastFx = light.effect; if (!paint.some(Boolean)) paintLook(); light = { ...light, effect: 18 }; } else light = { ...light, effect: store.lastFx ?? (lightSaved.effect === 18 ? 1 : lightSaved.effect) }; render(); }, 'Lighting type'));
    const bright = slider('Brightness', 0, 4, light.bright, v => v ? v * 25 + '%' : 'Off', v => { light.bright = v; renderSave(); });
    if (!custom) {
      const fx = el('<div class="effects" role="radiogroup" aria-label="Effect"></div>');
      EFFECTS.forEach(([id, n]) => { const c = el(`<button class="chip" role="radio" aria-checked="${id === light.effect}">${n}</button>`); c.onclick = () => { light = { ...light, effect: id }; render(); }; fx.append(c); });
      const cols = el('<div class="cols"></div>'), sw = el('<div class="row" role="radiogroup" aria-label="Color"></div>');
      [...SLOTS, ['Rainbow', null]].forEach(([n, c], i) => { const b = el(`<button class="sw" role="radio" title="${n}" aria-label="${n}" aria-checked="${i === light.color}"></button>`); b.style.setProperty('--c', c ? `rgb(${c.map(v => v * .86 + 18).join()})` : 'conic-gradient(from 0deg,#ff6b6b,#ffd166,#5be49b,#5bc0ff,#8f7bff,#ff6bd6,#ff6b6b)'); b.onclick = () => { light = { ...light, color: i }; render(); }; sw.append(b); });
      const speed = slider('Speed', 0, 4, light.speed, v => ['Slowest', 'Slow', 'Medium', 'Fast', 'Fastest'][v], v => { light.speed = v; renderSave(); });
      if (light.effect <= 1) speed.classList.add('off'); if (!light.effect) bright.classList.add('off');
      cols.append(fx, group(bright, speed, NOCOLOR.has(light.effect) ? light.effect ? el('<p class="note">This effect always uses its own colors.</p>') : null : sw, el('<p class="note">Effects are drawn from memory here, so the keyboard’s own version will differ a little. It has seven fixed colors for effects. For any other shade, use Paint keys.</p>'))); out.append(cols); return out;
    }
    const cols = el('<div class="cols"></div>'), sw = el('<div class="row" role="radiogroup" aria-label="Brush color"></div>');
    const tones = [ledColor(look), ledColor(look, .35), [255, 255, 255], [90, 90, 90], [40, 90, 255], [120, 60, 255], [0, 200, 190], [255, 120, 40], [255, 50, 80]];
    tones.forEach((c, i) => { const b = el(`<button class="sw" role="radio" aria-label="Brush ${['your look', 'your look, dim', 'white', 'soft white', 'blue', 'violet', 'teal', 'amber', 'rose'][i]}" aria-checked="${!!brush && brush.join() === c.join()}"></button>`); b.style.setProperty('--c', `rgb(${c.join()})`); b.onclick = () => { brush = c; render(); }; sw.append(b); });
    const any = el(`<input type="color" aria-label="Any color" value="${toHex(brush || [70, 120, 255])}">`); any.oninput = () => brush = fromHex(any.value); any.onchange = render; sw.append(any);
    cols.append(group(el('<p class="note">Drag across the keyboard to paint.</p>'), sw, row(btn('Fill all', () => { fillAll(brush); }), btn(brush ? 'Use eraser' : 'Eraser on', () => { brush = brush ? null : ledColor(look); render(); }, brush ? '' : 'primary'), btn('Clear', () => fillAll(null), 'quiet'))),
      group(bright, row(btn('Match my look', () => { paintLook(); render(); pushLive(); })), toggle('Show on the keyboard while I paint', live, v => { live = v; if (v && !board) { live = false; say('Connect the keyboard to paint live'); render(); } else pushLive(); }), el('<p class="note">Live colors are temporary. Save to keep them on the keyboard.</p>')));
    out.append(cols); return out;
  },
  Knob() {
    const wrap = el('<div class="cols"></div>'), dial = el('<div class="dial" role="img" aria-label="Knob seen from above. Blue upper left, purple upper right, green lower left, red lower right"></div>');
    const spots = knobRGB().map(([c], n) => { const i = el('<i></i>'); i.style.cssText = `left:${n % 2 ? 40 : -2}%;top:${n > 1 ? 40 : -2}%;--c:rgb(${c.join()})`; dial.append(i); return i; });
    const draw = () => knobRGB().forEach(([, v], n) => spots[n].style.setProperty('--o', Math.min(1, Math.sqrt(v) * 1.15).toFixed(2))); draw();
    const changed = () => { draw(); store.set('knob', knob); pushKnob(); };
    const C = ['#5b95ff', '#b07cf5', '#4fcf97', '#f07078'];
    const s = ['Blue', 'Purple', 'Green', 'Red'].map((n, i) => { const f = slider(n, 0, 255, knob.levels[i], v => v, v => { knob.levels[i] = v; changed(); }); f.children[1].style.setProperty('--t', C[i]); return f; });
    const set = (...v) => () => { knob.levels = v; changed(); render(); };
    const power = toggle('Control the knob lights from here', knob.on, async (v, box) => {
      if (!v) { knob.on = false; if (board) await board.releaseKnob().catch(fail); say('The keyboard is running the knob lights again'); return; }
      box.checked = false; if (!board) return say('Connect the keyboard first');
      if (!await checkModel()) return;
      if (!knob.patched && !await ask('Is your knob patch installed?', 'This needs the firmware from your leobog-hi75c-pro-knob project. On stock firmware it would blank the key lights until you reconnect.', 'Yes, it’s installed')) return;
      knob.patched = true; knob.on = true; store.set('knob', knob); pushKnob(); render();
    });
    wrap.append(group(dial), group(power, group(...s, slider('Overall', 0, 100, knob.master, v => v + '%', v => { knob.master = v; changed(); })), row(btn('Match my look', () => set(...knobLevels(look))()), btn('Blue and purple', set(90, 60, 0, 0)), btn('All four', set(64, 64, 64, 64)), btn('Off', set(0, 0, 0, 0), 'quiet')), el('<p class="note">These four lights have fixed colors, so you mix them by brightness. Levels are sent as you drag. To change what pressing the knob does, choose it under Keys.</p>')));
    return wrap;
  },
  Look() {
    const wrap = el('<div class="cols"></div>'), looks = el('<div class="looks" role="radiogroup" aria-label="Look"></div>');
    for (const [n, l] of Object.entries(LOOKS)) { const t = tokens(l), b = el(`<button class="look" role="radio" aria-checked="${look.name === n}"><span><i></i><i></i><i></i><i></i><i></i></span>${n}</button>`); b.style.cssText = `--lb:${t.bg};--lt:${t.text};--lc:${t.raised};--la:${t.accent}`; b.onclick = () => { look = { ...l, name: n }; applyLook(); render(); }; looks.append(b); }
    const s = (label, k, max, fmt, extra) => slider(label, 0, max, look[k], fmt, v => { look[k] = v; look.name = ''; applyLook(); looks.querySelectorAll('.look').forEach(b => b.setAttribute('aria-checked', false)); }, extra);
    const pc = v => v + '%';
    wrap.append(group(looks, row(btn('Use this look on the keyboard', () => { paintLook(); light = { ...light, effect: 18 }; knob.levels = knobLevels(look); store.set('knob', knob); pushKnob(); pushLive(); render(); say('Ready. Save to put the colors on your keys'); }, 'primary'))),
      group(row(seg([[false, 'Dark'], [true, 'Light']], look.light, v => { look = { ...look, light: v, name: '' }; applyLook(); render(); }, 'Dark or light')), s('Hue', 'hue', 360, v => v + '°', 'class="hue"'), s('Color', 'color', 100, v => v ? v + '%' : 'None'), s(look.light ? 'Dimness' : 'Darkness', 'dark', 100, pc), s('Contrast', 'contrast', 100, v => v < 34 ? 'Soft' : v < 67 ? 'Medium' : 'Crisp'), s('Key glow', 'glow', 100, pc), el('<p class="note">Color at zero gives plain black and white.</p>'))); return wrap;
  },
  Backup() {
    const wrap = el('<div class="cols"></div>');
    const file = el('<input type="file" accept=".json" hidden aria-label="Backup file">'); file.onchange = () => file.files[0] && file.files[0].text().then(restore).catch(e => say(e.message));
    const kb = group(el('<h2>Keep a copy</h2>'), el('<p class="note">A backup holds both key layers, lighting, painted colors, knob levels and your look. Restoring one loads it here first, so you can check it before saving.</p>'), row(btn('Download backup', download), btn('Open a backup', () => file.click()), file));
    if (first) kb.append(el('<p class="note">Your keys were also copied the first time this browser connected to the keyboard.</p>'), row(btn('Go back to those keys', () => { work = first.map(bytes); go('Keys'); say('Loaded. Save to put them on the keyboard'); }, 'quiet')));
    const name = el('<input type="text" maxlength="30" aria-label="Setup name" placeholder="Name, like Work or Gaming">'), list = el('<div class="setups"></div>');
    const keep = () => { const n = name.value.trim(); if (!n) { name.focus(); return say('Give the setup a name first'); }
      const at = setups.findIndex(s => s.name === n), item = { name: n, data: backupData() }; if (at < 0 && setups.length >= 12) return say('You can keep 12 setups. Delete one first');
      if (at < 0) setups.push(item); else setups[at] = item; store.set('setups', setups); render(); say(at < 0 ? `Saved “${n}”` : `Updated “${n}”`); };
    name.onkeydown = e => { if (e.key === 'Enter') keep(); };
    setups.forEach(s => { const r = el(`<div class="setup"><i></i><span>${esc(s.name)}</span></div>`), use = btn('Load', () => { try { restore(JSON.stringify(s.data)); say(`Loaded “${s.name}”. Save to put it on the keyboard`); } catch (e) { say(e.message); } }), del = btn('Delete', async () => { if (!await ask(`Delete “${s.name}”?`, 'This removes it from this browser. Your keyboard doesn’t change.', 'Delete')) return; setups = setups.filter(x => x !== s); store.set('setups', setups); render(); }, 'quiet');
      use.setAttribute('aria-label', 'Load ' + s.name); del.setAttribute('aria-label', 'Delete ' + s.name); r.firstChild.style.background = tokens(s.data.look).accent; r.append(use, del); list.append(r); });
    const saves = group(el('<h2>Setups</h2>'), el('<p class="note">Keep a few versions of your keys, lighting and look, and switch between them. They stay in this browser.</p>'), row(name, btn('Save current setup', keep)), setups.length ? list : null);
    const st = group(el('<h2>Keyboard</h2>'), el(`<p class="note">${board ? known ? 'Connected and confirmed as a Hi75C Pro.' : `Connected, but its keys aren’t arranged like a Hi75C Pro’s. ${allowed ? 'You chose to continue anyway.' : 'You can look around. We’ll ask again before saving.'}` : 'Not connected. Plug in the USB cable, close the LEOBOG software, then connect.' + (host ? '' : ' It needs desktop Chrome or Edge.')}</p>`));
    if (board && !allowed) st.append(row(btn('Continue with this keyboard', checkModel)));
    if (trusted.length || board && allowed && !known) st.append(row(btn('Turn the model check back on', () => { trusted = []; store.set('trusted', trusted); if (board && !known) { allowed = false; if (knob.on) { knob.on = false; board.releaseKnob().catch(() => {}); } live = false; } render(); say('We’ll ask again if the model doesn’t match'); }, 'quiet')));
    if (host) st.append(row(btn('Licenses', async () => { const t = await hidApi.call('licenses'); ask('Licenses', t, 'Close', '', null); }, 'quiet')));
    st.append(el('<p class="note">If the keyboard ever misbehaves, hold Fn + Esc for 3 seconds. That resets it to factory settings without this app.</p>'));
    if (board) st.append(row(btn('Copy keyboard report', report)), el('<p class="note">A report lists the model code, settings and changed keys. It only reads from the keyboard. Paste it into an issue on GitHub if something doesn’t match.</p>'));
    wrap.append(saves, kb, st); return wrap;
  },
};
function fillAll(c) { for (const [i] of LAYOUT) if (i !== 84) paint[i] = c && [...c]; pushLive(); render(); }
function paintLook() { for (const [i, x, y, w] of LAYOUT) if (i !== 84) { const v = .22 + .78 * (.5 + .5 * Math.cos((x + w / 2) * .33 - y * .28)); paint[i] = ledColor(look, v); } }

/* ---------- saving ---------- */
function renderSave() {
  const n = keyDiff(), l = lightDirty(), p = []; if (n) p.push(n === 1 ? '1 key' : n + ' keys'); if (l) p.push('lighting');
  $('save').hidden = !p.length; const s = p.join(' and '); $('saveText').textContent = s ? s[0].toUpperCase() + s.slice(1) + ' changed' : '';
  $('commit').textContent = board ? busy ? 'Saving…' : 'Save to keyboard' : 'Connect to save'; $('commit').disabled = busy; $('discard').disabled = busy; $('undo').hidden = !undo || !board || !!p.length; $('undo').disabled = busy;
  const dirty = !!(board && p.length); if (host && dirty !== renderSave.dirty) { renderSave.dirty = dirty; hidApi.call('dirty', '', dirty ? '1' : ''); }
  if (keyEls.size && view === 'Keys') for (const [i] of LAYOUT) keyEls.get(i).classList.toggle('changed', rec(work[layer], i).join() !== rec(saved[layer], i).join());
}
function renderConn() { $('connText').textContent = busy ? 'Working…' : board ? known ? 'Hi75C Pro connected' : 'Unconfirmed keyboard' : 'No keyboard connected'; $('connect').textContent = board ? 'Disconnect' : 'Connect'; $('connect').className = 'btn' + (board ? ' quiet' : ' primary'); $('connect').disabled = busy; }
// A suggestion, not a wall: continue once, stop asking for this model, or leave it read-only.
async function checkModel() {
  if (allowed) return true; if (checking) return false; checking = true;
  const a = await ask('Hey, we don’t think this is a Hi75C Pro. Are you sure?', `Its keys aren’t arranged like a Hi75C Pro’s (model code ${code()}). If the label underneath says Hi75C Pro, go ahead. Other models can store keys differently, so download a backup first.`, 'Continue', 'Don’t ask again', 'Not now');
  checking = false; if (!board || a === 'no') { render(); return false; }
  if (a === 'always') { trusted = [...new Set([...trusted, model])]; store.set('trusted', trusted); }
  allowed = true; if (!first) { first = saved.map(hex); store.set('first', first); } render(); return true;
}
$('undo').onclick = async () => {
  if (!undo || busy) return; if (!board) return say('Connect the keyboard to undo the last save');
  busy = true; render(); const u = undo;
  try {
    if (u.keys) { const next = u.keys.map(t => t.slice()); await board.saveKeys(saved, next); saved = next; work = next.map(t => t.slice()); u.keys = null; }
    if (u.config) { await board.restoreLight(u.config, u.paint); config = u.config; lightSaved = readLight(config); light = { ...lightSaved }; if (u.paint) { paintSaved = u.paint; paint = u.paint.slice(); store.set('paint', u.paint); } }
    undo = null; say('Your previous settings are back on the keyboard');
  } catch (e) { fail(e); }
  busy = false; if (sel !== null) chord = startChord(); render();
};
$('discard').onclick = () => { work = saved.map(t => t.slice()); light = { ...lightSaved }; paint = paintSaved.slice(); if (sel !== null) chord = startChord(); pushLive(); render(); };
$('commit').onclick = async () => {
  if (!board) return connect(); if (!await checkModel()) return;
  if (!fnOK && !same(work[1], saved[1])) return say('This keyboard has no separate Fn layer to save to');
  busy = true; renderSave(); renderConn(); const done = [], back = {};
  try {
    if (keyDiff()) { const next = work.map(t => t.slice()); await board.saveKeys(saved, next); back.keys = saved; undo = back; saved = next; done.push('Keys'); }
    if (lightDirty()) { const next = { ...light }, colors = paint.slice(); const r = await board.saveLight(next, colors); back.config = r.before; back.paint = next.effect === 18 && store.get('paint', null); undo = back; config = r.after; lightSaved = next; if (next.effect === 18) { paintSaved = colors; store.set('paint', colors); } done.push('lighting'); }
    say('Saved and checked');
  } catch (e) { say((done.length ? done.join(' and ') + ' saved. ' : '') + e.message, 9000); }
  busy = false; render();
};
function backupData() { return { app: 'hi75c-studio', version: 1, keys: work.map(hex), light, paint, knob: { levels: knob.levels, master: knob.master }, look }; }
async function report() {
  if (!board || busy) return; busy = true; renderConn(); renderSave(); let text = '';
  try {
    const s = await board.load(), changed = LAYOUT.flatMap(([i, , , , label]) => [0, 1].filter(l => rec(s.layers[l], i).join() !== rec(stock[l], i).join()).map(l => `${l ? 'Fn + ' : ''}${label} #${i} ${hex(rec(s.layers[l], i))}`));
    const l = readLight(s.config);
    text = ['Hi75C Studio report', `Model code 0x${(s.model ?? 0).toString(16)}, layout ${layoutMatches(s.layers[0]) ? 'matches' : 'differs'}`, `Model reply ${hex(s.reply)}`, `Separate Fn layer ${s.fnReadable ? 'yes' : 'no'}`, `Effect ${s.config[10]}, painted flag ${s.config[9]}, brightness ${l.bright}, speed ${l.speed}, color ${l.color}`, `Settings ${hex(s.config)}`, `Keys that differ from the app’s defaults (${changed.length})`, ...changed, `Browser ${navigator.userAgent}`].join('\n');
    await navigator.clipboard.writeText(text); say('Report copied');
  } catch (e) { if (text) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' })); a.download = 'hi75c-report.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); say('Report downloaded'); } else fail(e); }
  busy = false; render();
}
function download() { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(backupData(), null, 1)], { type: 'application/json' })); a.download = `hi75c-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
function restore(text) {
  let d; try { d = JSON.parse(text); } catch { throw new Error('That file isn’t a Hi75C Studio backup'); }
  const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b, rgb = c => c === null || Array.isArray(c) && c.length === 3 && c.every(v => int(v, 0, 255));
  const ok = d?.app === 'hi75c-studio' && Array.isArray(d.keys) && d.keys.length === 2 && d.keys.every(k => /^[0-9a-f]{1024}$/.test(k) && looksLikeKeymap(bytes(k)))
    && d.light && (d.light.effect === 18 || EFFECTS.some(e => e[0] === d.light.effect)) && int(d.light.bright, 0, 4) && int(d.light.speed, 0, 4) && int(d.light.color, 0, 7)
    && Array.isArray(d.paint) && d.paint.length === 126 && d.paint.every(rgb) && Array.isArray(d.knob?.levels) && d.knob.levels.length === 4 && d.knob.levels.every(v => int(v, 0, 255)) && int(d.knob.master, 0, 100)
    && d.look && typeof d.look.light === 'boolean' && int(d.look.hue, 0, 360) && ['color', 'dark', 'contrast', 'glow'].every(k => int(d.look[k], 0, 100));
  if (!ok) throw new Error('That backup is damaged or from another app');
  const incoming = d.keys.map(bytes); if (rec(incoming[0], 59)[0] !== 13) throw new Error('That backup has no Fn key, so it was not loaded');
  // Only real keys are taken from the file. Everything else keeps the keyboard's own bytes.
  work = saved.map((t, l) => { const n = t.slice(); for (const [i] of LAYOUT) n.set(rec(incoming[l], i), i * 4); return n; });
  const { effect, bright, speed, color } = d.light; light = { effect, bright, speed, color }; paint = d.paint; knob.levels = d.knob.levels; knob.master = d.knob.master;
  const { hue, color: c, dark, contrast, glow } = d.look; look = { light: d.look.light, hue, color: c, dark, contrast, glow, name: Object.hasOwn(LOOKS, d.look.name) ? d.look.name : '' };
  applyLook(); store.set('knob', knob); pushKnob(); render(); say('Backup loaded. Nothing is saved to the keyboard yet');
}

/* ---------- live traffic ---------- */
const fail = e => say(e.message || 'The keyboard stopped responding', 7000);
function latest(fn, gap) { let want = false, going = false; return async () => { want = true; if (going) return; going = true; while (want) { want = false; try { await fn(); } catch (e) { fail(e); } await new Promise(r => setTimeout(r, gap)); } going = false; }; }
const pushKnob = latest(() => board && knob.on && allowed && board.setKnob(knob.levels.map(v => Math.round(v * knob.master / 100))), 55);
const pushLive = latest(() => board && live && allowed && !busy && light.effect === 18 && board.live(paint.slice()), 60);
setInterval(() => { if (live && board && !document.hidden) pushLive(); }, 600);

const okDevice = d => d.collections.some(c => (c.featureReports || []).some(r => r.reportId === REPORT && r.items.reduce((n, x) => n + x.reportSize * x.reportCount, 0) === SIZE * 8));
async function open(d) {
  busy = true; renderConn(); renderSave();
  try {
    if (!d.opened) await d.open();
    const b = new Board(d), s = await b.load();
    const pending = work, was = saved;
    hid = d; board = b; model = s.model; known = model === MODEL || layoutMatches(s.layers[0]); allowed = known || trusted.includes(model); undo = null; fnOK = s.fnReadable; saved = s.layers; config = s.config;
    // Carry edits made before connecting over to the keys the keyboard really has.
    work = saved.map((t, l) => { const n = t.slice(); for (const [i] of LAYOUT) if (rec(pending[l], i).join() !== rec(was[l], i).join()) n.set(rec(pending[l], i), i * 4); return n; });
    const edited = lightDirty();
    if (configValid(config)) { lightSaved = readLight(config); if (!edited) light = { ...lightSaved }; }
    if (!first && allowed) { first = saved.map(hex); store.set('first', first); }
    say('Connected');
  } catch (e) { try { await d.close(); } catch {} say(e.message + '. Close the LEOBOG software, replug the cable and try again', 9000); }
  busy = false; render(); if (board && !allowed) checkModel();
}
async function connect() {
  if (board) { if (knob.on) await board.releaseKnob().catch(() => {}); const d = hid; drop(); await d.close().catch(() => {}); return; }
  if (!hidApi) return say('Open this file in Chrome or Edge on a computer to connect', 7000);
  try {
    const got = (await hidApi.requestDevice({ filters: [{ vendorId: 0x258a, productId: 0x010c, usagePage: 0xff00 }] })).filter(okDevice);
    if (!got.length) return say(host ? 'No Hi75C Pro found. Plug in the USB cable, not the wireless receiver' : 'No keyboard chosen. Use the USB cable, not the wireless receiver'); await open(got[0]);
  } catch (e) { fail(e); }
}
function drop() { board = hid = null; allowed = known = false; model = null; knob.on = false; live = false; render(); }
$('connect').onclick = connect;
hidApi?.addEventListener?.('disconnect', e => { if (e.device === hid) { undo = null; drop(); say('Keyboard unplugged. Your unsaved changes are still here'); } });
const auto = () => hidApi?.getDevices?.().then(l => { const d = l.filter(d => d.vendorId === 0x258a && d.productId === 0x010c && okDevice(d)); if (d.length === 1 && !board && !busy) open(d[0]); }).catch(() => {});
auto(); hidApi?.addEventListener?.('connect', () => setTimeout(auto, 600));

let toastTimer; function say(t, ms = 4200) { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').hidden = true, ms); }
// Without `always` this answers true or false. With it, 'yes', 'always' or 'no'.
function ask(title, body, yes, always = '', no = 'Cancel') { $('askTitle').textContent = title; $('askBody').textContent = body; $('askYes').textContent = yes; $('askAlways').textContent = always; $('askAlways').hidden = !always; $('askNo').hidden = no === null; $('askNo').textContent = no || ''; const d = $('ask'); d.returnValue = 'no'; d.showModal(); $('askYes').focus(); return new Promise(r => d.onclose = () => { const v = d.returnValue || 'no'; r(always ? v : v === 'yes'); }); }

addEventListener('keydown', e => {
  const i = byCode.get(e.code); if (i !== undefined) { keyEls.get(i).classList.add('down'); if (!e.repeat) pressed.set(i, performance.now()); }
  if (capture) { e.preventDefault(); const u = usageFromCode(e.code); if (u !== undefined) assign(u); else say('That key can’t be captured. Pick it from the list'); }
}, true);
addEventListener('keyup', e => keyEls.get(byCode.get(e.code))?.classList.remove('down'), true);
addEventListener('blur', () => keyEls.forEach(k => k.classList.remove('down')));
if (!host) addEventListener('beforeunload', e => { if (board && (keyDiff() || lightDirty())) e.preventDefault(); });

buildBoard(); applyLook(); render(); requestAnimationFrame(frame);
if (host) hidApi.call('ready', '', String(keyEls.size));
