import { randomUUID } from 'node:crypto';
import express from 'express';
import { z } from 'zod';
import { AppError, businessToday, db } from './lib.js';
import { applyStock } from './stock.js';
import {
  createInvoice,
  creditInvoice,
  D,
  getSettings,
  priceBill,
  r2,
  sum,
} from './sales.js';

export const states = {
  '01': 'Jammu and Kashmir',
  '02': 'Himachal Pradesh',
  '03': 'Punjab',
  '04': 'Chandigarh',
  '05': 'Uttarakhand',
  '06': 'Haryana',
  '07': 'Delhi',
  '08': 'Rajasthan',
  '09': 'Uttar Pradesh',
  10: 'Bihar',
  11: 'Sikkim',
  12: 'Arunachal Pradesh',
  13: 'Nagaland',
  14: 'Manipur',
  15: 'Mizoram',
  16: 'Tripura',
  17: 'Meghalaya',
  18: 'Assam',
  19: 'West Bengal',
  20: 'Jharkhand',
  21: 'Odisha',
  22: 'Chhattisgarh',
  23: 'Madhya Pradesh',
  24: 'Gujarat',
  26: 'Dadra and Nagar Haveli and Daman and Diu',
  27: 'Maharashtra',
  29: 'Karnataka',
  30: 'Goa',
  31: 'Lakshadweep',
  32: 'Kerala',
  33: 'Tamil Nadu',
  34: 'Puducherry',
  35: 'Andaman and Nicobar Islands',
  36: 'Telangana',
  37: 'Andhra Pradesh',
  38: 'Ladakh',
};

const stateFromName = (name) =>
  Object.entries(states).find(
    ([, n]) => n.toLowerCase() === name.trim().toLowerCase()
  )?.[0];

const router = express.Router();
export default router;

const id = z.coerce.number().int().positive();
const money = z.coerce.number().min(0).max(9999999999).multipleOf(0.01);
const quantity = z.coerce.number().positive().max(9999999);
const date = z.string().date().transform(
  (d) => new Date(`${d}T00:00:00.000Z`)
);
const text = (max) => z.string().trim().min(1).max(max);
const optional = (max) => z.string().trim().max(max).optional();
const gstin = z.string().trim().toUpperCase().regex(
  /^\d{2}[A-Z0-9]{13}$/,
  'Check the GSTIN'
);
const stateCode = z.string().refine((c) => c in states);
const method = z.enum(['CASH', 'UPI', 'CARD', 'BANK', 'COD']);
const discountType = z.enum(['PERCENT', 'AMOUNT']).default('AMOUNT');
const paging = {
  page: id.default(1),
  search: z.string().trim().max(100).default(''),
};
const at = (page) => ({
  take: 50,
  skip: (page - 1) * 50,
});
const run = (work) =>
  db.$transaction(work, {
    isolationLevel: 'ReadCommitted',
    timeout: 20000,
  });

// ---------- Settings ----------

router.get('/settings', async (req, res) =>
  res.json({ ...(await getSettings()), states })
);

router.put('/settings', async (req, res) => {
  const value = z.object({
    name: text(150),
    address: text(500),
    phone: z.string().trim().max(15),
    gstin: z.union([z.literal(''), gstin]),
    stateCode,
    courier: text(60),
    trackingPrefix: z.string().trim().max(20),
    warnDays: z.coerce.number().int().min(1).max(365),
    invoiceNote: z.string().trim().max(300),
  }).parse(req.body);

  if (value.gstin && value.gstin.slice(0, 2) !== value.stateCode) {
    throw new AppError(400, 'The GSTIN does not match the state.');
  }

  await db.setting.upsert({
    where: { id: 1 },
    update: { value },
    create: { id: 1, value },
  });

  res.json({ ok: true });
});

router.get('/storage', async (req, res) => {
  const [row] = await db.$queryRaw`
    SELECT ROUND(SUM(data_length + index_length) / 1048576, 1) AS mb
    FROM information_schema.tables
    WHERE table_schema = DATABASE()
  `;

  res.json({
    mb: Number(row.mb ?? 0),
    limitMb: 3072,
  });
});

