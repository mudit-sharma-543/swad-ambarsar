import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';

export const db = new PrismaClient();

export class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Today's date in India, as UTC midnight to match MySQL DATE columns
export function businessToday() {
  const day = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date());
  return new Date(`${day}T00:00:00.000Z`);
}

export async function requireLogin(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer /, '');
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    throw new AppError(401, 'Please log in again.');
  }
  const user = await db.user.findUnique({ where: { id: payload.id } });
  if (!user?.active) throw new AppError(401, 'This account is not active.');
  req.user = { id: user.id, name: user.name, role: user.role };
  next();
}

export const requireOwner = (req, res, next) => {
  if (req.user.role !== 'OWNER') throw new AppError(403, 'Only the owner can do this.');
  next();
};
