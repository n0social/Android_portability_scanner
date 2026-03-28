const express = require('express');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');
const { createClient } = require('redis');
const db = require('./db');
const logger = require('./logger');

const app = express();
app.use(cors());
app.use(express.json());

// Simple request logger
app.use((req, res, next) => {
  req._startTime = Date.now();
  try {
    logger.info(`req start ${req.method} ${req.originalUrl}`, { query: req.query });
  } catch (e) {
    // ignore logging errors
  }
  const cleanup = () => {
    const duration = Date.now() - req._startTime;
    logger.info(`req end ${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms`);
  };
  res.on('finish', cleanup);
  res.on('close', cleanup);
  next();
});

process.on('unhandledRejection', (reason) => {
  logger.error('unhandledRejection', { reason: reason && reason.stack ? reason.stack : reason });
});
process.on('uncaughtException', (err) => {
  logger.error('uncaughtException', { err: err && err.stack ? err.stack : String(err) });
  process.exit(1);
});

// Redis client (optional)
let redisClient = null;
(async function initRedis() {
  const redisUrl = process.env.REDIS_URL || 'redis://127.0.0.1:6379';
  try {
    const client = createClient({ url: redisUrl });
    client.on('error', (err) => logger.warn('Redis Client Error', { err: err && err.message ? err.message : String(err) }));
    await client.connect();
    redisClient = client;
    logger.info('Connected to Redis', { redisUrl });
  } catch (err) {
    logger.warn('Could not connect to Redis; continuing without cache.', { message: err && err.message ? err.message : String(err) });
    redisClient = null;
  }
})();

async function fetchWithCache(key, ttlSeconds, fetcher) {
  try {
    if (redisClient) {
      const cached = await redisClient.get(key);
      if (cached) {
        try { return JSON.parse(cached); } catch (e) { logger.warn('Failed parsing cached JSON', { key }); }
      }
    }
  } catch (err) {
    logger.warn('Redis GET error', { err: err && err.message ? err.message : String(err) });
  }

  let data;
  try {
    data = await fetcher();
  } catch (err) {
    logger.warn('Upstream fetch failed', { key, err: err && err.message ? err.message : String(err) });
    throw err;
  }

  try {
    if (redisClient && data != null) {
      await redisClient.setEx(key, ttlSeconds, JSON.stringify(data));
    }
  } catch (err) {
    logger.warn('Redis SET error', { err: err && err.message ? err.message : String(err) });
  }

  return data;
}

function wrapAsync(fn) {
  return async (req, res, next) => {
    try {
      await fn(req, res, next);
    } catch (err) {
      const errorId = uuidv4();
      logger.error('Unhandled route error', { errorId, path: req.originalUrl, err: err && err.stack ? err.stack : String(err) });
      res.status(500).json({ error: 'Internal Server Error', errorId });
    }
  };
}

// Demo analysis endpoint — returns a stubbed analysis result
app.post('/api/analyze', wrapAsync(async (req, res) => {
  const { game_desc } = req.body || {};
  const jobId = uuidv4();
  const score = Math.floor(Math.random() * 100);
  const label = score < 34 ? 'Easy' : score < 67 ? 'Moderate' : 'Hard';
  const result = {
    overall_score: score,
    label,
    detectors: [
      { name: 'EngineCompatibility', score: parseFloat(Math.random().toFixed(2)), confidence: 0.9, evidence: 'Based on description' },
      { name: 'NativePlugins', score: parseFloat(Math.random().toFixed(2)), confidence: 0.7, evidence: 'Possible native libraries or platform-specific features mentioned' },
      { name: 'RenderingComplexity', score: parseFloat(Math.random().toFixed(2)), confidence: 0.8, evidence: 'High-fidelity rendering features indicated' }
    ],
    suggestions: [
      'Consider switching to Vulkan/URP for mobile-friendly rendering.',
      'Compress large textures to ASTC/ETC2 formats.',
      'Replace native plugins with cross-platform alternatives.'
    ],
    meta: { game_desc: game_desc || null }
  };

  logger.info('analyze job', { jobId, desc: game_desc ? String(game_desc).slice(0,200) : null, score });
  res.json({ jobId, status: 'done', result });
}));

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

