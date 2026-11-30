// Deployment settings. This is the one file to edit when installing the app
// on a server. Leave API_BASE empty for the standalone demo (localStorage).

// Public origin of the API. With the bundled Caddyfile the API is on the same
// domain as the site, so the value is simply "https://your-domain.com".
window.NOKJ_API_BASE = '';

// Set true on a real deployment: hides the demo-account shortcuts on the
// sign-in screen and the GitHub feedback panel (a foreign service).
window.NOKJ_PRODUCTION = false;

// Optional. When an API base is set and this is empty, the app assumes the
// WebRTC signalling hub is on the same host at /ws. Set it only if the hub is
// somewhere else, e.g. "wss://other-domain.com/ws".
window.NOKJ_SIGNALING_URL = '';

// Map tiles. Leave empty for the public demo (tiles load from OpenStreetMap).
// On a network where foreign sites are restricted, proxy the tiles through
// your own domain (see deployment/Caddyfile) and set:
//   window.NOKJ_TILES_URL   = '/tiles/base/{z}/{x}/{y}.png';
//   window.NOKJ_TOPO_URL    = '/tiles/topo/{z}/{x}/{y}.png';
//   window.NOKJ_TERRAIN_URL = '/tiles/terrain/{z}/{x}/{y}.png';
window.NOKJ_TILES_URL = '';
window.NOKJ_TOPO_URL = '';
window.NOKJ_TERRAIN_URL = '';
