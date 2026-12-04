import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  fullName: { type: String, required: true, trim: true, maxlength: 120 },
  workEmail: { type: String, required: true, trim: true, maxlength: 254 },
  institutionName: { type: String, required: true, trim: true, maxlength: 160 },
  requesterRole: { type: String, required: true, trim: true, maxlength: 120 },
  schoolSizeRange: { type: String, trim: true, maxlength: 80 },
  priorities: { type: String, trim: true, maxlength: 1000 },
  status: { type: String, enum: ['NEW', 'CONTACTED', 'CLOSED'], default: 'NEW', required: true },
  handledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  handledAt: { type: Date, default: null },
  submissionKey: { type: String, required: true, immutable: true, maxlength: 36 },
}, { timestamps: true, collection: 'demoRequests', bufferCommands: false, strict: 'throw' });

schema.index({ status: 1, createdAt: -1 });
schema.index({ submissionKey: 1 }, { unique: true, partialFilterExpression: { submissionKey: { $type: 'string' } } });

export const DemoRequest = mongoose.model('DemoRequest', schema);
