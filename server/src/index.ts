import 'dotenv/config';
import type http from 'node:http';
import mongoose from 'mongoose';
import app from './app.js';
import { requiredEnv } from './config/env.js';
import { logger } from './config/logger.js';
const port = Number(process.env.PORT || 4000);
const configuredShutdownTimeout = Number(process.env.SHUTDOWN_TIMEOUT_MS || 10000);
const shutdownTimeoutMs =
  Number.isFinite(configuredShutdownTimeout) && configuredShutdownTimeout >= 1000
    ? configuredShutdownTimeout
    : 10000;
let server: http.Server | undefined;
let shuttingDown = false;
let forceShutdownTimer: NodeJS.Timeout | undefined;

export const shutdown = async (signal?: string) => {
  if (shuttingDown) {
    logger.warn({ signal }, 'shutdown already in progress');
    return;
  }
  shuttingDown = true;
  logger.info({ signal, timeoutMs: shutdownTimeoutMs }, 'shutdown requested');
  forceShutdownTimer = setTimeout(() => {
    logger.error({ timeoutMs: shutdownTimeoutMs }, 'shutdown timed out; forcing termination');
    server?.closeAllConnections();
    process.exit(1);
  }, shutdownTimeoutMs);

  try {
    if (server) {
      server.closeIdleConnections();
      await new Promise<void>((resolve) => server!.close(() => resolve()));
    }
    await mongoose.disconnect();
    if (forceShutdownTimer) clearTimeout(forceShutdownTimer);
    forceShutdownTimer = undefined;
    logger.info('shutdown complete');
    process.exit(0);
  } catch (error) {
    if (forceShutdownTimer) clearTimeout(forceShutdownTimer);
    forceShutdownTimer = undefined;
    logger.error(
      { errorName: error instanceof Error ? error.name : 'UnknownError' },
      'shutdown failed',
    );
    process.exit(1);
  }
};
if (process.env.NODE_ENV !== 'test') {
  const uri = requiredEnv('MONGODB_URI');
  mongoose
    .connect(uri, {
      autoIndex: process.env.NODE_ENV !== 'production',
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 10000,
    })
    .then(() => {
      server = app.listen(port, () => logger.info({ port }, 'API listening'));
    })
    .catch((error) => {
      logger.error(
        { errorName: error instanceof Error ? error.name : 'UnknownError' },
        'MongoDB connection failed',
      );
      process.exit(1);
    });
}
mongoose.connection.on('error', (error) => {
  logger.error(
    { errorName: error instanceof Error ? error.name : 'UnknownError' },
    'MongoDB connection error',
  );
});
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
export default app;
