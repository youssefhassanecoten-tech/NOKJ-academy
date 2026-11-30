const config = require("../config");

// Two ways to run the API:
//
//   postgres (default when PGHOST is set) - connect to a real PostgreSQL with
//     the `pg` driver, as in docker-compose.
//   pglite (default when PGHOST is absent) - run a real PostgreSQL engine
//     compiled to WebAssembly inside this process, load schema.sql and the dev
//     seeds, and need no database installation at all. This is what makes it
//     possible to try the shared-data demo on a laptop straight after install.
//
// DB_DRIVER can force either mode; see docs/SETUP.md.

let pool;

if (config.db.driver === "pglite") {
  const fs = require("fs");
  const path = require("path");
  const { PGlite } = require("@electric-sql/pglite");

  // With a data directory the embedded engine survives restarts. Without one
  // it is fully in-memory, which is handy for tests but loses data on exit.
  const dataDir = process.env.PGLITE_DATA_DIR || undefined;
  const db = dataDir ? new PGlite(dataDir) : new PGlite();
  const root = path.resolve(__dirname, "../../..");

  const ready = (async () => {
    await db.waitReady;
    for (const file of ["database/schema.sql", "database/seeds/dev.sql"]) {
      await db.exec(fs.readFileSync(path.join(root, file), "utf8"));
    }
  })();

  ready.catch(err => console.error("In-memory database failed to start:", err.message));

  pool = {
    ready,
    async query(text, params) {
      await ready;
      const result = await db.query(text, params);
      const rows = result.rows || [];
      return {
        rows,
        rowCount: result.affectedRows === undefined ? rows.length : Number(result.affectedRows)
      };
    },
    async end() {
      await ready;
      await db.close();
    }
  };
} else {
  const { Pool } = require("pg");
  pool = new Pool({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    database: config.db.database
  });
  pool.ready = Promise.resolve();
}

module.exports = pool;
