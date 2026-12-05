import mongoose from 'mongoose';

export async function connectDatabase(uri) {
  await mongoose.connect(uri, { maxPoolSize: 10, serverSelectionTimeoutMS: 5000, autoIndex: false, autoCreate: false });
}

export function databaseReady() {
  return mongoose.connection.readyState === 1;
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
}
