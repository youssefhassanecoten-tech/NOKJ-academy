'use strict';
// Copy the embedded database directory to a timestamped backup folder.
// Run while the API is stopped, or from a cron job after a clean stop.
const fs = require('fs');
const path = require('path');

const source = process.env.PGLITE_DATA_DIR || './.pglite-data';
const target = process.argv[2] || './backups';

if (!fs.existsSync(source)) {
  console.error('No embedded database at ' + source + '. Set PGLITE_DATA_DIR.');
  process.exit(1);
}

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const destination = path.join(target, 'nokj-' + stamp);
fs.mkdirSync(destination, { recursive: true });
fs.cpSync(source, destination, { recursive: true });
console.log('Backup written to ' + destination);
