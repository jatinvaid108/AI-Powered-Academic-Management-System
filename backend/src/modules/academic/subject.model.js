import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, immutable: true },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  nameKey: { type: String, required: true, immutable: true, maxlength: 100 },
  code: { type: String, trim: true, maxlength: 40 },
  codeKey: { type: String, maxlength: 40 },
  status: { type: String, enum: ['ACTIVE', 'ARCHIVED'], required: true, default: 'ACTIVE' },
}, { timestamps: true, collection: 'subjects', strict: 'throw', bufferCommands: false });

schema.index({ schoolId: 1, nameKey: 1 }, { unique: true });
schema.index({ schoolId: 1, codeKey: 1 }, { unique: true, partialFilterExpression: { codeKey: { $type: 'string' } } });
export const Subject = mongoose.model('Subject', schema);
