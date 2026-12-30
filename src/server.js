import 'dotenv/config';
import { randomInt } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcrypt';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import business from './business.js';
import { db, AppError, businessToday, requireLogin, requireOwner } from './lib.js';
import { getSettings } from './sales.js';
import { changeStock, sellableQty } from './stock.js';

if ((process.env.JWT_SECRET ?? '').length < 32) throw new Error('JWT_SECRET must be 32+ characters');

const app = express();
app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } } }));
app.use(express.json({ limit: '2mb' }));

const id = z.coerce.number().int().positive();
const money = z.coerce.number().min(0).max(9999999999).multipleOf(0.01);
const quantity = z.coerce.number().positive().max(9999999);
const date = z.string().date().transform((d) => new Date(`${d}T00:00:00.000Z`));
const text = (max) => z.string().trim().min(1).max(max);

app.get('/api/health', (req, res) => res.json({ ok: true }));

app.post('/api/login', rateLimit({ windowMs: 15 * 60 * 1000, limit: 20 }), async (req, res) => {
  const body = z.object({ username: text(50), password: z.string().min(1).max(72) }).parse(req.body);
  const user = await db.user.findUnique({ where: { username: body.username } });
  const ok = user?.active && (await bcrypt.compare(body.password, user.passwordHash));
  if (!ok) throw new AppError(401, 'Wrong username or password.');
  const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: '12h' });
  res.json({ token, name: user.name, role: user.role });
});

app.use('/api', requireLogin);

// ---------- Labour and owner ----------

// Scan either a product barcode or an individual batch barcode
app.get('/api/scan/:barcode', async (req, res) => {
  const barcode = req.params.barcode;

  // First check whether this is a batch barcode
  const batch = await db.inventoryBatch.findUnique({
    where: { barcode },
    include: {
      product: {
        include: {
          category: true,
          unit: true,
        },
      },
    },
  });

  if (batch) {
    const p = batch.product;

    if (p.status !== 'ACTIVE') {
      throw new AppError(404, 'Product not found. Please scan again.');
    }

    // Prices are deliberately not returned
    res.json({
      id: p.id,
      batchId: batch.id,
      batchNumber: batch.batchNumber,
      barcode: batch.barcode,
      name: p.name,
      category: p.category.name,
      unit: p.unit.name,
      availableQuantity: sellableQty([batch]),
    });

    return;
  }

  // If no batch matches, check the existing product barcode
  const p = await db.product.findUnique({
    where: { barcode },
    include: {
      category: true,
      unit: true,
      batches: { where: { qtyRemaining: { gt: 0 } } },
    },
  });

  if (!p || p.status !== 'ACTIVE') {
    throw new AppError(404, 'Product not found. Please scan again.');
  }

  // Prices are deliberately not returned
  res.json({
    id: p.id,
    name: p.name,
    category: p.category.name,
    unit: p.unit.name,
    availableQuantity: sellableQty(p.batches),
  });
});

app.post('/api/stock', async (req, res) => {
  const body = z.object({
    requestId: z.string().uuid(),
    productId: id,
    batchId: id.optional(),
    type: z.enum(['STOCK_IN', 'STOCK_OUT']),
    quantity,
  }).parse(req.body);

  if (req.user.role === 'OWNER' && body.type === 'STOCK_IN') {
    throw new AppError(400, 'Please add stock from the owner panel.');
  }

  const { cost, ...result } = await changeStock(body, req.user);
  res.status(201).json(result);
});

// ---------- Owner only ----------
const owner = express.Router();
app.use('/api/owner', requireOwner, owner);

owner.get('/units', async (req, res) => res.json(await db.unit.findMany()));

owner.post('/units', async (req, res) => {
  const data = z.object({ name: text(30), allowsDecimal: z.boolean() }).parse(req.body);
  res.status(201).json(await db.unit.create({ data }));
});

owner.get('/categories', async (req, res) =>
  res.json(await db.category.findMany({ where: { archived: false }, orderBy: { name: 'asc' } })));

owner.post('/categories', async (req, res) => {
  const data = z.object({ name: text(100), parentId: id.nullish() }).parse(req.body);
  res.status(201).json(await db.category.create({ data }));
});

