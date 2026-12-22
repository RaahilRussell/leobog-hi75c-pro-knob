// Inside the Windows app, the app itself talks USB and this stands in for WebHID. In a browser it is not used.
const host = window.chrome?.webview;
export function nativeHid(port) {
  const waiting = new Map(), devices = new Map(), heard = { connect: [], disconnect: [] }; let next = 1;
  const call = (cmd, id, data) => new Promise((ok, no) => { const n = next++; waiting.set(n, [ok, no]); port.postMessage({ n, cmd, id, data }); });
  const hx = a => [...a].map(v => v.toString(16).padStart(2, '0')).join('');
  const device = id => {
    if (!devices.has(id)) devices.set(id, {
      id, opened: false, vendorId: 0x258a, productId: 0x010c,
      collections: [{ usagePage: 0xff00, usage: 1, featureReports: [{ reportId: 6, items: [{ reportSize: 8, reportCount: 519 }] }] }],
      async open() { await call('open', id); this.opened = true; },
      async close() { this.opened = false; await call('close', id); },
      async sendFeatureReport(report, bytes) { await call('send', id, hx([report, ...bytes])); },
      async receiveFeatureReport() { const h = await call('receive', id); return new DataView(Uint8Array.from(h.match(/../g), x => parseInt(x, 16)).buffer); },
    });
    return devices.get(id);
  };
  port.addEventListener('message', ({ data: m }) => {
    if (m.event) { const d = device(m.id); if (m.event === 'disconnect') { d.opened = false; devices.delete(m.id); } heard[m.event]?.forEach(f => f({ device: d })); return; }
    const w = waiting.get(m.n); if (!w) return; waiting.delete(m.n); m.error ? w[1](new Error(m.error)) : w[0](m.result);
  });
  const list = async () => (await call('list')).map(device);
  return { addEventListener: (t, f) => heard[t]?.push(f), getDevices: list, async requestDevice() { const l = await list(); if (l.length > 1) throw new Error('Connect only one Hi75C Pro at a time'); return l; }, call };
}
