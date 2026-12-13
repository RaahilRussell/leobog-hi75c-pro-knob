const assert = require('node:assert/strict');
const html = require('node:fs').readFileSync('Knob.html','utf8');
const source = html.slice(html.indexOf('function payload('),html.indexOf('function update('));
const payload = require('node:vm').runInNewContext('('+source.trim()+')');
for (const master of [0, 25, 50, 100]) {
  for (let i=0; i<=100; i++) {
    for (const release of [false,true]) {
      const levels = [i,100-i,23,87,master];
      const expected = Buffer.alloc(519);
      expected.set([8,0,0,1,0,122,1]);
      [130,94,131,132].forEach((offset,j) => {
        expected[offset] = Math.round(levels[j]*master*255/10000);
      });
      expected.write(release?'KNR':'KNB',148);
      assert.deepEqual(Buffer.from(payload(levels,release)),expected);
    }
  }
}
console.log('808 WebHID packet cases passed');
