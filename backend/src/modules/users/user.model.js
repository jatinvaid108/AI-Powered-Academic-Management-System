import mongoose from 'mongoose';

export function normalizeEmail(email) { return email.trim().toLowerCase(); }
const schema = new mongoose.Schema({
  schoolId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', default: null, immutable: true },
  role: { type: String, enum: ['SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER'], required: true },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  email: { type: String, required: true, trim: true, maxlength: 254, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  emailKey: { type: String, required: true, maxlength: 254 },
  passwordHash: { type: String, select: false, match: /^\$2[aby]\$\d{2}\$.{53}$/ },
  status: { type: String, enum: ['INVITED', 'ACTIVE', 'DISABLED'], required: true },
  authVersion: { type: Number, required: true, default: 0, min: 0, validate: Number.isInteger },
  lastLoginAt: Date,
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true, collection: 'users', strict: 'throw', bufferCommands: false, toJSON: { transform: hideHash }, toObject: { transform: hideHash } });
function hideHash(_doc, ret) { delete ret.passwordHash; return ret; }
schema.pre('validate', function () {
  if (typeof this.email === 'string') this.emailKey = normalizeEmail(this.email);
  if ((this.role === 'SUPER_ADMIN') !== (this.schoolId == null)) this.invalidate('schoolId', 'Role and school membership do not match');
  if (this.status === 'ACTIVE' && !this.passwordHash && (this.isNew || this.isSelected('passwordHash'))) this.invalidate('passwordHash', 'Active accounts require a password hash');
});
schema.index({ emailKey: 1 }, { unique: true });
schema.index({ schoolId: 1, role: 1, status: 1 });
export const User = mongoose.model('User', schema);