owner.patch('/categories/:id', async (req, res) => {
  const categoryId = id.parse(req.params.id);
  const data = z.object({ name: text(100).optional(), archived: z.boolean().optional() }).parse(req.body);

  if (data.archived) {
    const [products, children] = await Promise.all([
      db.product.count({ where: { categoryId, status: 'ACTIVE' } }),
      db.category.count({ where: { parentId: categoryId, archived: false } }),
    ]);

    if (products || children) {
      throw new AppError(409, 'Move or archive the products and subcategories inside it first.');
    }
  }

  res.json(await db.category.update({ where: { id: categoryId }, data }));
});

// Permanently delete an empty category
owner.delete('/categories/:id', async (req, res) => {
  const categoryId = id.parse(req.params.id);

  const [products, children] = await Promise.all([
    db.product.count({ where: { categoryId } }),
    db.category.count({ where: { parentId: categoryId } }),
  ]);

  if (products) {
    throw new AppError(409, 'Cannot delete category because it contains products.');
  }

  if (children) {
    throw new AppError(409, 'Delete its subcategories first.');
  }

  await db.category.delete({
    where: { id: categoryId },
  });

  res.json({ message: 'Category deleted successfully.' });
});

const productFields = z.object({
  name: text(150),
  sku: text(40).optional(),
  barcode: text(40).optional(),
  description: z.string().max(500).optional(),
  hsnCode: z.string().regex(/^\d{4,8}$/).optional(),
  categoryId: id,
  unitId: id,
  purchasePrice: money,
  sellingPrice: money,
  gstRate: z.coerce.number().min(0).max(100),
  minStock: z.coerce.number().min(0),
  tracksExpiry: z.boolean(),
});

owner.get('/products', async (req, res) => {
  const q = z.object({
    search: z.string().max(100).default(''),
    page: id.default(1),
    categoryId: id.optional(),
  }).parse(req.query);

  const where = {
    status: 'ACTIVE',
    categoryId: q.categoryId,
    OR: [
      { name: { contains: q.search } },
      { sku: { contains: q.search } },
      { barcode: { contains: q.search } },
    ],
  };

  const [total, items] = await Promise.all([
    db.product.count({ where }),
    db.product.findMany({
      where,
      include: { category: true, unit: true },
      orderBy: { name: 'asc' },
      take: 25,
      skip: (q.page - 1) * 25,
    }),
  ]);

  res.json({ total, page: q.page, items });
});

// Get all inventory batches belonging to a product
owner.get('/products/:id/batches', async (req, res) => {
  const productId = id.parse(req.params.id);

  const product = await db.product.findUnique({
    where: { id: productId },
    include: {
      category: true,
      unit: true,
    },
  });

  if (!product) throw new AppError(404, 'Product not found.');

  const batches = await db.inventoryBatch.findMany({
    where: { productId },
    orderBy: [{ receivedAt: 'desc' }, { id: 'desc' }],
  });

  res.json({ product, batches });
});

// Get only stock added and stock sold movements for one batch
owner.get('/batches/:id/history', async (req, res) => {
  const batchId = id.parse(req.params.id);

  const batch = await db.inventoryBatch.findUnique({
    where: { id: batchId },
    include: {
      product: {
        include: { unit: true },
      },
    },
  });

  if (!batch) throw new AppError(404, 'Batch not found.');

  const movements = await db.stockMovement.findMany({
    where: {
      batchId,
      operation: {
        type: {
          in: ['OPENING', 'STOCK_IN', 'PURCHASE', 'SALE'],
        },
      },
    },
    include: {
      operation: {
        include: {
          user: { select: { name: true } },
        },
      },
    },
    orderBy: { id: 'desc' },
  });

  res.json({
    batch,
    movements: movements.map((movement) => ({
      id: movement.id,
      type: movement.operation.type === 'SALE' ? 'SALE' : 'STOCK_ADDED',
      quantity: movement.change.abs(),
      date: movement.operation.createdAt,
      user: movement.operation.user.name,
      reason: movement.operation.reason,
    })),
  });
});

owner.post('/products', async (req, res) => {
  const data = productFields.parse(req.body);
  const code = `20${String(randomInt(0, 10 ** 10)).padStart(10, '0')}`;

  res.status(201).json(await db.product.create({
    data: {
      ...data,
      sku: data.sku ?? `SA-${code}`,
      barcode: data.barcode ?? code,
    },
  }));
});

