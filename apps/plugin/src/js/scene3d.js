/*
 * scene3d.js – coloured pass of the 3D scenes (block scene_3d, style "colored") (MIT License).
 *
 * packages/shared/worksheet-3d.js computes the line drawing and a render description, worksheet-3d-fill.js fills the
 * bodies at print resolution (without WebGL, so it works in every editor). This file turns the pixels into a PNG;
 * blocks.js puts the vector lines on top (one SVG, rasterised like every graphic).
 *
 * window.Scene3dRenderer.renderColored(desc, dpi) -> PNG data URL
 */
(function (window) {
  'use strict';

  function renderColored(desc, dpi) {
    var img = window.Worksheet3dFill.fill(desc, dpi);
    var canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    canvas.getContext('2d').putImageData(new ImageData(img.data, img.width, img.height), 0, 0);
    return canvas.toDataURL('image/png');
  }

  window.Scene3dRenderer = { renderColored: renderColored };
})(window);
