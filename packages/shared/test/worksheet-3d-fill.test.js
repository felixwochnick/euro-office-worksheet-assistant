'use strict';
// Unit tests for the filled bodies of coloured 3D scenes (packages/shared/worksheet-3d-fill.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const W3 = require('../worksheet-3d.js');
const Fill = require('../worksheet-3d-fill.js');
const { analyse } = require('./scene-oracle.js');

const scene = (bodies, extra) => Object.assign({ type: 'scene_3d', style: 'colored', bodies }, extra);
const desc = (block, widthMm = 120) => W3.render(block, { widthMm }).render;

function pixel(img, x, y) {
  const i = (Math.floor(y) * img.width + Math.floor(x)) * 4;
  return Array.from(img.data.slice(i, i + 4));
}
const isWhite = (p) => p[0] === 255 && p[1] === 255 && p[2] === 255;

function painted(img) {
  let n = 0;
  for (let i = 0; i < img.data.length; i += 4) if (img.data[i] !== 255 || img.data[i + 1] !== 255 || img.data[i + 2] !== 255) n++;
  return n;
}

const VILLAGE = [
  { id: 'haus', shape: 'cuboid', size: [3, 2, 3], at: [0, 0] },
  { shape: 'triangular_prism', lying: true, size: [3, 1.2, 3], on: 'haus' },
  { id: 'turm', shape: 'cylinder', radius: 1, height: 4, at: [5, 1] },
  { shape: 'cone', radius: 1.2, height: 2, on: 'turm' },
  { shape: 'sphere', radius: 1, at: [-3, 2] },
  { shape: 'pyramid', size: [2, 1.5, 2], at: [2.5, -3], turn: 30 },
  { shape: 'cylinder', lying: true, radius: 0.6, height: 2, at: [1, 3.4], turn: 20 },
];

test('size: millimetres at the requested resolution, at most 4096 px, opaque', () => {
  const d = desc(scene([{ shape: 'cube', size: 1 }]), 101.6);
  const img = Fill.fill(d, 300);
  assert.equal(img.width, Math.round((d.widthMm / 25.4) * 300));
  assert.equal(img.height, Math.round((d.heightMm / 25.4) * 300));
  assert.equal(img.data.length, img.width * img.height * 4);
  for (let i = 3; i < img.data.length; i += 4) if (img.data[i] !== 255) assert.fail('transparent pixel');
  const big = Fill.fill(Object.assign({}, d, { widthMm: 500, heightMm: 250 }), 600);
  assert.deepEqual([big.width, big.height], [Fill.MAX_PX, Fill.MAX_PX / 2]);
  assert.equal(Fill.fill(d, 'x').width, Math.round((d.widthMm / 25.4) * 300), 'without a valid resolution: 300 dpi');
});

test('colour and light: a red cube is red, its faces differ, the paper stays white', () => {
  const d = desc(scene([{ shape: 'cube', size: 2 }], { ground: false, projection: 'isometric' }));
  const img = Fill.fill(d, 150);
  assert.ok(isWhite(pixel(img, 1, 1)));
  const top = pixel(img, img.width / 2, img.height * 0.25);
  const left = pixel(img, img.width * 0.35, img.height * 0.6);
  const right = pixel(img, img.width * 0.65, img.height * 0.6);
  for (const p of [top, left, right]) assert.ok(p[0] > p[1] + 40 && p[0] > p[2] + 40, `red: ${p}`);
  const light = (p) => p[0] + p[1] + p[2];
  assert.ok(Math.abs(light(left) - light(right)) > 20 && Math.abs(light(top) - light(left)) > 5, `three shades: ${top} | ${left} | ${right}`);
});

test('every shape is painted, in every projection', () => {
  const shapes = [
    { shape: 'cube', size: 1 }, { shape: 'cuboid', size: [2, 1, 1] }, { shape: 'sphere', radius: 1 }, { shape: 'cylinder', radius: 1, height: 2 },
    { shape: 'cylinder', radius: 1, height: 2, lying: true }, { shape: 'cone', radius: 1, height: 2 }, { shape: 'pyramid', size: [1, 1, 1] },
    { shape: 'triangular_prism', size: [1, 1, 1] }, { shape: 'triangular_prism', size: [1, 1, 1], lying: true },
  ];
  for (const projection of ['perspective', 'isometric', 'oblique']) {
    for (const b of shapes) {
      const img = Fill.fill(desc(scene([b], { projection, ground: false })), 96);
      const share = painted(img) / (img.width * img.height);
      assert.ok(share > 0.25 && share < 0.98, `${projection} ${JSON.stringify(b)}: ${share.toFixed(2)}`);
    }
  }
});

test('visibility: the same body is in front as in the independent ray-cast picture', () => {
  const colors = ['red', 'blue', 'yellow', 'green', 'orange', 'purple', 'brown'];
  for (const extra of [{}, { projection: 'isometric', view: 'front_right' }, { projection: 'oblique' }, { elevation: 'high' }]) {
    const block = scene(VILLAGE.map((b, i) => Object.assign({ color: colors[i] }, b)), extra);
    const overlay = {};
    const { r } = analyse(block, { widthMm: 120, res: 0.25, overlay });
    const owner = new Int16Array(overlay.nx * overlay.ny);
    // one pixel per cell of the ray-cast picture (cells reach a little beyond the picture)
    Fill._internal.raster(r.render, overlay.nx, overlay.ny, null, owner, (overlay.nx * overlay.res) / r.widthMm, (overlay.ny * overlay.res) / r.heightMm);
    let same = 0;
    for (let i = 0; i < owner.length; i++) {
      const id = overlay.id[i];
      if ((id >= 0 ? Math.floor(id / 10) : id) === owner[i]) same++;
    }
    assert.ok(same / owner.length > 0.985, `${JSON.stringify(extra)}: ${(same / owner.length).toFixed(4)} of the pixels agree`);
  }
});

test('faces in one plane: one body wins, no stripes', () => {
  // two cuboids whose fronts lie in one plane and overlap
  const d = desc(scene([{ shape: 'cuboid', size: [2, 2, 1], at: [0, 0], color: 'red' }, { shape: 'cuboid', size: [2, 1, 1], at: [0.7, 0], color: 'blue' }], { view: 'front', ground: false }));
  const w = 400;
  const h = Math.round((w * d.heightMm) / d.widthMm);
  const owner = new Int16Array(w * h);
  Fill._internal.raster(d, w, h, null, owner);
  let changes = 0;
  const row = Math.round(h * 0.75);
  for (let x = 1; x < w; x++) if (owner[row * w + x] !== owner[row * w + x - 1]) changes++;
  assert.ok(changes <= 4, `${changes} changes in one row`);
});

test('a full scene in print size stays fast', () => {
  const bodies = [];
  for (let i = 0; i < W3.MAX_BODIES; i++) bodies.push({ shape: ['sphere', 'cylinder', 'cone', 'cube'][i % 4], ...(i % 4 === 3 ? { size: 1 } : { radius: 0.6 }), ...(i % 4 === 1 || i % 4 === 2 ? { height: 1.5 } : {}), at: [(i % 8) * 1.6, Math.floor(i / 8) * 1.6] });
  const d = desc(scene(bodies), 170);
  const t = process.hrtime.bigint();
  Fill.fill(d, 300);
  const ms = Number(process.hrtime.bigint() - t) / 1e6;
  assert.ok(ms < 3000, `${ms.toFixed(0)} ms`);
});