// Local DB-backed search
app.get('/api/local/search', wrapAsync(async (req, res) => {
  const q = (req.query.q || '').toString().trim();
  if (!q) return res.json({ results: [] });
  try {
    const rows = await db.searchApps(q, 20);
    res.json({ results: rows });
  } catch (err) {
    const errorId = uuidv4();
    logger.error('Local search failed', { errorId, q, err: err && err.stack ? err.stack : String(err) });
    res.status(500).json({ error: 'Local search failed', errorId });
  }
}));

app.get('/api/local/app/:id', wrapAsync(async (req, res) => {
  try {
    const appObj = await db.getApp(req.params.id);
    res.json(appObj || {});
  } catch (err) {
    const errorId = uuidv4();
    logger.error('Get app failed', { errorId, id: req.params.id, err: err && err.stack ? err.stack : String(err) });
    res.status(500).json({ error: 'Get app failed', errorId });
  }
}));

// Record search/select activity
app.post('/api/search-record', wrapAsync(async (req, res) => {
  try {
    const { term, selected_appid } = req.body || {};
    if (!term) return res.status(400).json({ error: 'term required' });
    await db.recordSearch(term, selected_appid || null);
    res.json({ ok: true });
  } catch (err) {
    const errorId = uuidv4();
    logger.error('Record search failed', { errorId, err: err && err.stack ? err.stack : String(err) });
    res.status(500).json({ error: 'Record search failed', errorId });
  }
}));

// Steam Storefront search proxy (with caching)
app.get('/api/steam/search', wrapAsync(async (req, res) => {
  const q = (req.query.q || '').toString().trim();
  if (!q) return res.json({ results: [] });
  const cacheKey = `steam:search:${q.toLowerCase()}`;
  try {
    const data = await fetchWithCache(cacheKey, 60 * 60, async () => {
      const url = `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(q)}&l=en&cc=US`;
      const r = await fetch(url);
      if (!r.ok) {
        const text = await r.text().catch(() => '');
        const err = new Error(`steam search fetch failed: ${r.status} ${text}`);
        err.status = 502;
        throw err;
      }
      return await r.json();
    });
    const items = data.items || data.results || [];
    const results = (Array.isArray(items) ? items : []).map((item) => ({
      id: item.id || item.appid || item.steam_appid,
      title: item.name || item.title,
      image: item.tiny_image || item.small_capsule || item.capsule || item.header_image || null,
      url: item.url || null
    }));
    res.json({ results });
  } catch (err) {
    const errorId = uuidv4();
    logger.error('Steam search failed', { errorId, q, err: err && err.stack ? err.stack : String(err) });
    res.status(err && err.status === 502 ? 502 : 500).json({ error: err && err.message ? err.message : 'Steam fetch failed', errorId });
  }
}));

// Steam app details proxy (cached longer)
app.get('/api/steam/app/:id', wrapAsync(async (req, res) => {
  const id = req.params.id;
  const cacheKey = `steam:app:${id}`;
  try {
    const appObj = await fetchWithCache(cacheKey, 24 * 60 * 60, async () => {
      const url = `https://store.steampowered.com/api/appdetails?appids=${encodeURIComponent(id)}&l=en&cc=US`;
      const r = await fetch(url);
      if (!r.ok) {
        const text = await r.text().catch(() => '');
        const err = new Error(`steam appdetails fetch failed: ${r.status} ${text}`);
        err.status = 502;
        throw err;
      }
      return await r.json();
    });
    res.json(appObj);
  } catch (err) {
    const errorId = uuidv4();
    logger.error('Steam app failed', { errorId, id, err: err && err.stack ? err.stack : String(err) });
    res.status(err && err.status === 502 ? 502 : 500).json({ error: err && err.message ? err.message : 'Steam app fetch failed', errorId });
  }
}));

// Ensure DB schema exists (works for both Postgres and JSON fallback)
(async () => {
  try {
    if (db && typeof db.initSchema === 'function') {
      await db.initSchema();
      logger.info('DB schema initialized');
    }
  } catch (err) {
    logger.warn('DB init failed', { err: err && err.message ? err.message : String(err) });
  }

  const PORT = process.env.PORT || 4000;
  app.listen(PORT, () => logger.info(`Backend listening on ${PORT}`));
})();
