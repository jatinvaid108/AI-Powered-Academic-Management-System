import pino from 'pino';

export function createLogger(level = 'info') {
  return pino({ level, redact: {
    paths: ['password', 'passwordHash', 'token', 'tokenDigest', 'authorization', 'cookie', 'secret', 'apiKey', 'req.headers.authorization', 'req.headers.cookie', 'req.body', 'res.headers.set-cookie'],
    censor: '[REDACTED]',
  } });
}
