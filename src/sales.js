import { Prisma } from '@prisma/client';
import { AppError, businessToday, db } from './lib.js';
import { applyStock, returnStock } from './stock.js';

export const D = (v) => new Prisma.Decimal(v);
export const r2 = (v) => D(v).toDecimalPlaces(2, 4); // 4 = round half up
export const sum = (rows, key) => rows.reduce((s, r) => s.plus(r[key]), D(0));

const defaults = {
  name: 'Swad Ambarsar',
  address: 'Amritsar, Punjab',
  phone: '',
  gstin: '',
  stateCode: '03',
  courier: 'Tirupati',
  trackingPrefix: '',
  warnDays: 30,
  invoiceNote: '',
};

export async function getSettings(client = db) {
  const row = await client.setting.findUnique({ where: { id: 1 } });
  return { ...defaults, ...row?.value };
}

// The counter row stays locked until the bill saves, so numbers have no gaps
async function nextNumber(tx, prefix) {
  const today = businessToday();
  const year = today.getUTCFullYear() - (today.getUTCMonth() < 3 ? 1 : 0);
  const series = `${prefix}/${String(year).slice(2)}-${String(year + 1).slice(2)}`;

  await tx.$executeRaw`
    INSERT INTO Counter (series, lastNo)
    VALUES (${series}, 1)
    ON DUPLICATE KEY UPDATE lastNo = lastNo + 1
  `;

  const { lastNo } = await tx.counter.findUnique({ where: { series } });
  return `${series}/${String(lastNo).padStart(5, '0')}`;
}

function discountOf(amount, kind, value) {
  const d = r2(
    kind === 'PERCENT'
      ? amount.times(value ?? 0).div(100)
      : value ?? 0
  );

  if (d.gt(amount)) {
    throw new AppError(400, 'Discount cannot be more than the amount.');
  }

  return d;
}

// Rates include GST. The tax is taken out of the final line amount.
export async function priceBill(tx, input, interState) {
  const products = new Map(
    (await tx.product.findMany({
      where: {
        id: { in: input.items.map((i) => i.productId) },
        status: 'ACTIVE',
      },
      include: { unit: true },
    })).map((p) => [p.id, p])
  );

  const draft = input.items.map((item) => {
    const product = products.get(item.productId);

    if (!product) {
      throw new AppError(404, 'A product on this bill was not found.');
    }

    const gross = r2(D(item.quantity).times(item.rate));
    const own = discountOf(gross, item.discountType, item.discount);

    return {
      item,
      product,
      gross,
      own,
      after: gross.minus(own),
    };
  });

  const afterItems = sum(draft, 'after');
  const billDiscount = discountOf(
    afterItems,
    input.discountType,
    input.discount
  );

  let remaining = billDiscount;

  const lines = draft.map(({ item, product, gross, own, after }, i) => {
    let share = D(0);

    if (!afterItems.isZero()) {
      share = i === draft.length - 1
        ? remaining
        : r2(billDiscount.times(after).div(afterItems));

      share = Prisma.Decimal.min(share, remaining, after);
    }

    remaining = remaining.minus(share);

    const net = after.minus(share);
    const gstRate = input.type === 'GST' ? product.gstRate : D(0);
    const tax = net.times(gstRate).div(gstRate.plus(100));
    const igst = interState ? r2(tax) : D(0);
    const half = interState ? D(0) : r2(tax.div(2));

    return {
      productId: product.id,

      // Preserve the selected batch, if this item came from a batch barcode.
      batchId: item.batchId ?? null,

      name: product.name,
      hsnCode: product.hsnCode,
      unit: product.unit.name,
      quantity: D(item.quantity),
      rate: r2(item.rate),
      gross,
      discount: own.plus(share),
      gstRate,
      taxable: net.minus(igst).minus(half).minus(half),
      cgst: half,
      sgst: half,
      igst,
      net,
    };
  });

  const exact = sum(lines, 'net');
  const total = exact.toDecimalPlaces(0, 4);

  return {
    lines,
    totals: {
      subtotal: sum(lines, 'gross'),
      discount: sum(lines, 'discount'),
      taxable: sum(lines, 'taxable'),
      cgst: sum(lines, 'cgst'),
      sgst: sum(lines, 'sgst'),
      igst: sum(lines, 'igst'),
      roundOff: total.minus(exact),
      total,
    },
  };
}

