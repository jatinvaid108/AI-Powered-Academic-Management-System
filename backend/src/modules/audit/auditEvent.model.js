import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', default: null },
  actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  action: { type: String, required: true, enum: ['SCHOOL_CREATED', 'SCHOOL_UPDATED', 'SCHOOL_STATUS_CHANGED', 'ACCOUNT_CREATED', 'ACCOUNT_UPDATED', 'ACCOUNT_STATUS_CHANGED', 'ACCOUNT_ROLE_CHANGED', 'ACTIVATION_ISSUED', 'ACTIVATION_REISSUED', 'DEMO_REQUEST_STATUS_CHANGED', 'PASSWORD_CHANGED', 'SESSION_CREATED', 'SESSION_UPDATED', 'SESSION_STATUS_CHANGED', 'CLASS_CREATED', 'CLASS_UPDATED', 'SUBJECT_CREATED', 'SUBJECT_UPDATED', 'ASSIGNMENT_CREATED', 'ASSIGNMENT_ENDED', 'STUDENT_CREATED', 'STUDENT_UPDATED', 'ENROLLMENT_CREATED', 'ENROLLMENT_TRANSFERRED', 'ATTENDANCE_DRAFT_SAVED', 'ATTENDANCE_SUBMITTED', 'ATTENDANCE_CORRECTED', 'EXAMINATION_CREATED', 'EXAMINATION_UPDATED', 'EXAMINATION_STATUS_CHANGED', 'EXAMINATION_FINALIZED', 'EXAMINATION_REOPENED', 'MARK_ENTERED', 'MARK_UPDATED', 'MARK_CORRECTED', 'REPORT_CARD_ISSUED', 'REPORT_CARD_SUPERSEDED', 'REPORT_CARD_DOWNLOADED', 'INSIGHT_GENERATED', 'INSIGHT_APPROVED', 'INSIGHT_DISCARDED'] },
  entityType: { type: String, required: true, enum: ['SCHOOL', 'USER', 'DEMO_REQUEST', 'ACADEMIC_SESSION', 'CLASS', 'SUBJECT', 'TEACHER_ASSIGNMENT', 'STUDENT', 'ENROLLMENT', 'ATTENDANCE_REGISTER', 'EXAMINATION', 'MARK', 'REPORT_CARD', 'ACADEMIC_INSIGHT'] },
  entityId: { type: mongoose.Schema.Types.ObjectId, required: true },
  occurredAt: { type: Date, required: true, default: Date.now },
  reason: { type: String, trim: true, maxlength: 500 },
  changes: { type: [{ studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true }, beforeStatus: { type: String, enum: ['PRESENT', 'ABSENT'], required: true }, afterStatus: { type: String, enum: ['PRESENT', 'ABSENT'], required: true } }], default: undefined },
  requestId: { type: String, maxlength: 100 },
}, { collection: 'auditEvents', strict: 'throw', bufferCommands: false });
schema.index({ schoolId: 1, occurredAt: -1 });
schema.index({ schoolId: 1, entityType: 1, entityId: 1, occurredAt: -1 });
for (const operation of ['updateOne', 'updateMany', 'findOneAndUpdate', 'replaceOne', 'findOneAndReplace', 'deleteOne', 'deleteMany', 'findOneAndDelete']) {
  schema.pre(operation, function () { throw new Error('Audit events are append-only'); });
}
schema.pre('save', function () { if (!this.isNew) throw new Error('Audit events are append-only'); });
schema.pre('deleteOne', { document: true, query: false }, function () { throw new Error('Audit events are append-only'); });
export const AuditEvent = mongoose.model('AuditEvent', schema);
