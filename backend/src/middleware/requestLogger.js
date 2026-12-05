export function requestLogger(logger) {
  return (req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      // Route patterns are safe to log; raw URLs, query strings and bodies are not.
      logger.info({ method: req.method, route: req.route?.path ?? 'unmatched', status: res.statusCode, durationMs: Date.now() - start }, 'request completed');
    });
    next();
  };
}