// ---------- Customers, suppliers and ledgers ----------

const partyFields = z.object({
  name: text(150),
  phone: optional(15),
  address: optional(500),
  gstin: gstin.optional(),
  stateCode: stateCode.optional(),
});

const withState = (p) => ({
  ...p,
  ...(p.gstin ? { stateCode: p.gstin.slice(0, 2) } : {}),
});

router.get('/parties', async (req, res) => {
  const q = z.object({
    ...paging,
    type: z.enum(['CUSTOMER', 'SUPPLIER']),
  }).parse(req.query);

  const where = {
    type: q.type,
    OR: [
      { name: { contains: q.search } },
      { phone: { contains: q.search } },
    ],
  };

  if (!q.search) delete where.OR;

  const [total, items] = await Promise.all([
    db.party.count({ where }),
    db.party.findMany({
      where,
      orderBy: { name: 'asc' },
      ...at(q.page),
    }),
  ]);

  const sums = await db.ledgerEntry.groupBy({
    by: ['partyId'],
    where: { partyId: { in: items.map((p) => p.id) } },
    _sum: { debit: true, credit: true },
  });

  const balances = new Map(
    sums.map((s) => [
      s.partyId,
      s._sum.debit.minus(s._sum.credit),
    ])
  );

  res.json({
    total,
    items: items.map((p) => ({
      ...p,
      balance: balances.get(p.id) ?? 0,
    })),
  });
});

router.post('/parties', async (req, res) => {
  const { opening, type, ...fields } = partyFields.extend({
    type: z.enum(['CUSTOMER', 'SUPPLIER']),
    opening: money.default(0),
  }).parse(req.body);

  const party = await run(async (tx) => {
    const created = await tx.party.create({
      data: { ...withState(fields), type },
    });

    if (opening > 0) {
      await tx.ledgerEntry.create({
        data: {
          partyId: created.id,
          date: businessToday(),
          kind: 'OPENING',
          [type === 'CUSTOMER' ? 'debit' : 'credit']: opening,
          userId: req.user.id,
        },
      });
    }

    return created;
  });

  res.status(201).json(party);
});

router.patch('/parties/:id', async (req, res) => {
  const data = withState(partyFields.partial().parse(req.body));

  res.json(await db.party.update({
    where: { id: id.parse(req.params.id) },
    data,
  }));
});

router.get('/parties/:id/statement', async (req, res) => {
  const partyId = id.parse(req.params.id);
  const { from, to } = z.object({ from: date, to: date }).parse(req.query);

  const [party, before, entries] = await Promise.all([
    db.party.findUniqueOrThrow({ where: { id: partyId } }),
    db.ledgerEntry.aggregate({
      where: { partyId, date: { lt: from } },
      _sum: { debit: true, credit: true },
    }),
    db.ledgerEntry.findMany({
      where: { partyId, date: { gte: from, lte: to } },
      orderBy: [{ date: 'asc' }, { id: 'asc' }],
    }),
  ]);

  const opening = D(before._sum.debit ?? 0)
    .minus(before._sum.credit ?? 0);

  let balance = opening;

  const rows = entries.map((e) => {
    balance = balance.plus(e.debit).minus(e.credit);
    return { ...e, balance };
  });

  res.json({ party, opening, rows, closing: balance });
});

router.post('/parties/:id/entries', async (req, res) => {
  const partyId = id.parse(req.params.id);

  const b = z.object({
    requestId: z.string().uuid(),
    kind: z.enum(['PAYMENT', 'ADJUSTMENT']),
    amount: money.refine((n) => n > 0),
    side: z.enum(['debit', 'credit']).optional(),
    date,
    method: method.optional(),
    note: optional(300),
  }).parse(req.body);

  const party = await db.party.findUniqueOrThrow({
    where: { id: partyId },
  });

  if (b.kind === 'ADJUSTMENT' && (!b.side || !b.note)) {
    throw new AppError(400, 'Choose the type and write a reason.');
  }

  const side = b.kind === 'PAYMENT'
    ? (party.type === 'CUSTOMER' ? 'credit' : 'debit')
    : b.side;

  res.status(201).json(await db.ledgerEntry.create({
    data: {
      requestId: b.requestId,
      partyId,
      kind: b.kind,
      date: b.date,
      method: b.method,
      note: b.note,
      [side]: b.amount,
      userId: req.user.id,
    },
  }));
});

