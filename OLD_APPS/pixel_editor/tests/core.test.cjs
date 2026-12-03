const assert = require('node:assert/strict');
const C = require('../core.js');

// Indexed colours resolve through the palette, while RGB pixels remain independent.
let d = C.create(8, 8, ['#000000', '#ffffff', '#ff0000']);
C.set(d, 2, 3, 2);
assert.equal(C.colour(d, d.layers[0].pixels[26]), '#ff0000');
d.palette[2] = '#00ff00';
assert.equal(C.colour(d, d.layers[0].pixels[26]), '#00ff00');
C.convert(d, 'rgb');
d.palette[2] = '#0000ff';
assert.equal(d.layers[0].pixels[26], '#00ff00');
C.convert(d, 'indexed');
assert.equal(d.layers[0].pixels[26], 0);
assert.equal(d.layers[0].pixels[0], null);

// Removing a palette entry keeps surviving indices attached to their original colours.
d = C.create(3, 1, ['#000000', '#ff0000', '#ffffff']);
d.layers[0].pixels = [0, 1, 2];
C.removeColour(d, 1);
assert.deepEqual(d.layers[0].pixels, [0, 0, 1]);
assert.equal(C.colour(d, 1), '#ffffff');

// Flood fill respects a closed boundary and the selection mask.
d = C.create(8, 8);
C.shape('rect', {x:1,y:1}, {x:6,y:6}, false, (x,y)=>C.set(d,x,y,0));
C.flood(d, 2, 2, 1);
assert.equal(d.layers[0].pixels[2*8+2], 1);
assert.equal(d.layers[0].pixels[0], null);
assert.equal(d.layers[0].pixels[1*8+1], 0);
C.flood(d, 0, 0, 1, (x,y)=>x<1 && y<3);
assert.equal(d.layers[0].pixels[2*8], 1);
assert.equal(d.layers[0].pixels[3*8], null);

// Lines are continuous in either direction, including steep strokes.
for (const end of [[7,3],[3,7],[0,0]]) {
  const points = [];
  C.line(4, 4, ...end, (x,y)=>points.push([x,y]));
  assert.deepEqual(points[0], [4,4]);
  assert.deepEqual(points.at(-1), end);
  points.slice(1).forEach((p,i)=>assert.ok(Math.max(Math.abs(p[0]-points[i][0]),Math.abs(p[1]-points[i][1]))<=1));
}

// Saved documents round-trip, and malformed pixel data is rejected.
assert.deepEqual(C.validate(JSON.parse(JSON.stringify(d))), d);
let bad = JSON.parse(JSON.stringify(d));
bad.layers[0].pixels[0] = 999;
assert.throws(()=>C.validate(bad));
bad = JSON.parse(JSON.stringify(d));
bad.w = 513;
assert.throws(()=>C.validate(bad));
console.log('Core checks passed: colour modes, palette deletion, fill boundaries, lines, and project validation.');