owner.patch('/products/:id', async (req, res) => {
  // Unit and barcode are fixed so old stock and printed labels stay correct
  const data = productFields.omit({ unitId: true, barcode: true }).partial()
    .extend({ status: z.enum(['ACTIVE', 'ARCHIVED']).optional() }).parse(req.body);

  res.json(await db.product.update({
    where: { id: id.parse(req.params.id) },
    data,
  }));
});

// Permanently delete a product only when it has no inventory or transaction history
owner.delete('/products/:id', async (req, res) => {
  const productId = id.parse(req.params.id);

  const product = await db.product.findUnique({
    where: { id: productId },
  });

  if (!product) {
    throw new AppError(404, 'Product not found.');
  }

  const [batches, movements, purchases, invoices, aliases] = await Promise.all([
    db.inventoryBatch.count({ where: { productId } }),
    db.stockMovement.count({ where: { productId } }),
    db.purchaseItem.count({ where: { productId } }),
    db.invoiceItem.count({ where: { productId } }),
    db.productAlias.count({ where: { productId } }),
  ]);

  if (
    batches ||
    movements ||
    purchases ||
    invoices ||
    aliases ||
    !product.stockQty.isZero()
  ) {
    throw new AppError(
      409,
      'Cannot delete this product because it has existing inventory or transaction history.'
    );
  }

  await db.product.delete({
    where: { id: productId },
  });

  res.json({ message: 'Product deleted successfully.' });
});

owner.post('/stock', async (req, res) => {
  const body = z.object({
    requestId: z.string().uuid(),
    productId: id,
    quantity,
    type: z.enum(['OPENING', 'STOCK_IN', 'STOCK_OUT', 'EXPIRED', 'DAMAGED', 'DISCARDED']),
    reason: text(200),
    remarks: z.string().max(500).optional(),
    batchId: id.optional(),
    batch: z.object({
      batchNumber: text(60).optional(),
      purchasePrice: money.optional(),
      mfgDate: date.optional(),
      expiryDate: date.optional(),
    }).optional(),
  }).parse(req.body);

  res.status(201).json(await changeStock(body, req.user));
});

owner.get('/batches/waiting', async (req, res) =>
  res.json(await db.inventoryBatch.findMany({
    where: { status: 'PENDING_CHECK' },
    include: { product: { include: { unit: true } } },
    orderBy: { id: 'asc' },
    take: 100,
  })));

owner.post('/batches/:id/confirm', async (req, res) => {
  const data = z.object({
    batchNumber: text(60).optional(),
    purchasePrice: money.optional(),
    mfgDate: date.optional(),
    expiryDate: date,
  }).parse(req.body);

  const result = await db.inventoryBatch.updateMany({
    where: { id: id.parse(req.params.id), status: 'PENDING_CHECK' },
    data: { ...data, status: 'ACTIVE' },
  });

  if (!result.count) throw new AppError(404, 'This batch is not waiting for a check.');

  res.json({ ok: true });
});

owner.get('/expiry', async (req, res) => {
  const { days } = z.object({
    days: z.coerce.number().int().min(0).max(730).default(30),
  }).parse(req.query);

  const today = businessToday();

  const batches = await db.inventoryBatch.findMany({
    where: {
      qtyRemaining: { gt: 0 },
      expiryDate: { lte: new Date(today.getTime() + days * 86400000) },
    },
    include: { product: { include: { category: true, unit: true } } },
    orderBy: { expiryDate: 'asc' },
    take: 500,
  });

  res.json(batches.map((b) => {
    const left = Math.round((b.expiryDate - today) / 86400000);

    return {
      batchId: b.id,
      productId: b.productId,
      product: b.product.name,
      category: b.product.category.name,
      batchNumber: b.batchNumber,
      quantity: b.qtyRemaining,
      unit: b.product.unit.name,
      expiryDate: b.expiryDate.toISOString().slice(0, 10),
      daysLeft: left,
      status: left < 0 ? 'EXPIRED' : left <= 7 ? 'RED' : left <= 15 ? 'ORANGE' : left <= 30 ? 'YELLOW' : 'GREEN',
      purchasePrice: b.purchasePrice,
      value: b.qtyRemaining.times(b.purchasePrice).toFixed(2),
    };
  }));
});

owner.get('/movements', async (req, res) => {
  const q = z.object({
    productId: id.optional(),
    before: id.optional(),
  }).parse(req.query);

  res.json(await db.stockMovement.findMany({
    where: {
      productId: q.productId,
      id: q.before ? { lt: q.before } : undefined,
    },
    include: {
      product: { select: { name: true } },
      batch: { select: { batchNumber: true, barcode: true } },
      operation: { include: { user: { select: { name: true } } } },
    },
    orderBy: { id: 'desc' },
    take: 50,
  }));
});