// ---------- Purchases (prices are before GST) ----------

router.get('/purchases', async (req, res) => {
  const q = z.object(paging).parse(req.query);

  const where = {
    OR: [
      { invoiceNumber: { contains: q.search } },
      { supplier: { name: { contains: q.search } } },
    ],
  };

  const [total, items] = await Promise.all([
    db.purchase.count({ where }),
    db.purchase.findMany({
      where,
      include: { supplier: true, items: true },
      orderBy: { id: 'desc' },
      ...at(q.page),
    }),
  ]);

  res.json({ total, items });
});

router.post('/purchases', async (req, res) => {
  const b = z.object({
    supplierId: id,
    invoiceNumber: text(60),
    date,
    paid: money.default(0),
    method: method.default('CASH'),
    remarks: optional(500),
    items: z.array(z.object({
      productId: id,
      quantity,
      price: money,
      gstRate: z.coerce.number().min(0).max(100),
      batchNumber: optional(60),
      mfgDate: date.optional(),
      expiryDate: date.optional(),
      waitingBatchId: id.optional(),
    })).min(1).max(100),
  }).parse(req.body);

  const purchase = await run(async (tx) => {
    const supplier = await tx.party.findFirst({
      where: {
        id: b.supplierId,
        type: 'SUPPLIER',
      },
    });

    if (!supplier) {
      throw new AppError(404, 'Supplier not found.');
    }

    const lines = [];

    for (const item of [...b.items].sort(
      (x, y) => x.productId - y.productId
    )) {
      const product = await tx.product.findUnique({
        where: { id: item.productId },
      });

      if (!product) {
        throw new AppError(404, 'Product not found.');
      }

      const details = {
        purchasePrice: item.price,
        mfgDate: item.mfgDate,
        expiryDate: item.expiryDate,
        ...(item.batchNumber
          ? { batchNumber: item.batchNumber }
          : {}),
      };

      let batchId = item.waitingBatchId;

      if (batchId) {
        if (product.tracksExpiry && !item.expiryDate) {
          throw new AppError(
            400,
            `Enter the expiry date of ${product.name}.`
          );
        }

        const linked = await tx.inventoryBatch.updateMany({
          where: {
            id: batchId,
            productId: item.productId,
            status: 'PENDING_CHECK',
            qtyReceived: item.quantity,
          },
          data: {
            ...details,
            status: 'ACTIVE',
          },
        });

        if (!linked.count) {
          throw new AppError(
            409,
            `The scanned stock of ${product.name} has changed. Please choose it again.`
          );
        }
      } else {
        const added = await applyStock(tx, {
          productId: item.productId,
          type: 'PURCHASE',
          quantity: item.quantity,
          requestId: randomUUID(),
          reason: `Purchase ${b.invoiceNumber}`,
          batch: details,
        }, req.user);

        batchId = added.batchId;
      }

      await tx.product.update({
        where: { id: product.id },
        data: { purchasePrice: item.price },
      });

      const taxable = r2(D(item.quantity).times(item.price));
      const tax = r2(taxable.times(item.gstRate).div(100));

      lines.push({
        taxable,
        tax,
        row: {
          productId: product.id,
          batchId,
          name: product.name,
          quantity: item.quantity,
          price: item.price,
          gstRate: item.gstRate,
          total: taxable.plus(tax),
        },
      });
    }

    const taxable = sum(lines, 'taxable');
    const tax = sum(lines, 'tax');
    const total = taxable.plus(tax);

    if (total.lt(b.paid)) {
      throw new AppError(400, 'Amount paid is more than the total.');
    }

    const created = await tx.purchase.create({
      data: {
        supplierId: supplier.id,
        invoiceNumber: b.invoiceNumber,
        date: b.date,
        taxable,
        tax,
        total,
        paid: b.paid,
        remarks: b.remarks,
        items: {
          create: lines.map((l) => l.row),
        },
      },
    });

    const base = {
      partyId: supplier.id,
      date: b.date,
      reference: b.invoiceNumber,
      userId: req.user.id,
    };

    await tx.ledgerEntry.create({
      data: {
        ...base,
        kind: 'PURCHASE',
        credit: total,
      },
    });

    if (b.paid > 0) {
      await tx.ledgerEntry.create({
        data: {
          ...base,
          kind: 'PAYMENT',
          debit: b.paid,
          method: b.method,
        },
      });
    }

    return created;
  });

  res.status(201).json(purchase);
});

