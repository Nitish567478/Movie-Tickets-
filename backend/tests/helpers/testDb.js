import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

let replSet;

export async function connectTestDb() {
  if (mongoose.connection.readyState === 1) {
    return;
  }

  let uri = process.env.MONGODB_TEST_URI;
  if (!uri) {
    replSet = await MongoMemoryReplSet.create({
      binary: { version: '8.0.4' },
      replSet: { count: 1 },
    });
    uri = replSet.getUri();
  }

  await mongoose.connect(uri);
  await Promise.all(
    Object.values(mongoose.connection.models).map((model) => model.init())
  );
}

export async function clearTestDb() {
  if (mongoose.connection.readyState !== 1) {
    return;
  }
  const collections = Object.values(mongoose.connection.collections);
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
}

export async function disconnectTestDb() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (replSet) {
    await replSet.stop();
    replSet = null;
  }
}
