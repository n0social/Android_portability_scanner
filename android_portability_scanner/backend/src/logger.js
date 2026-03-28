const { createLogger, format, transports } = require('winston');
const { combine, timestamp, printf, colorize, splat } = format;

const logLevel = process.env.LOG_LEVEL || 'debug';

const logFormat = printf(({ timestamp, level, message, ...meta }) => {
  const metaKeys = Object.keys(meta || {});
  const metaStr = metaKeys.length ? JSON.stringify(meta) : '';
  return `${timestamp} ${level}: ${message} ${metaStr}`;
});

const logger = createLogger({
  level: logLevel,
  format: combine(timestamp(), splat(), colorize({ all: true }), logFormat),
  transports: [new transports.Console()],
});

module.exports = logger;
