import bcrypt from 'bcrypt';

export function validatePassword(password) {
  if (typeof password !== 'string' || [...password].length < 12 || [...password].length > 64 || Buffer.byteLength(password, 'utf8') > 72) throw new Error('Invalid password length');
}
export async function hashPassword(password, rounds = 12) {
  validatePassword(password);
  if (!Number.isInteger(rounds) || rounds < 10 || rounds > 15) throw new Error('Invalid bcrypt cost');
  return bcrypt.hash(password, rounds);
}
export async function verifyPassword(password, hash) {
  if (typeof password !== 'string' || Buffer.byteLength(password, 'utf8') > 72 || typeof hash !== 'string') return false;
  try { return await bcrypt.compare(password, hash); } catch { return false; }
}
