import { execSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';

const old = existsSync('.env') ? readFileSync('.env', 'utf8') : '';
const keep = (name) => old.match(new RegExp(`^${name}="(.*)"`, 'm'))?.[1];

const ask = createInterface({ input: process.stdin, output: process.stdout });
const dbPassword = await ask.question('MySQL ka root password likhein aur Enter dabayein: ');
ask.close();

const ownerPassword = keep('OWNER_PASSWORD') ?? randomBytes(9).toString('base64url');
writeFileSync('.env', [
  `DATABASE_URL="mysql://root:${encodeURIComponent(dbPassword)}@localhost:3306/swad_ambarsar"`,
  `JWT_SECRET="${keep('JWT_SECRET') ?? randomBytes(48).toString('hex')}"`,
  'OWNER_USERNAME="owner"',
  `OWNER_PASSWORD="${ownerPassword}"`,
  'PORT="4000"',
  '',
].join('\n'));

const steps = ['npm install', 'npx prisma migrate dev --name init', 'npm run seed', 'npm run build'];
for (const step of steps) {
  console.log(`\n>>> ${step}`);
  try {
    execSync(step, { stdio: 'inherit' });
  } catch {
    console.error(`\nYeh kadam nahi chala: ${step}`);
    process.exit(1);
  }
}
writeFileSync('.setup-done', new Date().toISOString());
console.log(`\nSETUP HO GAYA\nUsername: owner\nPassword: ${ownerPassword}\nIse likh lein.\n`);