owner.get('/staff', async (req, res) => res.json(await db.user.findMany({
  where: { role: 'LABOUR' },
  orderBy: { name: 'asc' },
  select: { id: true, name: true, username: true, active: true },
})));

owner.post('/staff', async (req, res) => {
  const b = z.object({
    name: text(100),
    username: text(50),
    password: z.string().min(8).max(72),
  }).parse(req.body);

  const user = await db.user.create({
    data: {
      name: b.name,
      username: b.username,
      role: 'LABOUR',
      passwordHash: await bcrypt.hash(b.password, 12),
    },
  });

  res.status(201).json({ id: user.id, name: user.name });
});

owner.patch('/staff/:id', async (req, res) => {
  const { active } = z.object({ active: z.boolean() }).parse(req.body);

  const r = await db.user.updateMany({
    where: { id: id.parse(req.params.id), role: 'LABOUR' },
    data: { active },
  });

  if (!r.count) throw new AppError(404, 'Staff member not found.');

  res.json({ ok: true });
});

owner.post('/staff/:id/password', async (req, res) => {
  const { password } = z.object({
    password: z.string().min(8).max(72),
  }).parse(req.body);

  const r = await db.user.updateMany({
    where: { id: id.parse(req.params.id), role: 'LABOUR' },
    data: { passwordHash: await bcrypt.hash(password, 12) },
  });

  if (!r.count) throw new AppError(404, 'Staff member not found.');

  res.json({ ok: true });
});

owner.get('/dashboard', async (req, res) => {
  const today = businessToday();
  const { warnDays } = await getSettings();
  const after = (days) => new Date(today.getTime() + days * 86400000);
  const inStock = { qtyRemaining: { gt: 0 } };

  const [products, waiting, expired, within7, within30, value, lowStock] = await Promise.all([
    db.product.count({ where: { status: 'ACTIVE' } }),
    db.inventoryBatch.count({ where: { ...inStock, status: 'PENDING_CHECK' } }),
    db.inventoryBatch.count({ where: { ...inStock, expiryDate: { lt: today } } }),
    db.inventoryBatch.count({ where: { ...inStock, expiryDate: { gte: today, lte: after(7) } } }),
    db.inventoryBatch.count({ where: { ...inStock, expiryDate: { gte: today, lte: after(warnDays) } } }),
    db.$queryRaw`SELECT COALESCE(SUM(qtyRemaining * purchasePrice), 0) AS total FROM InventoryBatch`,
    db.$queryRaw`SELECT p.id, p.name, p.stockQty, p.minStock, u.name AS unit
      FROM Product p JOIN Unit u ON u.id = p.unitId
      WHERE p.status = 'ACTIVE' AND p.minStock > 0 AND p.stockQty <= p.minStock
      ORDER BY p.stockQty / p.minStock LIMIT 10`,
  ]);

  res.json({
    warnDays,
    products,
    waiting,
    expired,
    within7,
    within30,
    stockValue: value[0].total,
    lowStock,
  });
});

owner.use(business);

app.use('/api', (req, res) => res.status(404).json({ message: 'Not found.' }));

// Serve the built website from the same server
const dist = fileURLToPath(new URL('../client/dist', import.meta.url));
app.use(express.static(dist));
app.get('/{*path}', (req, res) => res.sendFile('index.html', { root: dist }));

app.use((err, req, res, next) => {
  if (err instanceof z.ZodError) {
    return res.status(400).json({
      message: 'Please check the details entered.',
      fields: err.flatten().fieldErrors,
    });
  }

  if (err instanceof AppError) return res.status(err.status).json({ message: err.message });
  if (err.code === 'P2002') return res.status(409).json({ message: 'This already exists.' });
  if (err.code === 'P2003') return res.status(400).json({ message: 'A linked record was not found.' });
  if (err.code === 'P2025') return res.status(404).json({ message: 'Record not found.' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid request.' });

  console.error(err);
  res.status(500).json({ message: 'Something went wrong. Please try again.' });
});

const port = process.env.PORT || 4000;
app.listen(port, () => console.log(`Swad Ambarsar is running: http://localhost:${port}`));