export async function createInvoice(tx, input, user) {
  const settings = await getSettings(tx);

  const customer = input.customerId
    ? await tx.party.findFirst({
        where: {
          id: input.customerId,
          type: 'CUSTOMER',
        },
      })
    : null;

  if (input.customerId && !customer) {
    throw new AppError(404, 'Customer not found.');
  }

  if (!input.draft && input.type === 'GST' && !settings.gstin) {
    throw new AppError(
      400,
      'Add your GSTIN in Settings before making a GST bill.'
    );
  }

  const stateCode =
    input.stateCode ?? customer?.stateCode ?? settings.stateCode;

  const { lines, totals } = await priceBill(
    tx,
    input,
    stateCode !== settings.stateCode
  );

  const received = r2(input.received);

  if (received.gt(totals.total)) {
    throw new AppError(
      400,
      'Amount received is more than the bill total.'
    );
  }

  if (!input.draft && !customer && !received.eq(totals.total)) {
    throw new AppError(
      400,
      'Choose a customer to leave a balance, or receive the full amount.'
    );
  }

  if (input.draftId) {
    const old = await tx.invoice.deleteMany({
      where: {
        id: input.draftId,
        status: 'DRAFT',
      },
    });

    if (!old.count) {
      throw new AppError(409, 'This draft was already used.');
    }
  }

  const invoice = await tx.invoice.create({
    data: {
      requestId: input.requestId,
      type: input.type,
      status: input.draft ? 'DRAFT' : 'FINAL',
      date: businessToday(),
      customerId: customer?.id,
      customerName: customer?.name ?? (input.customerName || 'Cash customer'),
      customerPhone: customer?.phone,
      customerAddress: input.address ?? customer?.address,
      customerGstin: customer?.gstin,
      stateCode,

      business: {
        name: settings.name,
        address: settings.address,
        phone: settings.phone,
        gstin: settings.gstin,
        stateCode: settings.stateCode,
        note: settings.invoiceNote,
      },

      ...totals,
      received,
      paymentMethod: input.paymentMethod,
      userId: user.id,

      // batchId is included in each InvoiceItem.
      items: {
        create: lines.map(({ gross, ...line }) => line),
      },
    },
    include: { items: true },
  });

  if (input.draft) return invoice;

  let cost = D(0);

  // Same product order everywhere avoids database deadlocks.
  for (const item of [...invoice.items].sort(
    (a, b) => a.productId - b.productId || a.id - b.id
  )) {
    const result = await applyStock(
      tx,
      {
        productId: item.productId,
        type: 'SALE',
        quantity: item.quantity,

        // Deduct from the exact batch when one was selected.
        // Otherwise, existing FEFO behaviour is retained.
        batchId: item.batchId ?? undefined,

        requestId: `S${item.id}`,
        reason: `Bill ${invoice.id}`,
      },
      user
    );

    cost = cost.plus(result.cost);
  }

  const number = await nextNumber(
    tx,
    input.type === 'GST' ? 'SA' : 'SB'
  );

  if (customer) {
    const base = {
      partyId: customer.id,
      date: invoice.date,
      reference: number,
      userId: user.id,
    };

    await tx.ledgerEntry.create({
      data: {
        ...base,
        kind: 'SALE',
        debit: totals.total,
      },
    });

    if (received.gt(0)) {
      await tx.ledgerEntry.create({
        data: {
          ...base,
          kind: 'PAYMENT',
          credit: received,
          method: input.paymentMethod,
        },
      });
    }
  }

  return tx.invoice.update({
    where: { id: invoice.id },
    data: {
      number,
      cost: r2(cost),
    },
    include: {
      items: true,
      creditNotes: true,
    },
  });
}

