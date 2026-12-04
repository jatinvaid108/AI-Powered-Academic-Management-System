import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { createDemoRequestController } from './demoRequest.controller.js';
import { createDemoRequestService } from './demoRequest.service.js';
import { demoRequestRepository } from './demoRequest.repository.js';

export function createDemoRequestRouter(repository = demoRequestRepository) {
  const router = Router();
  router.post('/', rateLimit({ windowMs: 15 * 60_000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: { code: 'RATE_LIMITED', message: 'Too many requests' } } }), createDemoRequestController(createDemoRequestService({ repository })));
  return router;
}
