const fs = require('fs').promises;
const path = require('path');
const logger = require('./logger');

const usePg = Boolean(process.env.DATABASE_URL || process.env.PG_CONNECTION);

if (usePg) {
  const { Pool } = require('pg');
  const connectionString = process.env.DATABASE_URL || process.env.PG_CONNECTION;
  const pool = new Pool({ connectionString });

  async function initSchema() {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS apps (
        appid bigint PRIMARY KEY,
        name text NOT NULL,
        header_image text,
        platforms jsonb,
        raw jsonb,
        created_at timestamptz DEFAULT now(),
        updated_at timestamptz DEFAULT now()
      );
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS search_history (
        id SERIAL PRIMARY KEY,
        term text NOT NULL,
        selected_appid bigint,
        created_at timestamptz DEFAULT now()
      );
    `);

    await pool.query(`CREATE INDEX IF NOT EXISTS idx_apps_lower_name ON apps (lower(name));`);
  }

  async function upsertApp(app) {
    const { appid, name, header_image, raw } = app;
    await pool.query(
      `INSERT INTO apps (appid, name, header_image, raw) VALUES ($1,$2,$3,$4)
       ON CONFLICT (appid) DO UPDATE SET name = EXCLUDED.name, header_image = EXCLUDED.header_image, raw = EXCLUDED.raw, updated_at = now()`,
      [appid, name, header_image || null, raw || null]
    );
  }

  async function upsertApps(apps) {
    if (!apps || apps.length === 0) return;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      for (const a of apps) {
        const app = { appid: a.appid || a.appid, name: a.name || a.title || '' };
        await client.query(
          `INSERT INTO apps (appid, name) VALUES ($1,$2)
           ON CONFLICT (appid) DO UPDATE SET name = EXCLUDED.name, updated_at = now()`,
          [app.appid, app.name]
        );
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      logger.error('upsertApps failed', { err: err && err.stack ? err.stack : String(err) });
      throw err;
    } finally {
      client.release();
    }
  }

  async function searchApps(q, limit = 12) {
    const res = await pool.query('SELECT appid, name, header_image FROM apps WHERE name ILIKE $1 ORDER BY name LIMIT $2', [`%${q}%`, limit]);
    return res.rows.map((r) => ({ id: String(r.appid), title: r.name, image: r.header_image }));
  }

  async function getApp(appid) {
    const res = await pool.query('SELECT * FROM apps WHERE appid = $1', [appid]);
    return res.rows[0];
  }

  async function recordSearch(term, selected_appid) {
    await pool.query('INSERT INTO search_history (term, selected_appid) VALUES ($1,$2)', [term, selected_appid || null]);
  }

  module.exports = { initSchema, upsertApp, upsertApps, searchApps, getApp, recordSearch, pool };

} else {
  // JSON file-backed fallback for environments without Postgres (no Docker)
  const dataDir = path.join(__dirname, '..', 'data');
  const appsFile = path.join(dataDir, 'apps.json');
  const searchFile = path.join(dataDir, 'search_history.json');

  let store = null; // { apps: {appid: {...}}, search_history: [] }

  async function loadStore() {
    if (store) return store;
    try {
      await fs.mkdir(dataDir, { recursive: true });
      const appsRaw = await fs.readFile(appsFile, 'utf8').catch(() => null);
      const searchRaw = await fs.readFile(searchFile, 'utf8').catch(() => null);
      const apps = appsRaw ? JSON.parse(appsRaw) : {};
      const search_history = searchRaw ? JSON.parse(searchRaw) : [];
      store = { apps, search_history };
    } catch (err) {
      logger.warn('Failed to load JSON store, initializing empty store', { err: err && err.message ? err.message : String(err) });
      store = { apps: {}, search_history: [] };
    }
    return store;
  }

  async function persistApps() {
    if (!store) return;
    await fs.mkdir(dataDir, { recursive: true });
    try {
      await fs.writeFile(appsFile, JSON.stringify(store.apps), 'utf8');
    } catch (err) {
      logger.warn('Failed to persist apps.json', { err: err && err.message ? err.message : String(err) });
    }
  }

  async function persistSearch() {
    if (!store) return;
    await fs.mkdir(dataDir, { recursive: true });
    try {
      await fs.writeFile(searchFile, JSON.stringify(store.search_history), 'utf8');
    } catch (err) {
      logger.warn('Failed to persist search_history.json', { err: err && err.message ? err.message : String(err) });
    }
  }

  async function initSchema() {
    await loadStore();
    await persistApps();
    await persistSearch();
  }

  async function upsertApp(app) {
    const s = await loadStore();
    const id = String(app.appid);
    s.apps[id] = { appid: Number(app.appid), name: app.name || '', header_image: app.header_image || null, raw: app.raw || null };
    await persistApps();
    logger.debug('upsertApp', { id, name: app.name });
  }

  async function upsertApps(apps) {
    if (!apps || apps.length === 0) return;
    const s = await loadStore();
    for (const a of apps) {
      const id = String(a.appid || a.appid);
      s.apps[id] = { appid: Number(a.appid), name: a.name || a.title || '', header_image: a.header_image || null, raw: a.raw || null };
    }
    await persistApps();
    logger.info('upsertApps persisted', { count: apps.length });
  }

  async function searchApps(q, limit = 12) {
    const s = await loadStore();
    const ql = q.toLowerCase();
    const out = [];
    for (const id of Object.keys(s.apps)) {
      const a = s.apps[id];
      if (!a || !a.name) continue;
      if (a.name.toLowerCase().includes(ql)) {
        out.push({ id: String(a.appid), title: a.name, image: a.header_image });
        if (out.length >= limit) break;
      }
    }
    return out;
  }

  async function getApp(appid) {
    const s = await loadStore();
    return s.apps[String(appid)];
  }

  async function recordSearch(term, selected_appid) {
    const s = await loadStore();
    s.search_history.push({ term, selected_appid: selected_appid ? Number(selected_appid) : null, created_at: new Date().toISOString() });
    await persistSearch();
    logger.debug('recordSearch', { term, selected_appid });
  }

  module.exports = { initSchema, upsertApp, upsertApps, searchApps, getApp, recordSearch };
}
