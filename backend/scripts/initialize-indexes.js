import mongoose from 'mongoose';
import { indexPlan } from '../src/config/indexPlan.js';

// Offline plan by default. Applying requires an explicit environment and exact target.
const args = process.argv.slice(2);
if (args.length === 0) {
  console.log(JSON.stringify(indexPlan(), null, 2));
} else {
  const [mode, environment, target] = args;
  if (args.length !== 3 || mode !== '--apply' || !['development', 'test'].includes(environment) || !target || !/^[a-zA-Z0-9_-]+$/.test(target) || process.env.APP_ENV !== environment || (environment === 'test' && !target.endsWith('_test')) || !process.env.MONGODB_URI) {
    console.error('Refusing: supply --apply development|test <exact-database-name>, matching APP_ENV and MONGODB_URI; test targets must end in _test.');
    process.exitCode = 1;
  } else {
    try {
      await mongoose.connect(process.env.MONGODB_URI, { autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 5000 });
      if (mongoose.connection.name !== target) throw new Error('Target database mismatch');
      const db = mongoose.connection.db;
      const plan = indexPlan();
      console.log(JSON.stringify({ environment, target, plan }, null, 2));
      // MongoDB createIndex is idempotent for matching definitions, and fails on conflicts.
      // Never synchronize or remove indexes. Existing-data conflicts must be reviewed.
      for (const entry of plan) await db.collection(entry.collection).createIndex(entry.key, entry.options);
      console.log('Index creation completed; verify definitions before use.');
    } catch {
      console.error('Index initialization failed; some earlier indexes may have been created. Inspect before retrying.');
      process.exitCode = 1;
    } finally { await mongoose.disconnect(); }
  }
}
