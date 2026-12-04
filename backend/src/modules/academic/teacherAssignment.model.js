import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, immutable: true },
  sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicSession', required: true, immutable: true },
  classId: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true, immutable: true },
  teacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  kind: { type: String, enum: ['CLASS', 'SUBJECT'], required: true, immutable: true },
  subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', default: null, immutable: true },
  startDate: { type: String, required: true, immutable: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  endDateExclusive: { type: String, default: null, match: /^\d{4}-\d{2}-\d{2}$/ },
  status: { type: String, enum: ['ACTIVE', 'ENDED'], required: true, default: 'ACTIVE' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
}, { timestamps: true, collection: 'teacherAssignments', strict: 'throw', bufferCommands: false });

schema.pre('validate', function () {
  if ((this.kind === 'CLASS') !== (this.subjectId == null)) this.invalidate('subjectId', 'Class assignments have no subject and subject assignments require one');
  if ((this.status === 'ENDED') !== Boolean(this.endDateExclusive)) this.invalidate('endDateExclusive', 'Ended assignments require an end date');
  if (this.endDateExclusive && this.startDate >= this.endDateExclusive) this.invalidate('endDateExclusive', 'Assignment end must follow its start');
});
schema.index({ schoolId: 1, sessionId: 1, classId: 1, teacherId: 1, kind: 1, subjectId: 1 }, { unique: true, partialFilterExpression: { status: 'ACTIVE' } });
schema.index({ schoolId: 1, teacherId: 1, sessionId: 1, status: 1 });
schema.index({ schoolId: 1, classId: 1, status: 1 });
export const TeacherAssignment = mongoose.model('TeacherAssignment', schema);
