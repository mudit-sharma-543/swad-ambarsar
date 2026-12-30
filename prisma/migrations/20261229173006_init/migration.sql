-- CreateTable
CREATE TABLE `User` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(100) NOT NULL,
    `username` VARCHAR(50) NOT NULL,
    `passwordHash` VARCHAR(100) NOT NULL,
    `role` ENUM('OWNER', 'LABOUR') NOT NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `User_username_key`(`username`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Category` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(100) NOT NULL,
    `parentId` INTEGER NULL,
    `archived` BOOLEAN NOT NULL DEFAULT false,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Unit` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(30) NOT NULL,
    `allowsDecimal` BOOLEAN NOT NULL DEFAULT false,

    UNIQUE INDEX `Unit_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Product` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(150) NOT NULL,
    `sku` VARCHAR(40) NOT NULL,
    `barcode` VARCHAR(40) NOT NULL,
    `description` VARCHAR(500) NULL,
    `hsnCode` VARCHAR(8) NULL,
    `categoryId` INTEGER NOT NULL,
    `unitId` INTEGER NOT NULL,
    `purchasePrice` DECIMAL(12, 2) NOT NULL,
    `sellingPrice` DECIMAL(12, 2) NOT NULL,
    `gstRate` DECIMAL(5, 2) NOT NULL,
    `stockQty` DECIMAL(14, 3) NOT NULL DEFAULT 0,
    `minStock` DECIMAL(14, 3) NOT NULL DEFAULT 0,
    `tracksExpiry` BOOLEAN NOT NULL DEFAULT true,
    `imagePath` VARCHAR(255) NULL,
    `status` ENUM('ACTIVE', 'ARCHIVED') NOT NULL DEFAULT 'ACTIVE',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Product_sku_key`(`sku`),
    UNIQUE INDEX `Product_barcode_key`(`barcode`),
    INDEX `Product_name_idx`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `InventoryBatch` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `productId` INTEGER NOT NULL,
    `batchNumber` VARCHAR(60) NOT NULL,
    `qtyReceived` DECIMAL(14, 3) NOT NULL,
    `qtyRemaining` DECIMAL(14, 3) NOT NULL,
    `purchasePrice` DECIMAL(12, 2) NOT NULL,
    `mfgDate` DATE NULL,
    `expiryDate` DATE NULL,
    `status` ENUM('ACTIVE', 'PENDING_CHECK') NOT NULL DEFAULT 'ACTIVE',
    `receivedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `InventoryBatch_productId_status_expiryDate_idx`(`productId`, `status`, `expiryDate`),
    INDEX `InventoryBatch_expiryDate_idx`(`expiryDate`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `StockOperation` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `requestId` VARCHAR(36) NOT NULL,
    `type` ENUM('OPENING', 'STOCK_IN', 'STOCK_OUT', 'EXPIRED', 'DAMAGED', 'DISCARDED', 'PURCHASE', 'PURCHASE_RETURN', 'SALE', 'SALE_RETURN') NOT NULL,
    `reason` VARCHAR(200) NULL,
    `remarks` VARCHAR(500) NULL,
    `userId` INTEGER NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `StockOperation_requestId_key`(`requestId`),
    INDEX `StockOperation_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `StockMovement` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `operationId` INTEGER NOT NULL,
    `productId` INTEGER NOT NULL,
    `batchId` INTEGER NOT NULL,
    `change` DECIMAL(14, 3) NOT NULL,
    `previousStock` DECIMAL(14, 3) NOT NULL,
    `updatedStock` DECIMAL(14, 3) NOT NULL,

    INDEX `StockMovement_productId_id_idx`(`productId`, `id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Setting` (
    `id` INTEGER NOT NULL DEFAULT 1,
    `value` JSON NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Counter` (
    `series` VARCHAR(20) NOT NULL,
    `lastNo` INTEGER NOT NULL,

    PRIMARY KEY (`series`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Party` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `type` ENUM('CUSTOMER', 'SUPPLIER') NOT NULL,
    `name` VARCHAR(150) NOT NULL,
    `phone` VARCHAR(15) NULL,
    `address` VARCHAR(500) NULL,
    `gstin` VARCHAR(15) NULL,
    `stateCode` VARCHAR(2) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Party_type_name_idx`(`type`, `name`),
    INDEX `Party_type_phone_idx`(`type`, `phone`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `LedgerEntry` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `requestId` VARCHAR(36) NULL,
    `partyId` INTEGER NOT NULL,
    `date` DATE NOT NULL,
    `kind` VARCHAR(20) NOT NULL,
    `debit` DECIMAL(14, 2) NOT NULL DEFAULT 0,
    `credit` DECIMAL(14, 2) NOT NULL DEFAULT 0,
    `method` VARCHAR(20) NULL,
    `reference` VARCHAR(80) NULL,
    `note` VARCHAR(300) NULL,
    `userId` INTEGER NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `LedgerEntry_requestId_key`(`requestId`),
    INDEX `LedgerEntry_partyId_date_id_idx`(`partyId`, `date`, `id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Purchase` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `supplierId` INTEGER NOT NULL,
    `invoiceNumber` VARCHAR(80) NOT NULL,
    `date` DATE NOT NULL,
    `taxable` DECIMAL(14, 2) NOT NULL,
    `tax` DECIMAL(14, 2) NOT NULL,
    `total` DECIMAL(14, 2) NOT NULL,
    `paid` DECIMAL(14, 2) NOT NULL,
    `remarks` VARCHAR(500) NULL,
    `cancelled` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Purchase_date_idx`(`date`),
    UNIQUE INDEX `Purchase_supplierId_invoiceNumber_key`(`supplierId`, `invoiceNumber`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PurchaseItem` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `purchaseId` INTEGER NOT NULL,
    `productId` INTEGER NOT NULL,
    `batchId` INTEGER NOT NULL,
    `name` VARCHAR(150) NOT NULL,
    `quantity` DECIMAL(14, 3) NOT NULL,
    `price` DECIMAL(12, 2) NOT NULL,
    `gstRate` DECIMAL(5, 2) NOT NULL,
    `total` DECIMAL(14, 2) NOT NULL,

    INDEX `PurchaseItem_batchId_idx`(`batchId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Invoice` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `requestId` VARCHAR(36) NOT NULL,
    `number` VARCHAR(20) NULL,
    `type` ENUM('GST', 'NON_GST') NOT NULL,
    `status` ENUM('DRAFT', 'FINAL', 'CANCELLED') NOT NULL,
    `date` DATE NOT NULL,
    `customerId` INTEGER NULL,
    `customerName` VARCHAR(150) NOT NULL,
    `customerPhone` VARCHAR(15) NULL,
    `customerAddress` VARCHAR(500) NULL,
    `customerGstin` VARCHAR(15) NULL,
    `stateCode` VARCHAR(2) NOT NULL,
    `business` JSON NOT NULL,
    `subtotal` DECIMAL(14, 2) NOT NULL,
    `discount` DECIMAL(14, 2) NOT NULL,
    `taxable` DECIMAL(14, 2) NOT NULL,
    `cgst` DECIMAL(14, 2) NOT NULL,
    `sgst` DECIMAL(14, 2) NOT NULL,
    `igst` DECIMAL(14, 2) NOT NULL,
    `roundOff` DECIMAL(6, 2) NOT NULL,
    `total` DECIMAL(14, 2) NOT NULL,
    `received` DECIMAL(14, 2) NOT NULL,
    `paymentMethod` VARCHAR(20) NOT NULL,
    `cost` DECIMAL(14, 2) NOT NULL DEFAULT 0,
    `userId` INTEGER NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Invoice_requestId_key`(`requestId`),
    UNIQUE INDEX `Invoice_number_key`(`number`),
    INDEX `Invoice_status_date_idx`(`status`, `date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `InvoiceItem` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `invoiceId` INTEGER NOT NULL,
    `productId` INTEGER NOT NULL,
    `name` VARCHAR(150) NOT NULL,
    `hsnCode` VARCHAR(8) NULL,
    `unit` VARCHAR(30) NOT NULL,
    `quantity` DECIMAL(14, 3) NOT NULL,
    `returnedQty` DECIMAL(14, 3) NOT NULL DEFAULT 0,
    `rate` DECIMAL(12, 2) NOT NULL,
    `discount` DECIMAL(14, 2) NOT NULL,
    `gstRate` DECIMAL(5, 2) NOT NULL,
    `taxable` DECIMAL(14, 2) NOT NULL,
    `cgst` DECIMAL(14, 2) NOT NULL,
    `sgst` DECIMAL(14, 2) NOT NULL,
    `igst` DECIMAL(14, 2) NOT NULL,
    `net` DECIMAL(14, 2) NOT NULL,

    INDEX `InvoiceItem_productId_idx`(`productId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CreditNote` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `number` VARCHAR(20) NOT NULL,
    `invoiceId` INTEGER NOT NULL,
    `date` DATE NOT NULL,
    `amount` DECIMAL(14, 2) NOT NULL,
    `taxable` DECIMAL(14, 2) NOT NULL,
    `cgst` DECIMAL(14, 2) NOT NULL,
    `sgst` DECIMAL(14, 2) NOT NULL,
    `igst` DECIMAL(14, 2) NOT NULL,
    `cost` DECIMAL(14, 2) NOT NULL,
    `refund` DECIMAL(14, 2) NOT NULL,
    `reason` VARCHAR(200) NOT NULL,
    `items` JSON NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `CreditNote_number_key`(`number`),
    INDEX `CreditNote_date_idx`(`date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Delivery` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `customerName` VARCHAR(150) NOT NULL,
    `phone` VARCHAR(15) NULL,
    `address` VARCHAR(500) NOT NULL,
    `orderRef` VARCHAR(80) NULL,
    `courier` VARCHAR(60) NOT NULL,
    `trackingNumber` VARCHAR(60) NULL,
    `dispatchDate` DATE NULL,
    `expectedDate` DATE NULL,
    `status` ENUM('PENDING', 'READY', 'DISPATCHED', 'IN_TRANSIT', 'DELIVERED', 'DELAYED', 'RETURNED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
    `remarks` VARCHAR(500) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Delivery_trackingNumber_key`(`trackingNumber`),
    INDEX `Delivery_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `OnlineOrder` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `orderNumber` VARCHAR(60) NOT NULL,
    `customerName` VARCHAR(150) NOT NULL,
    `invoiceId` INTEGER NOT NULL,
    `total` DECIMAL(14, 2) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `OnlineOrder_orderNumber_key`(`orderNumber`),
    UNIQUE INDEX `OnlineOrder_invoiceId_key`(`invoiceId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ProductAlias` (
    `name` VARCHAR(180) NOT NULL,
    `productId` INTEGER NOT NULL,

    PRIMARY KEY (`name`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Category` ADD CONSTRAINT `Category_parentId_fkey` FOREIGN KEY (`parentId`) REFERENCES `Category`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `Product` ADD CONSTRAINT `Product_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `Category`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Product` ADD CONSTRAINT `Product_unitId_fkey` FOREIGN KEY (`unitId`) REFERENCES `Unit`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InventoryBatch` ADD CONSTRAINT `InventoryBatch_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `Product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StockOperation` ADD CONSTRAINT `StockOperation_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StockMovement` ADD CONSTRAINT `StockMovement_operationId_fkey` FOREIGN KEY (`operationId`) REFERENCES `StockOperation`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StockMovement` ADD CONSTRAINT `StockMovement_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `Product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StockMovement` ADD CONSTRAINT `StockMovement_batchId_fkey` FOREIGN KEY (`batchId`) REFERENCES `InventoryBatch`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LedgerEntry` ADD CONSTRAINT `LedgerEntry_partyId_fkey` FOREIGN KEY (`partyId`) REFERENCES `Party`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Purchase` ADD CONSTRAINT `Purchase_supplierId_fkey` FOREIGN KEY (`supplierId`) REFERENCES `Party`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PurchaseItem` ADD CONSTRAINT `PurchaseItem_purchaseId_fkey` FOREIGN KEY (`purchaseId`) REFERENCES `Purchase`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Invoice` ADD CONSTRAINT `Invoice_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `Party`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InvoiceItem` ADD CONSTRAINT `InvoiceItem_invoiceId_fkey` FOREIGN KEY (`invoiceId`) REFERENCES `Invoice`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CreditNote` ADD CONSTRAINT `CreditNote_invoiceId_fkey` FOREIGN KEY (`invoiceId`) REFERENCES `Invoice`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
