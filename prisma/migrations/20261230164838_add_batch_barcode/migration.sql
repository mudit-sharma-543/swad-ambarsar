/*
  Warnings:

  - A unique constraint covering the columns `[barcode]` on the table `InventoryBatch` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE `inventorybatch` ADD COLUMN `barcode` VARCHAR(40) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `InventoryBatch_barcode_key` ON `InventoryBatch`(`barcode`);
