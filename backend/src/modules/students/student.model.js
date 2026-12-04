import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, immutable: true },
  admissionId: { type: String, required: true, trim: true, maxlength: 80, immutable: true },
  admissionKey: { type: String, required: true, maxlength: 80, immutable: true },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  status: { type: String, enum: ['ACTIVE', 'INACTIVE'], required: true, default: 'ACTIVE' },
  registeredDate: { type: String, match: /^\d{4}-\d{2}-\d{2}$/ },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
}, { timestamps: true, collection: 'students', strict: 'throw', bufferCommands: false });

schema.index({ schoolId: 1, admissionKey: 1 }, { unique: true });
schema.index({ schoolId: 1, status: 1, name: 1 });
export const Student = mongoose.model('Student', schema);
