const { resolve } = require('node:path');
const { config } = require('dotenv');
const { hash, verify, argon2id } = require('argon2');
const { PrismaClient } = require('../src/generated/prisma');

config({ path: resolve(__dirname, '../../../.env') });

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Local test-account seeding is disabled in production.');
  }
  const databaseUrl = new URL(process.env.DATABASE_URL ?? '');
  if (!['localhost', '127.0.0.1', '::1'].includes(databaseUrl.hostname)) {
    throw new Error('Local test-account seeding requires a loopback PostgreSQL host.');
  }

  const accounts = [
    {
      label: 'admin',
      email: process.env.LOGIN_ADMIN_MAIL,
      password: process.env.LOGIN_ADMIN_PASSWORD,
    },
    {
      label: 'user',
      email: process.env.LOGIN_USER_MAIL,
      password: process.env.LOGIN_TEST_PASSWORD,
    },
  ].map(({ label, email, password }) => ({ label, email: email?.trim().toLowerCase(), password }));

  if (
    accounts.some(
      ({ email, password }) =>
        !email ||
        !/^\S+@\S+\.\S+$/.test(email) ||
        !password ||
        password.length < 8 ||
        password.length > 128,
    )
  ) {
    throw new Error(
      'Both .env mail/password pairs must be valid; local test passwords must be 8–128 characters.',
    );
  }
  if (accounts[0].email === accounts[1].email) {
    throw new Error('Admin and user test emails must be different.');
  }
  if (accounts.some(({ password }) => password.length < 12)) {
    console.warn('Local-only test passwords are below the public 12-character registration minimum. Do not reuse them outside this development database.');
  }

  const prisma = new PrismaClient();
  try {
    for (const account of accounts) {
      const existing = await prisma.user.findUnique({ where: { email: account.email } });
      if (existing) {
        if (!(await verify(existing.passwordHash, account.password))) {
          throw new Error(
            `${account.label} account exists but its password differs from .env; no changes made to it.`,
          );
        }
        console.log(`${account.label}: existing account and password match; unchanged`);
        continue;
      }
      await prisma.user.create({
        data: {
          email: account.email,
          fullName: account.label === 'admin' ? 'Local Test Admin' : 'Local Test User',
          passwordHash: await hash(account.password, {
            type: argon2id,
            memoryCost: 19_456,
            timeCost: 2,
            parallelism: 1,
          }),
          emailVerifiedAt: new Date(),
        },
      });
      console.log(`${account.label}: local verified test account created`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
