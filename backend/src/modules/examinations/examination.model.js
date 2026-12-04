import mongoose from 'mongoose';

const subjectConfigSchema = new mongoose.Schema({
  subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
  maxMarks: { type: Number, required: true, min: Number.EPSILON, validate: Number.isFinite },
  // This date defines the historical enrollment and assignment context for marks.
  examDate: { type: String, default: null, match: /^\d{4}-\d{2}-\d{2}$/ },
}, { _id: false, strict: 'throw' });

const classConfigSchema = new mongoose.Schema({
  classId: { type: mongoose.Schema.Types.ObjectId, ref: 'Class', required: true },
  subjects: { type: [subjectConfigSchema], required: true, validate: [(value) => value.length > 0 && value.length <= 100, 'At least one subject is required'] },
}, { _id: false, strict: 'throw' });

const schema = new mongoose.Schema({
  schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, immutable: true },
  sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicSession', required: true, immutable: true },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  nameKey: { type: String, required: true, maxlength: 120 },
  status: { type: String, enum: ['DRAFT', 'OPEN', 'REVIEW', 'FINALIZED'], required: true, default: 'DRAFT' },
  classConfigs: { type: [classConfigSchema], required: true, validate: [(value) => value.length > 0 && value.length <= 100, 'At least one class is required'] },
  version: { type: Number, required: true, default: 0, min: 0, validate: Number.isInteger },
  resultRevision: { type: Number, required: true, default: 0, min: 0, validate: Number.isInteger },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  finalizedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  finalizedAt: { type: Date, default: null },
}, { timestamps: true, collection: 'examinations', strict: 'throw', bufferCommands: false });

schema.pre('validate', function () {
  const classes = new Set(this.classConfigs.map((config) => String(config.classId)));
  if (classes.size !== this.classConfigs.length) this.invalidate('classConfigs', 'Classes must be unique');
  for (const config of this.classConfigs) {
    const subjects = new Set(config.subjects.map((subject) => String(subject.subjectId)));
    if (subjects.size !== config.subjects.length) this.invalidate('classConfigs', 'Subjects must be unique within a class');
  }
  if ((this.status === 'FINALIZED') !== Boolean(this.finalizedAt && this.finalizedBy)) this.invalidate('finalizedAt', 'Finalized examinations require finalization evidence');
});

schema.index({ schoolId: 1, sessionId: 1, nameKey: 1 }, { unique: true });
schema.index({ schoolId: 1, sessionId: 1, status: 1 });
schema.index({ schoolId: 1, sessionId: 1, 'classConfigs.classId': 1 });

export const Examination = mongoose.model('Examination', schema);