router.post('/purchases/:id/cancel', async (req, res) => {
  const purchaseId = id.parse(req.params.id);

  await run(async (tx) => {
    await tx.$queryRaw`
      SELECT id FROM Purchase
      WHERE id = ${purchaseId}
      FOR UPDATE
    `;

    const p = await tx.purchase.findUnique({
      where: { id: purchaseId },
      include: {
        items: {
          orderBy: { productId: 'asc' },
        },
      },
    });

    if (!p || p.cancelled) {
      throw new AppError(409, 'This purchase is already cancelled.');
    }

    for (const item of p.items) {
      await applyStock(tx, {
        productId: item.productId,
        batchId: item.batchId,
        type: 'PURCHASE_RETURN',
        quantity: item.quantity,
        requestId: `P${item.id}`,
        reason: `Purchase ${p.invoiceNumber} cancelled`,
      }, req.user);
    }

    await tx.ledgerEntry.create({
      data: {
        partyId: p.supplierId,
        date: businessToday(),
        kind: 'PURCHASE_CANCEL',
        debit: p.total,
        reference: p.invoiceNumber,
        userId: req.user.id,
      },
    });

    await tx.purchase.update({
      where: { id: p.id },
      data: {
        cancelled: true,
        invoiceNumber: `${p.invoiceNumber} (cancelled ${p.id})`,
      },
    });
  });

  res.json({ ok: true });
});

// ---------- Bills ----------

// batchId is accepted as optional or null.
// A supplied batchId is used for exact batch stock deduction.
// A null batchId retains the normal FEFO behaviour.
const billFields = z.object({
  type: z.enum(['GST', 'NON_GST']),
  customerId: id.optional(),
  discountType,
  discount: money.default(0),
  items: z.array(z.object({
    productId: id,
    batchId: id.nullish(),
    quantity,
    rate: money,
    discountType,
    discount: money.default(0),
  })).min(1).max(100),
});

router.post('/invoices/preview', async (req, res) => {
  const b = billFields.parse(req.body);

  const settings = await getSettings();

  const customer = b.customerId
    ? await db.party.findUnique({
        where: { id: b.customerId },
      })
    : null;

  res.json(await priceBill(
    db,
    b,
    (customer?.stateCode ?? settings.stateCode) !== settings.stateCode
  ));
});

router.post('/invoices', async (req, res) => {
  const b = billFields.extend({
    requestId: z.string().uuid(),
    draft: z.boolean().default(false),
    draftId: id.optional(),
    customerName: optional(150),
    received: money.default(0),
    paymentMethod: method.default('CASH'),
  }).parse(req.body);

  const existing = await db.invoice.findUnique({
    where: { requestId: b.requestId },
    include: {
      items: true,
      creditNotes: true,
    },
  });

  res.status(201).json(
    existing ?? await run((tx) => createInvoice(tx, b, req.user))
  );
});

router.get('/invoices', async (req, res) => {
  const q = z.object({
    ...paging,
    status: z.enum(['DRAFT', 'FINAL', 'CANCELLED']).optional(),
  }).parse(req.query);

  const where = { status: q.status };

  if (q.search) {
    where.OR = ['number', 'customerName', 'customerPhone'].map(
      (k) => ({ [k]: { contains: q.search } })
    );
  }

  const [total, items] = await Promise.all([
    db.invoice.count({ where }),
    db.invoice.findMany({
      where,
      orderBy: { id: 'desc' },
      ...at(q.page),
    }),
  ]);

  res.json({ total, items });
});

