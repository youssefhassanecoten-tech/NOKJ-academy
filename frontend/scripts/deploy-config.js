// Deployment settings. This is the one file to edit when installing the app
// on a server. Leave API_BASE empty for the standalone demo (localStorage).

// Public origin of the API. With the bundled Caddyfile the API is on the same
// domain as the site, so the value is simply "https://your-domain.com".
window.NOKJ_API_BASE = '';

// Optional. When an API base is set and this is empty, the app assumes the
// WebRTC signalling hub is on the same host at /ws. Set it only if the hub is
// somewhere else, e.g. "wss://other-domain.com/ws".
window.NOKJ_SIGNALING_URL = '';
