import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  schoolCode: { type: String, required: true, trim: true, maxlength: 80, immutable: true },
  name: { type: String, required: true, trim: true, maxlength: 160 },
  contactEmail: { type: String, trim: true, maxlength: 254 },
  contactName: { type: String, trim: true, maxlength: 120 },
  status: { type: String, enum: ['ACTIVE', 'SUSPENDED'], required: true },
  timezone: { type: String, maxlength: 100, default: 'Asia/Kolkata' },
  statusChangedAt: Date,
  statusChangedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true, collection: 'schools', strict: 'throw', bufferCommands: false });
schema.index({ schoolCode: 1 }, { unique: true });
schema.index({ status: 1 });
export const School = mongoose.model('School', schema);