// Include the batch relation so the frontend can display batch details.
router.get('/invoices/:id', async (req, res) =>
  res.json(await db.invoice.findUniqueOrThrow({
    where: { id: id.parse(req.params.id) },
    include: {
      items: {
        include: {
          batch: true,
        },
      },
      creditNotes: true,
      customer: true,
    },
  }))
);

router.delete('/invoices/:id', async (req, res) => {
  const r = await db.invoice.deleteMany({
    where: {
      id: id.parse(req.params.id),
      status: 'DRAFT',
    },
  });

  if (!r.count) {
    throw new AppError(409, 'Only drafts can be deleted.');
  }

  res.json({ ok: true });
});

router.post('/invoices/:id/return', async (req, res) => {
  const b = z.object({
    cancel: z.boolean().default(false),
    reason: text(200),
    refund: money.optional(),
    items: z.array(z.object({
      itemId: id,
      quantity: z.coerce.number().min(0),
    })).optional(),
  }).parse(req.body);

  res.status(201).json(
    await run((tx) =>
      creditInvoice(tx, id.parse(req.params.id), b, req.user)
    )
  );
});

// ---------- Deliveries ----------

const deliveryStatus = z.enum([
  'PENDING',
  'READY',
  'DISPATCHED',
  'IN_TRANSIT',
  'DELIVERED',
  'DELAYED',
  'RETURNED',
  'CANCELLED',
]);

const deliveryFields = z.object({
  customerName: text(150),
  phone: optional(15),
  address: text(500),
  orderRef: optional(80),
  courier: text(60),
  trackingNumber: text(60).optional(),
  dispatchDate: date.optional(),
  expectedDate: date.optional(),
  status: deliveryStatus,
  remarks: optional(500),
});

router.get('/deliveries', async (req, res) => {
  const q = z.object({
    ...paging,
    status: deliveryStatus.optional(),
    dispatchDate: date.optional(),
  }).parse(req.query);

  const where = {
    status: q.status,
    dispatchDate: q.dispatchDate,
  };

  if (q.search) {
    where.OR = [
      'trackingNumber',
      'customerName',
      'phone',
      'orderRef',
    ].map((k) => ({ [k]: { contains: q.search } }));
  }

  const [total, items, counts] = await Promise.all([
    db.delivery.count({ where }),
    db.delivery.findMany({
      where,
      orderBy: { id: 'desc' },
      ...at(q.page),
    }),
    db.delivery.groupBy({
      by: ['status'],
      _count: { _all: true },
    }),
  ]);

  const today = businessToday();

  res.json({
    total,
    counts: Object.fromEntries(
      counts.map((c) => [c.status, c._count._all])
    ),
    items: items.map((d) => ({
      ...d,
      days: d.dispatchDate
        ? Math.round((today - d.dispatchDate) / 86400000)
        : null,
    })),
  });
});

router.post('/deliveries', async (req, res) =>
  res.status(201).json(
    await db.delivery.create({
      data: deliveryFields.parse(req.body),
    })
  )
);

router.patch('/deliveries/:id', async (req, res) =>
  res.json(await db.delivery.update({
    where: { id: id.parse(req.params.id) },
    data: deliveryFields.partial().parse(req.body),
  }))
);

// ---------- Online orders ----------

const key = (s) => s.trim().toLowerCase().slice(0, 180);

router.get('/online', async (req, res) => {
  const q = z.object(paging).parse(req.query);

  const where = {
    OR: [
      { orderNumber: { contains: q.search } },
      { customerName: { contains: q.search } },
    ],
  };

  const [total, items] = await Promise.all([
    db.onlineOrder.count({ where }),
    db.onlineOrder.findMany({
      where,
      orderBy: { id: 'desc' },
      ...at(q.page),
    }),
  ]);

  res.json({ total, items });
});

