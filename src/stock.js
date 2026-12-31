
import { Prisma } from '@prisma/client';
import { randomInt } from 'node:crypto';
import { db, AppError, businessToday } from './lib.js';

const D = (value) => new Prisma.Decimal(value);

const INCOMING = ['OPENING', 'STOCK_IN', 'PURCHASE'];
const WRITE_OFF = ['EXPIRED', 'DAMAGED', 'DISCARDED', 'PURCHASE_RETURN'];

const isSellable = (batch, today) =>
  batch.status === 'ACTIVE' &&
  (!batch.expiryDate || batch.expiryDate >= today);

const byExpiry = (a, b) =>
  (a.expiryDate?.getTime() ?? Infinity) ===
  (b.expiryDate?.getTime() ?? Infinity)
    ? a.id - b.id
    : (a.expiryDate?.getTime() ?? Infinity) -
      (b.expiryDate?.getTime() ?? Infinity);

export function sellableQty(batches) {
  const today = businessToday();

  return batches
    .filter((batch) => isSellable(batch, today))
    .reduce((sum, batch) => sum.plus(batch.qtyRemaining), D(0));
}

async function generateBatchBarcode(tx) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const barcode = String(randomInt(100000000000, 999999999999));

    const existing = await tx.inventoryBatch.findUnique({
      where: { barcode },
      select: { id: true },
    });

    if (!existing) return barcode;
  }

  throw new AppError(
    500,
    'Could not generate a unique batch barcode. Please try again.'
  );
}

export async function applyStock(tx, input, user) {
  const {
    productId,
    type,
    requestId,
    reason,
    remarks,
    batch,
    batchId,
  } = input;

  const quantity = D(input.quantity);

  await tx.$queryRaw`
    SELECT id FROM Product
    WHERE id = ${productId}
    FOR UPDATE
  `;

  const product = await tx.product.findUnique({
    where: { id: productId },
    include: { unit: true },
  });

  if (!product || product.status !== 'ACTIVE') {
    throw new AppError(404, 'Product not found.');
  }

  if (quantity.lte(0)) {
    throw new AppError(400, 'Quantity must be more than zero.');
  }

  if (
    quantity.decimalPlaces() >
    (product.unit.allowsDecimal ? 3 : 0)
  ) {
    throw new AppError(
      400,
      product.unit.allowsDecimal
        ? 'Use up to 3 decimal places.'
        : 'Enter a whole number.'
    );
  }

  // Allow SALE when the invoice specifies the exact batch.
  if (
    batchId &&
    type !== 'STOCK_IN' &&
    type !== 'STOCK_OUT' &&
    type !== 'SALE' &&
    !WRITE_OFF.includes(type)
  ) {
    throw new AppError(400, 'Invalid stock operation.');
  }

  const operation = await tx.stockOperation.create({
    data: {
      requestId,
      type,
      reason,
      remarks,
      userId: user.id,
    },
  });

  const changes = [];
  let cost = D(0);

  if (INCOMING.includes(type)) {
    if (batchId) {
      if (type !== 'STOCK_IN') {
        throw new AppError(
          400,
          'An existing batch can only be used for Stock In.'
        );
      }

      const existingBatch = await tx.inventoryBatch.findFirst({
        where: {
          id: batchId,
          productId,
        },
      });

      if (!existingBatch) {
        throw new AppError(
          404,
          'The scanned batch does not belong to this product.'
        );
      }

      if (
        !['ACTIVE', 'PENDING_CHECK'].includes(
          existingBatch.status
        )
      ) {
        throw new AppError(
          409,
          'This batch cannot receive additional stock.'
        );
      }

      const today = businessToday();

      if (
        existingBatch.expiryDate &&
        existingBatch.expiryDate < today
      ) {
        throw new AppError(
          409,
          'This batch has expired. Stock cannot be added.'
        );
      }

      await tx.inventoryBatch.update({
        where: { id: existingBatch.id },
        data: {
          qtyReceived: { increment: quantity },
          qtyRemaining: { increment: quantity },
        },
      });

      changes.push({
        batchId: existingBatch.id,
        change: quantity,
      });

      cost = quantity.times(existingBatch.purchasePrice);
    } else {
      if (product.tracksExpiry && !batch?.expiryDate) {
        throw new AppError(
          400,
          'Please enter the expiry date.'
        );
      }

      const barcode = await generateBatchBarcode(tx);

      const created = await tx.inventoryBatch.create({
        data: {
          productId,
          barcode,
          batchNumber: batch?.batchNumber || `B${operation.id}`,
          qtyReceived: quantity,
          qtyRemaining: quantity,
          purchasePrice:
            batch?.purchasePrice ?? product.purchasePrice,
          mfgDate: batch?.mfgDate,
          expiryDate: batch?.expiryDate,
          status: 'ACTIVE',
        },
      });

      changes.push({
        batchId: created.id,
        change: quantity,
      });

      cost = quantity.times(created.purchasePrice);
    }
  } else {
    const isWriteOff = WRITE_OFF.includes(type);

    if (isWriteOff && !batchId) {
      throw new AppError(
        400,
        'Please choose a batch.'
      );
    }

    const today = businessToday();

    const batches = (
      await tx.inventoryBatch.findMany({
        where: {
          productId,
          qtyRemaining: { gt: 0 },
          ...(batchId ? { id: batchId } : {}),
        },
      })
    )
      .filter((b) => isWriteOff || isSellable(b, today))
      .sort(byExpiry);

    let left = quantity;

    for (const b of batches) {
      if (left.isZero()) break;

      const take = Prisma.Decimal.min(
        left,
        b.qtyRemaining
      );

      await tx.inventoryBatch.update({
        where: { id: b.id },
        data: {
          qtyRemaining: { decrement: take },
        },
      });

      changes.push({
        batchId: b.id,
        change: take.negated(),
      });

      left = left.minus(take);
      cost = cost.plus(take.times(b.purchasePrice));
    }

    if (left.gt(0)) {
      throw new AppError(
        409,
        `Not enough stock of ${product.name}. Only ${quantity.minus(left)} ${product.unit.name} available.`
      );
    }
  }

  let balance = product.stockQty;

  for (const change of changes) {
    const updated = balance.plus(change.change);

    await tx.stockMovement.create({
      data: {
        ...change,
        operationId: operation.id,
        productId,
        previousStock: balance,
        updatedStock: updated,
      },
    });

    balance = updated;
  }

  await tx.product.update({
    where: { id: productId },
    data: { stockQty: balance },
  });

  return {
    operationId: operation.id,
    product: product.name,
    totalStock: balance,
    cost,
    batchId: changes[0]?.batchId,
  };
}

