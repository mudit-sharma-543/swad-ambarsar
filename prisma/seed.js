import 'dotenv/config';
import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();
const { OWNER_USERNAME, OWNER_PASSWORD } = process.env;
if (!OWNER_USERNAME || !OWNER_PASSWORD || OWNER_PASSWORD.length < 10) {
  throw new Error('Set OWNER_USERNAME and OWNER_PASSWORD (10+ characters) in .env');
}

await db.user.upsert({
  where: { username: OWNER_USERNAME },
  update: {},
  create: {
    name: 'Owner',
    username: OWNER_USERNAME,
    role: 'OWNER',
    passwordHash: await bcrypt.hash(OWNER_PASSWORD, 12),
  },
});

const units = [['Kilogram', true], ['Gram', true], ['Piece', false], ['Packet', false], ['Box', false]];
for (const [name, allowsDecimal] of units) {
  await db.unit.upsert({ where: { name }, update: {}, create: { name, allowsDecimal } });
}
await db.$disconnect();
console.log('Owner account and units are ready.');
