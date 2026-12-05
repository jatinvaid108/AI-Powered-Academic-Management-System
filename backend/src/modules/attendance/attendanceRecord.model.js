import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, immutable: true },
  sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicSession', required: true, immutable: true },
  classId: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true, immutable: true },
  registerId: { type: mongoose.Schema.Types.ObjectId, ref: 'AttendanceRegister', required: true, immutable: true },
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, immutable: true },
  enrollmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Enrollment', required: true, immutable: true },
  dateKey: { type: String, required: true, immutable: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  status: { type: String, required: true, enum: ['PRESENT', 'ABSENT'] },
  markedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  markedAt: { type: Date, required: true, default: Date.now },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
}, { timestamps: true, collection: 'attendanceRecords', strict: 'throw', bufferCommands: false });

schema.index({ schoolId: 1, registerId: 1, studentId: 1 }, { unique: true });
schema.index({ schoolId: 1, sessionId: 1, studentId: 1, dateKey: 1 }, { unique: true });
schema.index({ schoolId: 1, classId: 1, dateKey: 1 });
export const AttendanceRecord = mongoose.model('AttendanceRecord', schema);