export async function changeStock(input, user) {
  const findExisting = () =>
    db.stockOperation.findUnique({
      where: { requestId: input.requestId },
    });

  const repeated = (operation) => ({
    operationId: operation.id,
    alreadySaved: true,
  });

  const existing = await findExisting();

  if (existing) return repeated(existing);

  try {
    return await db.$transaction(
      (tx) => applyStock(tx, input, user),
      {
        isolationLevel: 'ReadCommitted',
        timeout: 15000,
      }
    );
  } catch (error) {
    if (error.code === 'P2002') {
      const saved = await findExisting();

      if (saved) return repeated(saved);
    }

    throw error;
  }
}

export async function returnStock(
  tx,
  {
    saleRequestId,
    requestId,
    alreadyReturned,
    quantity,
    reason,
  },
  user
) {
  const sale = await tx.stockOperation.findUnique({
    where: { requestId: saleRequestId },
    include: {
      movements: {
        include: { batch: true },
        orderBy: { id: 'asc' },
      },
    },
  });

  if (!sale?.movements.length) {
    throw new AppError(
      409,
      'The original stock entry was not found.'
    );
  }

  const { productId } = sale.movements[0];

  await tx.$queryRaw`
    SELECT id FROM Product
    WHERE id = ${productId}
    FOR UPDATE
  `;

  const product = await tx.product.findUnique({
    where: { id: productId },
  });

  const operation = await tx.stockOperation.create({
    data: {
      requestId,
      type: 'SALE_RETURN',
      reason,
      userId: user.id,
    },
  });

  let skip = D(alreadyReturned);
  let left = D(quantity);
  let balance = product.stockQty;
  let cost = D(0);

  for (const movement of sale.movements) {
    const sold = movement.change.negated();

    const skipped = Prisma.Decimal.min(skip, sold);
    skip = skip.minus(skipped);

    const take = Prisma.Decimal.min(
      left,
      sold.minus(skipped)
    );

    if (take.isZero()) continue;

    await tx.inventoryBatch.update({
      where: { id: movement.batchId },
      data: {
        qtyRemaining: { increment: take },
      },
    });

    const updated = balance.plus(take);

    await tx.stockMovement.create({
      data: {
        operationId: operation.id,
        productId,
        batchId: movement.batchId,
        change: take,
        previousStock: balance,
        updatedStock: updated,
      },
    });

    balance = updated;
    left = left.minus(take);
    cost = cost.plus(
      take.times(movement.batch.purchasePrice)
    );
  }

  if (left.gt(0)) {
    throw new AppError(
      409,
      'Return quantity is more than the quantity sold.'
    );
  }

  await tx.product.update({
    where: { id: productId },
    data: { stockQty: balance },
  });

  return { cost };
}
