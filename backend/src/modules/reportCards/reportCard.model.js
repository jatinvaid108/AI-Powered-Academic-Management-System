import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, immutable: true },
  sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicSession', required: true, immutable: true },
  examId: { type: mongoose.Schema.Types.ObjectId, ref: 'Examination', required: true, immutable: true },
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, immutable: true },
  enrollmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Enrollment', required: true, immutable: true },
  classId: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true, immutable: true },
  version: { type: Number, required: true, min: 1, immutable: true },
  resultRevision: { type: Number, required: true, min: 0, immutable: true },
  policyVersion: { type: String, required: true, maxlength: 80, immutable: true },
  status: { type: String, required: true, enum: ['ISSUED', 'SUPERSEDED', 'VOID'], default: 'ISSUED' },
  snapshot: { type: mongoose.Schema.Types.Mixed, required: true, immutable: true },
  issuedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  issuedAt: { type: Date, required: true, default: Date.now, immutable: true },
  supersededBy: { type: mongoose.Schema.Types.ObjectId, ref: 'ReportCard', default: null },
  supersededAt: { type: Date, default: null },
  voidReason: { type: String, trim: true, maxlength: 500, default: null },
  templateVersion: { type: String, required: true, maxlength: 40, immutable: true },
}, { timestamps: true, collection: 'reportCards', strict: 'throw', bufferCommands: false });

schema.index({ schoolId: 1, examId: 1, studentId: 1, version: 1 }, { unique: true });
schema.index({ schoolId: 1, examId: 1, studentId: 1 }, { unique: true, partialFilterExpression: { status: 'ISSUED' } });
schema.index({ schoolId: 1, studentId: 1, sessionId: 1, issuedAt: -1 });
schema.pre('save', function () {
  if (!this.isNew && this.isModified('snapshot')) throw new Error('Issued report snapshots are immutable');
  if (this.status === 'VOID' && !this.voidReason) this.invalidate('voidReason', 'A void reason is required');
});
for (const operation of ['updateOne', 'updateMany', 'findOneAndUpdate', 'replaceOne', 'findOneAndReplace']) {
  schema.pre(operation, function () {
    const update = this.getUpdate() ?? {};
    if (Object.hasOwn(update, 'snapshot') || Object.hasOwn(update.$set ?? {}, 'snapshot')) throw new Error('Issued report snapshots are immutable');
  });
}
export const ReportCard = mongoose.model('ReportCard', schema);