// items: [{ itemId, quantity }]. cancel = true returns everything that is left.
export async function creditInvoice(
  tx,
  invoiceId,
  { items, cancel, reason, refund },
  user
) {
  await tx.$queryRaw`
    SELECT id FROM Invoice WHERE id = ${invoiceId} FOR UPDATE
  `;

  const invoice = await tx.invoice.findUnique({
    where: { id: invoiceId },
    include: { items: true },
  });

  if (invoice?.status !== 'FINAL') {
    throw new AppError(409, 'This bill cannot be changed.');
  }

  const wanted = new Map(
    (items ?? []).map((i) => [i.itemId, D(i.quantity)])
  );

  const t = {
    amount: D(0),
    taxable: D(0),
    cgst: D(0),
    sgst: D(0),
    igst: D(0),
    cost: D(0),
  };

  const saved = [];
  let everything = true;

  for (const item of [...invoice.items].sort(
    (a, b) => a.productId - b.productId || a.id - b.id
  )) {
    const left = item.quantity.minus(item.returnedQty);
    const quantity = cancel
      ? left
      : wanted.get(item.id) ?? D(0);

    if (quantity.gt(left) || quantity.lt(0)) {
      throw new AppError(
        400,
        `Check the return quantity of ${item.name}.`
      );
    }

    if (!quantity.eq(left)) everything = false;
    if (quantity.isZero()) continue;

    const returned = item.returnedQty.plus(quantity);

    const part = (key) =>
      r2(item[key].times(returned).div(item.quantity))
        .minus(
          r2(item[key].times(item.returnedQty).div(item.quantity))
        );

    const taxes = {
      cgst: part('cgst'),
      sgst: part('sgst'),
      igst: part('igst'),
    };

    const net = part('net');

    // Existing returnStock logic restores stock to the original
    // batches recorded in the sale movements.
    const stock = await returnStock(
      tx,
      {
        saleRequestId: `S${item.id}`,
        requestId: `R${item.id}-${returned}`,
        alreadyReturned: item.returnedQty,
        quantity,
        reason,
      },
      user
    );

    await tx.invoiceItem.update({
      where: { id: item.id },
      data: { returnedQty: returned },
    });

    t.amount = t.amount.plus(net);
    t.taxable = t.taxable
      .plus(net)
      .minus(taxes.cgst)
      .minus(taxes.sgst)
      .minus(taxes.igst);

    for (const k of ['cgst', 'sgst', 'igst']) {
      t[k] = t[k].plus(taxes[k]);
    }

    t.cost = t.cost.plus(stock.cost);

    saved.push({
      name: item.name,
      unit: item.unit,
      quantity: String(quantity),
      amount: net.toFixed(2),
    });
  }

  if (!saved.length) {
    throw new AppError(400, 'Enter the quantity returned.');
  }

  if (everything) {
    t.amount = t.amount.plus(invoice.roundOff);
  }

  const refunded = invoice.customerId
    ? r2(refund ?? 0)
    : t.amount;

  if (refunded.gt(t.amount)) {
    throw new AppError(400, 'Refund is more than the return amount.');
  }

  const number = await nextNumber(tx, 'CN');

  const note = await tx.creditNote.create({
    data: {
      ...t,
      cost: r2(t.cost),
      number,
      invoiceId,
      date: businessToday(),
      refund: refunded,
      reason,
      items: saved,
    },
  });

  if (invoice.customerId) {
    const base = {
      partyId: invoice.customerId,
      date: note.date,
      reference: number,
      userId: user.id,
      note: `Against ${invoice.number}`,
    };

    await tx.ledgerEntry.create({
      data: {
        ...base,
        kind: 'CREDIT_NOTE',
        credit: t.amount,
      },
    });

    if (refunded.gt(0)) {
      await tx.ledgerEntry.create({
        data: {
          ...base,
          kind: 'REFUND',
          debit: refunded,
        },
      });
    }
  }

  if (cancel || everything) {
    await tx.invoice.update({
      where: { id: invoiceId },
      data: { status: 'CANCELLED' },
    });
  }

  return note;
}