/*
 * Loads local-config.js (the preset server, see there). The Document Server and its service worker keep plugin files for
 * a year; the address must not be such an old copy, so it is requested with a changing query (removed from the caches
 * again by update-check.js). In the desktop editors the files come from the disk.
 */
(function () {
  'use strict';
  var query = /^https?:$/.test(window.location.protocol) ? '?update-check=' + Date.now() : '';
  document.write('<script src="local-config.js' + query + '"><\/script>');
})();
