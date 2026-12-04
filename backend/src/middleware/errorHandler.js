export function errorHandler(logger) {
  return (err, _req, res, next) => {
    if (res.headersSent) return next(err);
    if (err?.code && Number.isInteger(err.status)) return res.status(err.status).json({ error: { code: err.code, message: err.message } });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: { code: 'INVALID_JSON', message: 'Invalid JSON body' } });
    if (err.type === 'entity.too.large') return res.status(413).json({ error: { code: 'BODY_TOO_LARGE', message: 'Request body too large' } });
    if (err.type === 'encoding.unsupported' || err.type === 'charset.unsupported') return res.status(415).json({ error: { code: 'UNSUPPORTED_ENCODING', message: 'Unsupported request encoding' } });
    logger.error({ errorType: 'internal_error' }, 'request failed');
    return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } });
  };
}
