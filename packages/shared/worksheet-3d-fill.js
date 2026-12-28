/*
 * worksheet-3d-fill.js – the coloured bodies of a 3D scene (block scene_3d, style "colored") as pixels (MIT License).
 *
 * Used by the editor plugin (browser, global `Worksheet3dFill`) and tested in Node.js. Dependency-free, ES5.
 *
 * worksheet-3d.js computes the line drawing and a render description: the camera as one world -> clip matrix (the
 * picture rectangle is the clip square), the light, the bodies and the ground plate. This module fills the bodies in
 * plain JavaScript with a depth buffer. It does not use WebGL on purpose: the Euro-Office desktop editors run
 * their browser without a graphics card on Linux (`disable-gpu`), and WebGL does not exist there at all.
 *
 * fill(desc, dpi) -> { width, height, data }   RGBA, opaque, white paper; the vector lines are drawn on top by the caller
 *
 * Light: linear colour · (0.62 + 0.5 · max(0, n·l)), written back as sRGB – lit faces stay close to the palette colour.
 * Edges need no smoothing here: every edge lies under a line of the drawing.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.Worksheet3dFill = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MAX_PX = 4096;
  var AMBIENT = 0.62;
  var DIRECT = 0.5;
  var ROUND_SEGMENTS = 128;
  var SHADES = 1024;
  // Rows and pixels reach this much (px) over the edges of a triangle, so that neighbours never leave a crack.
  var EDGE = 1e-3;

  // --- geometry: { pos: [x, y, z, …], nrm: [x, y, z, …], tri: [a, b, c, …] }, counter-clockwise seen from outside ---

  function mesh() { return { pos: [], nrm: [], tri: [] }; }

  function vertex(m, x, y, z, nx, ny, nz) {
    m.pos.push(x, y, z);
    m.nrm.push(nx, ny, nz);
    return m.pos.length / 3 - 1;
  }

  function polygonNormal(f) {
    var n = [0, 0, 0];
    for (var i = 0; i < f.length; i++) {
      var a = f[i];
      var c = f[(i + 1) % f.length];
      n[0] += (a[1] - c[1]) * (a[2] + c[2]);
      n[1] += (a[2] - c[2]) * (a[0] + c[0]);
      n[2] += (a[0] - c[0]) * (a[1] + c[1]);
    }
    var l = Math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]) || 1;
    return [n[0] / l, n[1] / l, n[2] / l];
  }

  function polygons(faces) {
    var m = mesh();
    faces.forEach(function (f) {
      var n = polygonNormal(f);
      var first = m.pos.length / 3;
      f.forEach(function (p) { vertex(m, p[0], p[1], p[2], n[0], n[1], n[2]); });
      for (var k = 1; k + 1 < f.length; k++) m.tri.push(first, first + k, first + k + 1);
    });
    return m;
  }

  function sphere(r) {
    var m = mesh();
    var nu = ROUND_SEGMENTS;
    var nv = ROUND_SEGMENTS / 2;
    for (var j = 0; j <= nv; j++) {
      var th = Math.PI * j / nv;
      for (var i = 0; i <= nu; i++) {
        var ph = 2 * Math.PI * i / nu;
        var x = Math.sin(th) * Math.sin(ph);
        var y = Math.cos(th);
        var z = Math.sin(th) * Math.cos(ph);
        vertex(m, r * x, r + r * y, r * z, x, y, z);
      }
    }
    for (j = 0; j < nv; j++) {
      for (i = 0; i < nu; i++) {
        var a = j * (nu + 1) + i;
        var b = a + nu + 1;
        if (j > 0) m.tri.push(a, b, a + 1);
        if (j < nv - 1) m.tri.push(b, b + 1, a + 1);
      }
    }
    return m;
  }

  /** Cylinder (r1 = r0) or cone (r1 = 0) standing on y = 0. */
  function turned(r0, r1, h) {
    var m = mesh();
    var n = ROUND_SEGMENTS;
    var slope = (r0 - r1) / h;
    var l = Math.sqrt(1 + slope * slope);
    var i;
    var a;
    for (i = 0; i <= n; i++) {
      a = 2 * Math.PI * i / n;
      var s = Math.sin(a);
      var c = Math.cos(a);
      vertex(m, r0 * s, 0, r0 * c, s / l, slope / l, c / l);
      vertex(m, r1 * s, h, r1 * c, s / l, slope / l, c / l);
    }
    for (i = 0; i < n; i++) {
      a = 2 * i;
      m.tri.push(a, a + 2, a + 1);
      if (r1 > 0) m.tri.push(a + 2, a + 3, a + 1);
    }
    [[r0, 0, -1], [r1, h, 1]].forEach(function (cap) {
      if (!cap[0]) return;
      var first = m.pos.length / 3;
      for (var k = 0; k < n; k++) {
        var t = 2 * Math.PI * k / n * cap[2];
        vertex(m, cap[0] * Math.sin(t), cap[1], cap[0] * Math.cos(t), 0, cap[2], 0);
      }
      for (k = 1; k + 1 < n; k++) m.tri.push(first, first + k, first + k + 1);
    });
    return m;
  }

  /** The upright mesh laid down along x: (x, y, z) -> (h/2 - y, x + r, z), as worksheet-3d.js places lying cylinders. */
  function lay(m, r, h) {
    for (var i = 0; i < m.pos.length; i += 3) {
      var x = m.pos[i];
      m.pos[i] = h / 2 - m.pos[i + 1];
      m.pos[i + 1] = x + r;
      var nx = m.nrm[i];
      m.nrm[i] = -m.nrm[i + 1];
      m.nrm[i + 1] = nx;
    }
    return m;
  }

  function bodyMesh(b) {
    var d = b.dims;
    if (b.faces) return polygons(b.faces);
    if (b.shape === 'sphere') return sphere(d.r);
    if (b.shape === 'cylinder') return b.lying ? lay(turned(d.r, d.r, d.h), d.r, d.h) : turned(d.r, d.r, d.h);
    if (b.shape === 'cone') return turned(d.r, 0, d.h);
    throw new Error('unknown body ' + b.shape);
  }

  // --- colour ----------------------------------------------------------------

  function toLinear(v) { return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
  function toSrgb(v) { return v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; }

  /** RGB of every shade (light 0 … 1) of a colour "#rrggbb". */
  function shades(color) {
    var hex = /^#([0-9a-f]{6})$/i.exec(String(color));
    var v = hex ? parseInt(hex[1], 16) : 0xcccccc;
    var lin = [toLinear((v >> 16 & 255) / 255), toLinear((v >> 8 & 255) / 255), toLinear((v & 255) / 255)];
    var out = new Uint8Array((SHADES + 1) * 3);
    for (var i = 0; i <= SHADES; i++) {
      var light = AMBIENT + DIRECT * i / SHADES;
      for (var k = 0; k < 3; k++) out[i * 3 + k] = Math.round(255 * toSrgb(Math.min(1, lin[k] * light)));
    }
    return out;
  }

  // --- rasteriser --------------------------------------------------------------

  /**
   * Paints the scene into data (RGBA, may be null) and owner (Int16Array, may be null: index of the body, -1 ground, -2
   * paper). sx, sy: the pixel grid covers this many picture widths/heights (default 1).
   */
  function raster(desc, w, h, data, owner, sx, sy) {
    var depth = new Float32Array(w * h);
    var i;
    for (i = 0; i < depth.length; i++) depth[i] = Infinity;
    if (data) for (i = 0; i < data.length; i++) data[i] = 255;
    if (owner) for (i = 0; i < owner.length; i++) owner[i] = -2;
    var kx = w / (sx || 1) / 2;
    var ky = h / (sy || 1) / 2;
    var vp = desc.viewProj;
    var L = desc.light;

    function paint(m, matrix, shift, color, id, oneSided) {
      var n = m.pos.length / 3;
      var X = new Float64Array(n);
      var Y = new Float64Array(n);
      var Z = new Float64Array(n);
      var S = new Float64Array(n);
      var lut = shades(color);
      for (var v = 0; v < n; v++) {
        var x = m.pos[v * 3];
        var y = m.pos[v * 3 + 1];
        var z = m.pos[v * 3 + 2];
        var nx = m.nrm[v * 3];
        var ny = m.nrm[v * 3 + 1];
        var nz = m.nrm[v * 3 + 2];
        if (matrix) {
          var a = matrix;
          var wx = a[0] * x + a[4] * y + a[8] * z + a[12] + shift[0];
          var wy = a[1] * x + a[5] * y + a[9] * z + a[13] + shift[1];
          var wz = a[2] * x + a[6] * y + a[10] * z + a[14] + shift[2];
          x = wx; y = wy; z = wz;
          var ox = a[0] * nx + a[4] * ny + a[8] * nz;
          var oy = a[1] * nx + a[5] * ny + a[9] * nz;
          nz = a[2] * nx + a[6] * ny + a[10] * nz;
          nx = ox; ny = oy;
        }
        var cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
        X[v] = ((vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / cw + 1) * kx;
        Y[v] = (1 - (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / cw) * ky;
        Z[v] = (vp[2] * x + vp[6] * y + vp[10] * z + vp[14]) / cw;
        S[v] = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]) * SHADES;
      }
      for (var t = 0; t < m.tri.length; t += 3) triangle(m.tri[t], m.tri[t + 1], m.tri[t + 2]);

      function triangle(p, q, r) {
        var area = (X[q] - X[p]) * (Y[r] - Y[p]) - (X[r] - X[p]) * (Y[q] - Y[p]);
        // y points down in the picture: front faces (counter-clockwise in space) have a negative area
        if (oneSided ? area >= 0 : area === 0) return;
        var y0 = Math.max(0, Math.ceil(Math.min(Y[p], Y[q], Y[r]) - 0.5 - EDGE));
        var y1 = Math.min(h - 1, Math.floor(Math.max(Y[p], Y[q], Y[r]) - 0.5 + EDGE));
        // planes of depth and light over the picture
        var zx = ((Z[q] - Z[p]) * (Y[r] - Y[p]) - (Z[r] - Z[p]) * (Y[q] - Y[p])) / area;
        var zy = ((Z[r] - Z[p]) * (X[q] - X[p]) - (Z[q] - Z[p]) * (X[r] - X[p])) / area;
        var gx = ((S[q] - S[p]) * (Y[r] - Y[p]) - (S[r] - S[p]) * (Y[q] - Y[p])) / area;
        var gy = ((S[r] - S[p]) * (X[q] - X[p]) - (S[q] - S[p]) * (X[r] - X[p])) / area;
        for (var row = y0; row <= y1; row++) {
          var yc = row + 0.5;
          var lo = Infinity;
          var hi = -Infinity;
          for (var e = 0; e < 3; e++) {
            var u = e === 0 ? p : e === 1 ? q : r;
            var o = e === 0 ? q : e === 1 ? r : p;
            var ya = Y[u];
            var yb = Y[o];
            if ((yc < ya - EDGE && yc < yb - EDGE) || (yc > ya + EDGE && yc > yb + EDGE)) continue;
            var f = ya === yb ? 0 : Math.min(1, Math.max(0, (yc - ya) / (yb - ya)));
            var xe = X[u] + (X[o] - X[u]) * f;
            if (xe < lo) lo = xe;
            if (xe > hi) hi = xe;
            if (ya === yb) { if (X[o] < lo) lo = X[o]; if (X[o] > hi) hi = X[o]; }
          }
          var x0 = Math.max(0, Math.ceil(lo - 0.5 - EDGE));
          var x1 = Math.min(w - 1, Math.floor(hi - 0.5 + EDGE));
          var zr = Z[p] + zy * (yc - Y[p]) - zx * X[p];
          var gr = S[p] + gy * (yc - Y[p]) - gx * X[p];
          for (var col = x0, at = row * w + x0; col <= x1; col++, at++) {
            var zv = zr + zx * (col + 0.5);
            if (!(zv < depth[at])) continue;
            depth[at] = zv;
            if (owner) owner[at] = id;
            if (data) {
              var shade = gr + gx * (col + 0.5);
              var s3 = (shade <= 0 ? 0 : shade >= SHADES ? SHADES : shade + 0.5 | 0) * 3;
              var d4 = at * 4;
              data[d4] = lut[s3];
              data[d4 + 1] = lut[s3 + 1];
              data[d4 + 2] = lut[s3 + 2];
            }
          }
        }
      }
    }

    (desc.bodies || []).forEach(function (b, bi) { paint(bodyMesh(b), b.matrix, b.nudge || [0, 0, 0], b.color, bi, true); });
    // last: where a body stands on the plate, the body was there first
    if (desc.ground) paint(polygons([desc.ground.corners]), null, null, desc.ground.color, -1, false);
  }

  function fill(desc, dpi) {
    dpi = Math.min(600, Math.max(96, Number(dpi) || 300));
    var w = Math.round(desc.widthMm / 25.4 * dpi);
    var h = Math.round(desc.heightMm / 25.4 * dpi);
    var shrink = Math.min(1, MAX_PX / Math.max(w, h));
    w = Math.max(1, Math.round(w * shrink));
    h = Math.max(1, Math.round(h * shrink));
    var data = new Uint8ClampedArray(w * h * 4);
    raster(desc, w, h, data, null);
    return { width: w, height: h, data: data };
  }

  return { MAX_PX: MAX_PX, fill: fill, _internal: { raster: raster, bodyMesh: bodyMesh } };
});