router.post('/online/check', async (req, res) => {
  const b = z.object({
    orderNumbers: z.array(text(60)).max(300),
    names: z.array(text(180)).max(1000),
  }).parse(req.body);

  const [orders, aliases, products] = await Promise.all([
    db.onlineOrder.findMany({
      where: { orderNumber: { in: b.orderNumbers } },
      select: { orderNumber: true },
    }),
    db.productAlias.findMany({
      where: { name: { in: b.names.map(key) } },
    }),
    db.product.findMany({
      where: { status: 'ACTIVE' },
      select: { id: true, name: true, sku: true },
      orderBy: { name: 'asc' },
    }),
  ]);

  const matches = {};

  for (const name of b.names) {
    const alias = aliases.find(
      (a) => a.name === key(name)
    )?.productId;

    matches[name] =
      products.find((p) => p.id === alias)?.id
      ?? products.find(
        (p) => key(p.name) === key(name) || key(p.sku) === key(name)
      )?.id
      ?? null;
  }

  res.json({
    duplicates: orders.map((o) => o.orderNumber),
    matches,
    products,
  });
});

router.post('/online/import', async (req, res) => {
  const { orders } = z.object({
    orders: z.array(z.object({
      orderNumber: text(60),
      name: text(150),
      phone: z.string().default(''),
      address: text(500),
      state: text(60),
      paid: z.boolean(),
      items: z.array(z.object({
        name: text(180),
        productId: id,
        quantity,
        price: money,
      })).min(1),
    })).min(1).max(300),
  }).parse(req.body);

  const settings = await getSettings();
  const results = [];

  for (const o of orders) {
    try {
      const code = o.state in states
        ? o.state
        : stateFromName(o.state);

      if (!code) {
        throw new AppError(
          400,
          `State "${o.state}" was not recognised.`
        );
      }

      await run(async (tx) => {
        if (await tx.onlineOrder.findUnique({
          where: { orderNumber: o.orderNumber },
        })) {
          throw new AppError(409, 'Already imported.');
        }

        const phone = o.phone.replace(/\D/g, '').slice(-10) || undefined;

        const customer =
          (phone && await tx.party.findFirst({
            where: {
              type: 'CUSTOMER',
              phone,
            },
          }))
          || await tx.party.create({
            data: {
              type: 'CUSTOMER',
              name: o.name,
              phone,
              address: o.address,
              stateCode: code,
            },
          });

        const input = {
          requestId: randomUUID(),
          type: settings.gstin ? 'GST' : 'NON_GST',
          customerId: customer.id,
          stateCode: code,
          address: o.address,
          items: o.items.map((i) => ({
            productId: i.productId,
            quantity: i.quantity,
            rate: i.price,
          })),
          paymentMethod: o.paid ? 'BANK' : 'COD',
          received: 0,
        };

        if (o.paid) {
          input.received = (
            await priceBill(
              tx,
              input,
              code !== settings.stateCode
            )
          ).totals.total;
        }

        const invoice = await createInvoice(tx, input, req.user);

        await tx.onlineOrder.create({
          data: {
            orderNumber: o.orderNumber,
            customerName: o.name,
            invoiceId: invoice.id,
            total: invoice.total,
          },
        });

        await tx.delivery.create({
          data: {
            customerName: o.name,
            phone,
            address: o.address,
            orderRef: o.orderNumber,
            courier: settings.courier,
          },
        });

        for (const i of o.items) {
          await tx.productAlias.upsert({
            where: { name: key(i.name) },
            update: { productId: i.productId },
            create: {
              name: key(i.name),
              productId: i.productId,
            },
          });
        }
      });

      results.push({
        orderNumber: o.orderNumber,
        ok: true,
      });
    } catch (e) {
      if (!(e instanceof AppError)) console.error(e);

      results.push({
        orderNumber: o.orderNumber,
        ok: false,
        message: e instanceof AppError
          ? e.message
          : 'Could not be saved.',
      });
    }
  }

  res.json({ results });
});

// ---------- Reports ----------

