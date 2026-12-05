import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, immutable: true },
  sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicSession', required: true, immutable: true },
  grade: { type: String, required: true, trim: true, maxlength: 80 },
  section: { type: String, required: true, trim: true, maxlength: 80 },
  gradeKey: { type: String, required: true, maxlength: 80 },
  sectionKey: { type: String, required: true, maxlength: 80 },
  subjectIds: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Subject' }], default: [] },
  status: { type: String, enum: ['ACTIVE', 'ARCHIVED'], required: true, default: 'ACTIVE' },
}, { timestamps: true, collection: 'classes', strict: 'throw', bufferCommands: false });

schema.pre('validate', function () {
  if (new Set(this.subjectIds.map(String)).size !== this.subjectIds.length) this.invalidate('subjectIds', 'Subjects must be unique');
});
schema.index({ schoolId: 1, sessionId: 1, gradeKey: 1, sectionKey: 1 }, { unique: true });
schema.index({ schoolId: 1, sessionId: 1, status: 1 });
export const AcademicClass = mongoose.model('AcademicClass', schema);
