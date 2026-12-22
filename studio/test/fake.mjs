// Simulated keyboard. Models one shared receive buffer, which is what the knob patch reads.
export class FakeBoard {
  constructor(tables, o = {}) {
    this.tables = tables.map(t => Uint8Array.from(t)); this.config = new Uint8Array(128);
    this.config.set([3], 10); for (let i = 58; i < 106; i += 2) { this.config[i] = 7; this.config[i + 1] = 0x27; }
    this.config[126] = 0x5a; this.config[127] = 0xa5;
    this.model = o.model ?? 0xa3; this.log = []; this.shown = []; this.rx = new Uint8Array(519); this.dropWrites = 0; this.opened = true;
    this.vendorId = 0x258a; this.productId = 0x010c; this.productName = 'Gaming Keyboard';
    this.collections = [{ usagePage: 0xff00, usage: 1, featureReports: [{ reportId: 6, items: [{ reportSize: 8, reportCount: 519 }] }] }];
  }
  async open() { this.opened = true; } async close() { this.opened = false; }
  async sendFeatureReport(id, d) {
    d = Uint8Array.from(d); if (id !== 6 || d.length !== 519) throw new Error('bad report');
    this.rx = d; this.log.push(d[0]); const t = this.oneTable && d[0] === 3 ? 0 : d[4], r = new Uint8Array(520); r[0] = 6; r.set(d.slice(0, 7), 1);
    if (d[0] === 0x82) r[13] = this.model;
    if (d[0] === 0x83) r.set(this.tables[t], 8);
    if (d[0] === 0x84) r.set(this.config, 8);
    if (d[0] === 3) { if (this.dropWrites > 0) this.dropWrites--; else this.tables[t] = d.slice(7); }
    if (d[0] === 4) this.config = d.slice(7, 135);
    if (d[0] === 6) this.painted = d;
    if (d[0] === 8 && !(d[148] === 75 && d[149] === 78)) this.shown = [...d.slice(7, 373)];
    this.reply = r;
  }
  async receiveFeatureReport() { return new DataView(this.reply.buffer); }
  knob() { const d = this.rx; return d[148] === 75 && d[149] === 78 && d[150] === 66 ? [d[130], d[94], d[131], d[132]] : null; }
}