router.get('/reports', async (req, res) => {
  const { from, to } = z.object({
    from: date,
    to: date,
  }).parse(req.query);

  const range = { gte: from, lte: to };

  const fields = {
    taxable: true,
    cgst: true,
    sgst: true,
    igst: true,
    cost: true,
  };

  const [
    bills,
    notes,
    purchases,
    daily,
    products,
    categories,
    dues,
  ] = await Promise.all([
    db.invoice.aggregate({
      where: {
        date: range,
        status: { not: 'DRAFT' },
      },
      _sum: {
        ...fields,
        total: true,
      },
    }),

    db.creditNote.aggregate({
      where: { date: range },
      _sum: {
        ...fields,
        amount: true,
      },
    }),

    db.purchase.aggregate({
      where: {
        date: range,
        cancelled: false,
      },
      _sum: {
        total: true,
        tax: true,
      },
    }),

    db.$queryRaw`
      SELECT t.day, SUM(t.amount) AS amount
      FROM (
        SELECT date AS day, total AS amount
        FROM Invoice
        WHERE status <> 'DRAFT'
          AND date BETWEEN ${from} AND ${to}

        UNION ALL

        SELECT date, -amount
        FROM CreditNote
        WHERE date BETWEEN ${from} AND ${to}
      ) t
      GROUP BY t.day
      ORDER BY t.day
    `,

    db.$queryRaw`
      SELECT
        i.productId,
        MAX(i.name) AS name,
        MAX(i.unit) AS unit,
        SUM(i.quantity - i.returnedQty) AS quantity,
        SUM(i.net * (i.quantity - i.returnedQty) / i.quantity) AS amount
      FROM InvoiceItem i
      JOIN Invoice v ON v.id = i.invoiceId
      WHERE v.status = 'FINAL'
        AND v.date BETWEEN ${from} AND ${to}
      GROUP BY i.productId
      ORDER BY amount DESC
      LIMIT 100
    `,

    db.$queryRaw`
      SELECT
        c.name,
        SUM(i.net * (i.quantity - i.returnedQty) / i.quantity) AS amount
      FROM InvoiceItem i
      JOIN Invoice v ON v.id = i.invoiceId
      JOIN Product p ON p.id = i.productId
      JOIN Category c ON c.id = p.categoryId
      WHERE v.status = 'FINAL'
        AND v.date BETWEEN ${from} AND ${to}
      GROUP BY c.id, c.name
      ORDER BY amount DESC
    `,

    db.$queryRaw`
      SELECT
        p.type,
        SUM(l.debit - l.credit) AS balance
      FROM LedgerEntry l
      JOIN Party p ON p.id = l.partyId
      GROUP BY p.type
    `,
  ]);

  const less = (k, k2 = k) =>
    D(bills._sum[k] ?? 0).minus(notes._sum[k2] ?? 0);

  const due = (type) =>
    D(dues.find((x) => x.type === type)?.balance ?? 0);

  res.json({
    sales: less('total', 'amount'),
    returns: notes._sum.amount ?? 0,
    profit: less('taxable').minus(less('cost')),
    cgst: less('cgst'),
    sgst: less('sgst'),
    igst: less('igst'),
    purchases: purchases._sum.total ?? 0,
    purchaseTax: purchases._sum.tax ?? 0,
    toReceive: due('CUSTOMER'),
    toPay: due('SUPPLIER').negated(),
    daily,
    products,
    categories,
  });
});

router.get('/stock-report', async (req, res) =>
  res.json(await db.$queryRaw`
    SELECT
      p.name,
      p.sku,
      p.barcode,
      c.name AS category,
      u.name AS unit,
      p.stockQty,
      p.minStock,
      ROUND(
        COALESCE(SUM(b.qtyRemaining * b.purchasePrice), 0),
        2
      ) AS value
    FROM Product p
    JOIN Category c ON c.id = p.categoryId
    JOIN Unit u ON u.id = p.unitId
    LEFT JOIN InventoryBatch b ON b.productId = p.id
    WHERE p.status = 'ACTIVE'
    GROUP BY p.id, c.name, u.name
    ORDER BY p.name
  `)
);