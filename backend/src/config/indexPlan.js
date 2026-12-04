import { DemoRequest } from '../modules/demoRequests/demoRequest.model.js';
import { School } from '../modules/schools/school.model.js';
import { User } from '../modules/users/user.model.js';
import { AuthToken } from '../modules/auth/authToken.model.js';
import { AuditEvent } from '../modules/audit/auditEvent.model.js';

export function indexPlan() {
  return [DemoRequest, School, User, AuthToken, AuditEvent].flatMap((model) => model.schema.indexes().map(([key, options]) => ({ collection: model.collection.collectionName, key, options })));
}
