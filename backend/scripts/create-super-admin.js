import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { loadConfig } from '../src/config/env.js';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { User, normalizeEmail } from '../src/modules/users/user.model.js';
import { AuditEvent } from '../src/modules/audit/auditEvent.model.js';
import { hashPassword } from '../src/modules/auth/password.js';

function expectedTarget() {
  const [flag, environment, database] = process.argv.slice(2);
  if (flag !== '--apply' || !environment || !database || process.argv.length !== 5) throw new Error('Usage: node scripts/create-super-admin.js --apply <development|test> <database-name>');
  return { environment, database };
}

function databaseName(uri) { return new URL(uri).pathname.replace(/^\//, '').split('/')[0]; }
function readHidden(question) {
  return new Promise((resolve, reject) => {
    let value = '';
    const restore = () => { input.removeListener('data', onData); input.setRawMode(false); input.pause(); };
    const onData = (chunk) => {
      const text = chunk.toString('utf8');
      if (text === '\u0003') { restore(); reject(new Error('Cancelled')); return; }
      if (text === '\r' || text === '\n') { restore(); output.write('\n'); resolve(value); return; }
      if (text === '\u007f' || text === '\b') { value = value.slice(0, -1); return; }
      value += text;
    };
    output.write(question);
    input.setRawMode(true);
    input.resume();
    input.on('data', onData);
  });
}

try {
  if (!input.isTTY || !output.isTTY) throw new Error('Interactive terminal required');
  const target = expectedTarget();
  const config = loadConfig();
  if (!['development', 'test'].includes(target.environment) || config.APP_ENV !== target.environment || databaseName(config.MONGODB_URI) !== target.database) throw new Error('Environment or database target did not match configuration');
  const rl = createInterface({ input, output });
  const name = (await rl.question('Name: ')).trim();
  const email = (await rl.question('Email: ')).trim();
  const confirm = await rl.question('Type CREATE SUPER ADMIN to confirm: ');
  rl.close();
  if (confirm !== 'CREATE SUPER ADMIN') throw new Error('Confirmation did not match');
  const password = await readHidden('Password: ');
  const passwordHash = await hashPassword(password, config.BCRYPT_ROUNDS);
  await connectDatabase(config.MONGODB_URI);
  const indexes = await User.collection.indexes();
  if (!indexes.some((index) => JSON.stringify(index.key) === JSON.stringify({ emailKey: 1 }) && index.unique)) throw new Error('Required users email index is unavailable');
  const emailKey = normalizeEmail(email);
  if (await User.exists({ emailKey })) throw new Error('An account with that email already exists');
  const dbSession = await User.startSession();
  try {
    await dbSession.withTransaction(async () => {
      const [user] = await User.create([{ name, email, role: 'SUPER_ADMIN', schoolId: null, passwordHash, status: 'ACTIVE' }], { session: dbSession });
      await AuditEvent.create([{ schoolId: null, actorId: user._id, action: 'ACCOUNT_CREATED', entityType: 'USER', entityId: user._id }], { session: dbSession });
    });
  } finally { await dbSession.endSession(); }
  output.write('Initial Super Admin account created.\n');
  await disconnectDatabase();
} catch {
  output.write('Provisioning did not complete. Verify the authorized target, required indexes and entered values.\n');
  await disconnectDatabase().catch(() => {});
  process.exitCode = 1;
}
