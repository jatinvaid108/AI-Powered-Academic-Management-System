import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, immutable: true },
  name: { type: String, required: true, trim: true, maxlength: 80 },
  nameKey: { type: String, required: true, maxlength: 80 },
  startDate: { type: String, required: true, immutable: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  endDateExclusive: { type: String, required: true, immutable: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  status: { type: String, enum: ['PLANNED', 'ACTIVE', 'CLOSED'], required: true, default: 'PLANNED' },
}, { timestamps: true, collection: 'academicSessions', strict: 'throw', bufferCommands: false });

schema.index({ schoolId: 1, nameKey: 1 }, { unique: true });
schema.index({ schoolId: 1, status: 1 }, { unique: true, partialFilterExpression: { status: 'ACTIVE' } });
schema.pre('validate', function () { if (this.startDate >= this.endDateExclusive) this.invalidate('endDateExclusive', 'Session end must follow its start'); });
export const AcademicSession = mongoose.model('AcademicSession', schema);
