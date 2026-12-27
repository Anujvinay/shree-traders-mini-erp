import 'dotenv/config';
import type http from 'node:http';
import mongoose from 'mongoose';
import app from './app.js';
import { requiredEnv } from './config/env.js';
const port = Number(process.env.PORT || 4000);
let server: http.Server | undefined;
const shutdown = async () => {
  if (server) await new Promise<void>((resolve) => server!.close(() => resolve()));
  await mongoose.disconnect();
};
if (process.env.NODE_ENV !== 'test') {
  const uri = requiredEnv('MONGODB_URI');
  mongoose
    .connect(uri, { maxPoolSize: 10, serverSelectionTimeoutMS: 10000 })
    .then(() => {
      server = app.listen(port, () => console.log(`API listening on ${port}`));
    })
    .catch((error) => {
      console.error('MongoDB connection failed', error.message);
      process.exit(1);
    });
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
export default app;
