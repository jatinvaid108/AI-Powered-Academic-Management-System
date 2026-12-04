import mongoose from 'mongoose';

const numeric = { type: Number, default: null, validate: (value) => value == null || Number.isFinite(value) };
const indicators = new mongoose.Schema({
  attendance: { present: { type: Number, min: 0 }, marked: { type: Number, min: 0 }, rate: numeric, consecutiveAbsences: { type: Number, min: 0 } },
  performance: { comparableExaminations: { type: Number, min: 0 }, latestPercentage: numeric, previousPercentage: numeric, change: numeric, points: { type: [{ examId: { type: String, required: true, maxlength: 24 }, percentage: numeric, status: { type: String, enum: ['DRAFT', 'OPEN', 'REVIEW', 'FINALIZED'] } }], default: undefined, validate: [(value) => !value || value.length <= 8, 'At most eight comparison points are retained'] } },
}, { _id: false, strict: 'throw' });

const schema = new mongoose.Schema({
  schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, immutable: true },
  sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicSession', required: true, immutable: true },
  scopeType: { type: String, required: true, enum: ['STUDENT', 'CLASS', 'SCHOOL'], immutable: true },
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', default: null, immutable: true },
  enrollmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Enrollment', default: null, immutable: true },
  classId: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', default: null, immutable: true },
  subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', default: null, immutable: true },
  examId: { type: mongoose.Schema.Types.ObjectId, ref: 'Examination', default: null, immutable: true },
  kind: { type: String, required: true, enum: ['ATTENDANCE_CONCERN', 'PERFORMANCE_TREND', 'REMARK', 'OVERVIEW'], immutable: true },
  evidencePeriod: { fromDate: { type: String, default: null, match: /^\d{4}-\d{2}-\d{2}$/ }, toDate: { type: String, default: null, match: /^\d{4}-\d{2}-\d{2}$/ }, examIds: { type: [mongoose.Schema.Types.ObjectId], default: undefined, validate: [(value) => !value || value.length <= 8, 'Too many examinations'] } },
  indicators: { type: indicators, required: true },
  ruleVersion: { type: String, required: true, maxlength: 80, immutable: true },
  inputFingerprint: { type: String, required: true, minlength: 64, maxlength: 64, immutable: true },
  sourceRevisions: { type: [{ source: { type: String, enum: ['ATTENDANCE', 'EXAMINATION', 'MARKS', 'POLICY'], required: true }, revision: { type: String, required: true, maxlength: 100 } }], required: true, validate: [(value) => value.length > 0 && value.length <= 12, 'Source revisions are required'] },
  source: { type: String, required: true, enum: ['RULE', 'AI', 'MANUAL'], immutable: true },
  provider: { type: String, default: null, maxlength: 80, immutable: true },
  model: { type: String, default: null, maxlength: 120, immutable: true },
  promptVersion: { type: String, default: null, maxlength: 80, immutable: true },
  draftText: { type: String, default: null, trim: true, maxlength: 500 },
  reviewedText: { type: String, default: null, trim: true, maxlength: 500 },
  status: { type: String, required: true, enum: ['DRAFT', 'APPROVED', 'DISCARDED', 'STALE'], default: 'DRAFT' },
  generatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  reviewedAt: { type: Date, default: null },
}, { timestamps: true, collection: 'academicInsights', strict: 'throw', bufferCommands: false });

schema.pre('validate', function () {
  if ((this.scopeType === 'STUDENT') !== Boolean(this.studentId && this.classId)) this.invalidate('studentId', 'Student insights require student and class scope');
  if (this.scopeType !== 'STUDENT' && (this.studentId || this.enrollmentId)) this.invalidate('scopeType', 'Non-student insights cannot include a student');
  if (this.status === 'APPROVED' && (!this.reviewedBy || !this.reviewedAt || !(this.reviewedText || this.draftText))) this.invalidate('status', 'Approved insight requires reviewed content and reviewer');
  if (this.status !== 'DRAFT' && !this.reviewedAt) this.invalidate('reviewedAt', 'Reviewed status requires a review time');
});
schema.index({ schoolId: 1, sessionId: 1, scopeType: 1, status: 1, createdAt: -1 });
schema.index({ schoolId: 1, studentId: 1, sessionId: 1, createdAt: -1 });
schema.index({ schoolId: 1, inputFingerprint: 1 }, { unique: true });
export const AcademicInsight = mongoose.model('AcademicInsight', schema);
