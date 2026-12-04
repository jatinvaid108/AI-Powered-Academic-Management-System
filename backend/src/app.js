import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import { requestLogger } from './middleware/requestLogger.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';
import { createDemoRequestRouter } from './modules/demoRequests/demoRequest.routes.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createPlatformRouter } from './modules/platform/platform.routes.js';
import { platformRepository } from './modules/platform/platform.repository.js';
import { createAdminRouter } from './modules/admin/admin.routes.js';
import { adminRepository } from './modules/admin/admin.repository.js';
import { createTeacherRouter } from './modules/teacher/teacher.routes.js';
import { teacherRepository } from './modules/teacher/teacher.repository.js';
import { createAttendanceRouter } from './modules/attendance/attendance.routes.js';
import { attendanceRepository } from './modules/attendance/attendance.repository.js';
import { createExaminationRouter } from './modules/examinations/examination.routes.js';
import { examinationRepository } from './modules/examinations/examination.repository.js';
import { createReportCardRouter } from './modules/reportCards/reportCard.routes.js';
import { reportCardRepository } from './modules/reportCards/reportCard.repository.js';
import { createAnalyticsRouter } from './modules/analytics/analytics.routes.js';
import { analyticsRepository } from './modules/analytics/analytics.repository.js';
import { createInsightsRouter } from './modules/insights/insights.routes.js';
import { createInsightsRepository } from './modules/insights/insights.repository.js';
import { createAiProvider } from './modules/insights/aiProvider.adapter.js';

export function createApp({ origin, logger, isDatabaseReady, demoRequestRepository, authService, secureCookies = false, platformRepo = platformRepository, adminRepo = adminRepository, teacherRepo = teacherRepository, attendanceRepo = attendanceRepository, examinationRepo = examinationRepository, reportCardRepo = reportCardRepository, analyticsRepo = analyticsRepository, insightsRepo, academicPolicy, insightPolicy = null, aiProvider, aiConfig = {}, attendanceAuthorizer, activationDelivery }) {
  const app = express();
  app.disable('x-powered-by');
  // Trust proxy remains disabled until actual forwarding infrastructure is verified.
  app.use(helmet());
  app.use(cors({ origin, credentials: true }));
  app.use(requestLogger(logger));
  app.use('/api', rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: { code: 'RATE_LIMITED', message: 'Too many requests' } } }));
  app.use(express.json({ limit: '16kb', strict: true }));

  app.get('/api/health', (_req, res) => {
    res.set('Cache-Control', 'no-store');
    const ready = isDatabaseReady();
    res.status(ready ? 200 : 503).json({ status: ready ? 'ready' : 'unavailable' });
  });

  app.use('/api/demo-requests', createDemoRequestRouter(demoRequestRepository));
  if (authService) app.use('/api/auth', createAuthRouter({ authService, origin, secureCookies }));
  if (authService) app.use('/api/platform', createPlatformRouter({ authService, repository: platformRepo, origin, activationDelivery }));
  if (authService) app.use('/api/admin', createAdminRouter({ authService, repository: adminRepo, origin, analyticsRepository: analyticsRepo, activationDelivery }));
  if (authService) app.use('/api/teacher', createTeacherRouter({ authService, repository: teacherRepo, analyticsRepository: analyticsRepo }));
  if (authService) app.use('/api/attendance', createAttendanceRouter({ authService, repository: attendanceRepo, origin, attendanceAuthorizer }));
  if (authService) app.use('/api/examinations', createExaminationRouter({ authService, repository: examinationRepo, origin }));
  if (authService) app.use('/api/report-cards', createReportCardRouter({ authService, repository: reportCardRepo, origin, academicPolicy }));
  if (authService) app.use('/api/analytics', createAnalyticsRouter({ authService, repository: analyticsRepo }));
  if (authService) app.use('/api/insights', createInsightsRouter({ authService, repository: insightsRepo ?? createInsightsRepository({ analyticsRepository: analyticsRepo, aiProvider: aiProvider ?? createAiProvider(aiConfig), policy: insightPolicy }), origin, generationLimit: aiConfig.generationLimit ?? 10 }));

  app.use(notFound);
  app.use(errorHandler(logger));
  return app;
}
