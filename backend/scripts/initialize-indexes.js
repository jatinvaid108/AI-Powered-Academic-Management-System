import mongoose from 'mongoose';
import { indexPlan } from '../src/config/indexPlan.js';

// Offline plan by default. Applying requires an explicit environment and exact target.
const args = process.argv.slice(2);
if (args.length === 0) {
  console.log(JSON.stringify(indexPlan(), null, 2));
} else {
  const [mode, ...parameters] = args;
  const environment = parameters[0];
  const target = mode === '--inspect' ? parameters[0] : parameters[1];
  const confirmation = parameters[2];
  const targetIsValid = target && /^[a-zA-Z0-9_-]+$/.test(target);
  const inspectMode = mode === '--inspect' && parameters.length === 1 && targetIsValid && process.env.APP_ENV === 'demo';
  const developmentApply = mode === '--apply' && args.length === 3 && ['development', 'test'].includes(environment) && process.env.APP_ENV === environment && targetIsValid && (environment !== 'test' || target.endsWith('_test'));
  const productionApply = mode === '--apply-production' && args.length === 4 && environment === 'demo' && process.env.APP_ENV === 'demo' && process.env.NODE_ENV === 'production' && targetIsValid && confirmation === target && process.env.CONFIRM_INDEX_TARGET === target;
  if ((!inspectMode && !developmentApply && !productionApply) || !process.env.MONGODB_URI) {
    console.error('Refusing: inspect requires --inspect <exact-database-name> with APP_ENV=demo. Development/test apply requires --apply <environment> <database> with matching APP_ENV; test databases must end in _test. Production apply requires --apply-production demo <database> <same-database-confirmation>, NODE_ENV=production, APP_ENV=demo and CONFIRM_INDEX_TARGET=<database>. MONGODB_URI is required.');
    process.exitCode = 1;
  } else {
    try {
      await mongoose.connect(process.env.MONGODB_URI, { autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 5000 });
      if (mongoose.connection.name !== target) throw new Error('Target database mismatch');
      const db = mongoose.connection.db;
      const plan = indexPlan();
      if (inspectMode) {
        const existing = [];
        for (const entry of plan) {
          const indexes = await db.collection(entry.collection).listIndexes().toArray().catch((error) => error.codeName === 'NamespaceNotFound' ? [] : Promise.reject(error));
          existing.push({ collection: entry.collection, indexes });
        }
        console.log(JSON.stringify({ mode: 'inspect', target, expected: plan, existing }, null, 2));
      } else {
        console.log(JSON.stringify({ environment, target, plan }, null, 2));
        // createIndex is idempotent for matching definitions and fails on conflicts.
        // Never synchronize or remove indexes; inspect duplicate-data conflicts first.
        for (const entry of plan) await db.collection(entry.collection).createIndex(entry.key, entry.options);
        console.log('Index creation completed; verify definitions and application behavior.');
      }
    } catch {
      console.error('Index operation failed; no indexes were removed and earlier indexes in this run may already exist. Inspect before retrying.');
      process.exitCode = 1;
    } finally { await mongoose.disconnect(); }
  }
}
