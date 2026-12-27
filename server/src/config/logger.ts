import pino from 'pino';

const levels = new Set(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']);
const configuredLevel =
  process.env.LOG_LEVEL || (process.env.NODE_ENV === 'production' ? 'info' : 'debug');

export const logLevel = levels.has(configuredLevel) ? configuredLevel : 'info';

export const loggerRedactionPaths = [
  'password',
  'passwordHash',
  'token',
  'accessToken',
  'refreshToken',
  'authorization',
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers.set-cookie',
  'res.headers["set-cookie"]',
];

export const createLogger = (destination?: pino.DestinationStream) =>
  pino(
    {
      level: logLevel,
      base: { service: 'shree-traders-api' },
      timestamp: pino.stdTimeFunctions.isoTime,
      redact: { paths: loggerRedactionPaths, censor: '[REDACTED]' },
    },
    destination,
  );

export const logger = createLogger();
