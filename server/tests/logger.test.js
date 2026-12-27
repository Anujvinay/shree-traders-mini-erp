import { PassThrough } from 'node:stream';
import { setImmediate } from 'node:timers';
import { expect, test } from '@jest/globals';
import { createLogger } from '../dist/config/logger.js';

test('structured logger redacts credentials and cookies', async () => {
  const output = new PassThrough();
  let text = '';
  output.on('data', (chunk) => {
    text += chunk.toString();
  });
  const log = createLogger(output);
  log.info(
    {
      password: 'not-a-password-to-log',
      token: 'not-a-token-to-log',
      req: { headers: { cookie: 'st_session=secret', authorization: 'Bearer secret' } },
      safeField: 'present',
    },
    'redaction regression',
  );
  await new Promise((resolve) => setImmediate(resolve));
  expect(text).toContain('[REDACTED]');
  expect(text).toContain('present');
  expect(text).not.toContain('not-a-password-to-log');
  expect(text).not.toContain('not-a-token-to-log');
  expect(text).not.toContain('st_session=secret');
  expect(text).not.toContain('Bearer secret');
});
