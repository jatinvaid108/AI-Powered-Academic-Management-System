import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, immutable: true },
  sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicSession', required: true, immutable: true },
  classId: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true, immutable: true },
  examId: { type: mongoose.Schema.Types.ObjectId, ref: 'Examination', required: true, immutable: true },
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, immutable: true },
  enrollmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Enrollment', required: true, immutable: true },
  subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true, immutable: true },
  score: { type: Number, required: true, min: 0, validate: Number.isFinite },
  // An explicit examination absence is a submitted zero, never a missing mark.
  absence: { type: Boolean, required: true, default: false },
  maxMarksAtEntry: { type: Number, required: true, min: Number.EPSILON, validate: Number.isFinite, immutable: true },
  status: { type: String, enum: ['DRAFT', 'SUBMITTED'], required: true, default: 'DRAFT' },
  enteredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  version: { type: Number, required: true, default: 0, min: 0, validate: Number.isInteger },
}, { timestamps: true, collection: 'marks', strict: 'throw', bufferCommands: false });

schema.index({ schoolId: 1, examId: 1, studentId: 1, subjectId: 1 }, { unique: true });
schema.index({ schoolId: 1, examId: 1, classId: 1, subjectId: 1 });
schema.index({ schoolId: 1, studentId: 1, sessionId: 1, examId: 1 });

schema.pre('validate', function () {
  if (Number.isFinite(this.score) && Number(this.score.toFixed(2)) !== this.score) this.invalidate('score', 'Marks support at most two decimal places');
  if (this.absence && this.score !== 0) this.invalidate('score', 'An absent examination entry must score zero');
});
export const Mark = mongoose.model('Mark', schema);
