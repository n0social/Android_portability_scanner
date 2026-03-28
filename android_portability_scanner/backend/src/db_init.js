const db = require('./db');
const logger = require('./logger');

(async () => {
  try {
    await db.initSchema();
    logger.info('Database schema initialized.');
    process.exit(0);
  } catch (err) {
    logger.error('Failed to initialize database schema', { err: err && err.stack ? err.stack : String(err) });
    process.exit(1);
  }
})();
