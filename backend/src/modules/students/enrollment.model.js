import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, immutable: true },
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, immutable: true },
  sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicSession', required: true, immutable: true },
  classId: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true, immutable: true },
  rollNumber: { type: String, trim: true, maxlength: 40 },
  rollKey: { type: String, maxlength: 40 },
  startDate: { type: String, required: true, immutable: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  endDateExclusive: { type: String, default: null, match: /^\d{4}-\d{2}-\d{2}$/ },
  status: { type: String, enum: ['ACTIVE', 'ENDED'], required: true, default: 'ACTIVE' },
  endReason: { type: String, trim: true, maxlength: 120 },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
}, { timestamps: true, collection: 'enrollments', strict: 'throw', bufferCommands: false });

schema.pre('validate', function () {
  if ((this.status === 'ENDED') !== Boolean(this.endDateExclusive)) this.invalidate('endDateExclusive', 'Ended enrollments require an end date');
  if (this.endDateExclusive && this.startDate >= this.endDateExclusive) this.invalidate('endDateExclusive', 'Enrollment end must follow its start');
});
schema.index({ schoolId: 1, studentId: 1, sessionId: 1 }, { unique: true, partialFilterExpression: { status: 'ACTIVE' } });
schema.index({ schoolId: 1, studentId: 1, sessionId: 1, startDate: 1 }, { unique: true });
schema.index({ schoolId: 1, classId: 1, startDate: 1, endDateExclusive: 1 });
schema.index({ schoolId: 1, sessionId: 1, classId: 1, rollKey: 1 }, { unique: true, partialFilterExpression: { status: 'ACTIVE', rollKey: { $type: 'string' } } });
export const Enrollment = mongoose.model('Enrollment', schema);
