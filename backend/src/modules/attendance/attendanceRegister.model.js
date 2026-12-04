import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, immutable: true },
  sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicSession', required: true, immutable: true },
  classId: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true, immutable: true },
  dateKey: { type: String, required: true, immutable: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  status: { type: String, required: true, enum: ['DRAFT', 'SUBMITTED', 'LOCKED'], default: 'DRAFT' },
  version: { type: Number, required: true, min: 0, default: 0 },
  expectedEnrollmentIds: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Enrollment' }], default: [] },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  submittedAt: { type: Date, default: null },
}, { timestamps: true, collection: 'attendanceRegisters', strict: 'throw', bufferCommands: false });

schema.pre('validate', function () {
  if (new Set(this.expectedEnrollmentIds.map(String)).size !== this.expectedEnrollmentIds.length) this.invalidate('expectedEnrollmentIds', 'Expected enrollments must be unique');
  if ((this.status === 'SUBMITTED' || this.status === 'LOCKED') !== Boolean(this.submittedBy && this.submittedAt)) this.invalidate('submittedAt', 'Submitted registers require submitter and time');
});
schema.index({ schoolId: 1, sessionId: 1, classId: 1, dateKey: 1 }, { unique: true });
schema.index({ schoolId: 1, sessionId: 1, dateKey: 1, status: 1 });
export const AttendanceRegister = mongoose.model('AttendanceRegister', schema);
