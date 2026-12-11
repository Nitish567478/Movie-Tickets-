import 'dotenv/config';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDatabase } from '../config/database.js';
import userRepository from '../repositories/userRepository.js';

const PLACEHOLDER_PASSWORD = 'replace_with_a_secure_local_password';
const SALT_ROUNDS = 10;

export async function seedAdminAccount(env = process.env, repo = userRepository) {
  const name = env.ADMIN_NAME?.trim();
  const email = env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = env.ADMIN_PASSWORD;

  if (!name || !email || !password) {
    throw new Error(
      'Missing required environment variables: ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD must be set'
    );
  }

  if (password === PLACEHOLDER_PASSWORD || password.length < 8) {
    throw new Error(
      'ADMIN_PASSWORD must be a secure non-placeholder password of at least 8 characters'
    );
  }

  const existing = await repo.findByEmail(email);
  if (existing) {
    if (existing.role !== 'admin') {
      throw new Error(
        `User with ADMIN_EMAIL (${email}) already exists with role '${existing.role}'`
      );
    }
    return { created: false, user: existing };
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const createdUser = await repo.create({
    name,
    email,
    passwordHash,
    role: 'admin',
  });

  return { created: true, user: createdUser };
}

async function runCli() {
  await connectDatabase();
  try {
    const result = await seedAdminAccount(process.env, userRepository);
    if (result.created) {
      console.log(`Admin account created for ${result.user.email}`);
    } else {
      console.log(`Admin account already exists for ${result.user.email}`);
    }
  } finally {
    await mongoose.disconnect();
  }
}

const isMainModule =
  process.argv[1] &&
  pathToFileURL(resolve(process.argv[1])).href === import.meta.url;

if (isMainModule) {
  runCli().catch((err) => {
    console.error('Admin seed failed:', err.message);
    process.exit(1);
  });
}
