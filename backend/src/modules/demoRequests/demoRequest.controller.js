import { demoRequestBody, submissionKey } from './demoRequest.validation.js';
import { DuplicateSubmissionError, PersistenceUnavailableError } from './demoRequest.repository.js';

export function createDemoRequestController(service) {
  return async (req, res, next) => {
    const body = demoRequestBody.safeParse(req.body);
    const key = submissionKey.safeParse(req.get('Idempotency-Key'));
    if (!body.success || !key.success) {
      return res.status(400).json({ error: { code: 'INVALID_REQUEST', message: 'Invalid request fields or idempotency key' } });
    }
    try {
      await service.submit(body.data, key.data.toLowerCase());
      return res.status(201).set('Cache-Control', 'no-store').json({ message: 'Request received' });
    } catch (error) {
      if (error instanceof DuplicateSubmissionError) return res.status(409).json({ error: { code: 'DUPLICATE_SUBMISSION', message: 'Submission key already used' } });
      if (error instanceof PersistenceUnavailableError) return res.status(503).json({ error: { code: 'SERVICE_UNAVAILABLE', message: 'Unable to accept request' } });
      return next(error);
    }
  };
}
