-- CreateEnum
CREATE TYPE "SaleStatus" AS ENUM ('DRAFT', 'COMPLETED', 'PARTIALLY_RETURNED', 'RETURNED', 'VOIDED');

-- CreateEnum
CREATE TYPE "SalePaymentMethod" AS ENUM ('CASH', 'BANK_TRANSFER', 'CARD_EXTERNAL', 'OTHER');

-- CreateEnum
CREATE TYPE "SalePaymentStatus" AS ENUM ('RECORDED', 'REVERSED');

-- CreateEnum
CREATE TYPE "SaleReturnStatus" AS ENUM ('DRAFT', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "SaleReturnCondition" AS ENUM ('SELLABLE', 'DAMAGED', 'NOT_RESTOCKED');

-- CreateEnum
CREATE TYPE "PosCartStatus" AS ENUM ('ACTIVE', 'CHECKED_OUT', 'ABANDONED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "StockMovementType" ADD VALUE 'SALE';
ALTER TYPE "StockMovementType" ADD VALUE 'SALE_RETURN';

-- CreateTable
CREATE TABLE "sales" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "saleNumber" VARCHAR(40) NOT NULL,
    "checkoutKey" VARCHAR(128) NOT NULL,
    "requestHash" CHAR(64) NOT NULL,
    "customerId" UUID,
    "stockLocationId" UUID NOT NULL,
    "cashierId" UUID NOT NULL,
    "status" "SaleStatus" NOT NULL DEFAULT 'COMPLETED',
    "subtotal" DECIMAL(19,3) NOT NULL,
    "discountTotal" DECIMAL(19,3) NOT NULL,
    "taxTotal" DECIMAL(19,3) NOT NULL,
    "grandTotal" DECIMAL(19,3) NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "notes" VARCHAR(1000),
    "completedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "sales_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale_items" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "saleId" UUID NOT NULL,
    "productVariantId" UUID NOT NULL,
    "productNameSnapshot" VARCHAR(200) NOT NULL,
    "skuSnapshot" VARCHAR(100) NOT NULL,
    "quantity" DECIMAL(19,3) NOT NULL,
    "unitPrice" DECIMAL(19,3) NOT NULL,
    "discountAmount" DECIMAL(19,3) NOT NULL,
    "taxRate" DECIMAL(9,6) NOT NULL,
    "taxAmount" DECIMAL(19,3) NOT NULL,
    "lineTotal" DECIMAL(19,3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sale_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale_payments" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "saleId" UUID NOT NULL,
    "method" "SalePaymentMethod" NOT NULL,
    "amount" DECIMAL(19,3) NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "reference" VARCHAR(160),
    "status" "SalePaymentStatus" NOT NULL DEFAULT 'RECORDED',
    "recordedById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sale_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale_returns" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "saleId" UUID NOT NULL,
    "returnNumber" VARCHAR(40) NOT NULL,
    "idempotencyKey" VARCHAR(128) NOT NULL,
    "reason" VARCHAR(500) NOT NULL,
    "status" "SaleReturnStatus" NOT NULL DEFAULT 'DRAFT',
    "refundTotal" DECIMAL(19,3) NOT NULL DEFAULT 0,
    "processedById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMPTZ(3),

    CONSTRAINT "sale_returns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale_return_items" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "saleReturnId" UUID NOT NULL,
    "saleItemId" UUID NOT NULL,
    "quantity" DECIMAL(19,3) NOT NULL,
    "refundAmount" DECIMAL(19,3) NOT NULL,
    "restock" BOOLEAN NOT NULL DEFAULT false,
    "condition" "SaleReturnCondition" NOT NULL,

    CONSTRAINT "sale_return_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale_refunds" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "saleReturnId" UUID NOT NULL,
    "method" "SalePaymentMethod" NOT NULL,
    "amount" DECIMAL(19,3) NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "reference" VARCHAR(160),
    "status" "SalePaymentStatus" NOT NULL DEFAULT 'RECORDED',
    "processedById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sale_refunds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pos_carts" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "stockLocationId" UUID NOT NULL,
    "customerId" UUID,
    "status" "PosCartStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "pos_carts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pos_cart_items" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "cartId" UUID NOT NULL,
    "productVariantId" UUID NOT NULL,
    "quantity" DECIMAL(19,3) NOT NULL,
    "quotedUnitPrice" DECIMAL(19,3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "pos_cart_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale_receipts" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "saleId" UUID NOT NULL,
    "receiptNumber" VARCHAR(40) NOT NULL,
    "storageKey" VARCHAR(500),
    "generatedAt" TIMESTAMPTZ(3),

    CONSTRAINT "sale_receipts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sales_organizationId_createdAt_id_idx" ON "sales"("organizationId", "createdAt", "id");

-- CreateIndex
CREATE INDEX "sales_organizationId_customerId_createdAt_idx" ON "sales"("organizationId", "customerId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "sales_id_organizationId_key" ON "sales"("id", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "sales_organizationId_saleNumber_key" ON "sales"("organizationId", "saleNumber");

-- CreateIndex
CREATE UNIQUE INDEX "sales_organizationId_checkoutKey_key" ON "sales"("organizationId", "checkoutKey");

-- CreateIndex
CREATE INDEX "sale_items_organizationId_saleId_idx" ON "sale_items"("organizationId", "saleId");

-- CreateIndex
CREATE UNIQUE INDEX "sale_items_id_organizationId_key" ON "sale_items"("id", "organizationId");

-- CreateIndex
CREATE INDEX "sale_payments_organizationId_saleId_createdAt_idx" ON "sale_payments"("organizationId", "saleId", "createdAt");

-- CreateIndex
CREATE INDEX "sale_returns_organizationId_saleId_createdAt_idx" ON "sale_returns"("organizationId", "saleId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "sale_returns_id_organizationId_key" ON "sale_returns"("id", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "sale_returns_organizationId_returnNumber_key" ON "sale_returns"("organizationId", "returnNumber");

-- CreateIndex
CREATE UNIQUE INDEX "sale_returns_organizationId_idempotencyKey_key" ON "sale_returns"("organizationId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "sale_return_items_organizationId_saleReturnId_idx" ON "sale_return_items"("organizationId", "saleReturnId");

-- CreateIndex
CREATE INDEX "sale_return_items_organizationId_saleItemId_idx" ON "sale_return_items"("organizationId", "saleItemId");

-- CreateIndex
CREATE INDEX "sale_refunds_organizationId_saleReturnId_createdAt_idx" ON "sale_refunds"("organizationId", "saleReturnId", "createdAt");

-- CreateIndex
CREATE INDEX "pos_carts_organizationId_userId_status_idx" ON "pos_carts"("organizationId", "userId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "pos_carts_id_organizationId_key" ON "pos_carts"("id", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "pos_cart_items_organizationId_cartId_productVariantId_key" ON "pos_cart_items"("organizationId", "cartId", "productVariantId");

-- CreateIndex
CREATE UNIQUE INDEX "sale_receipts_saleId_organizationId_key" ON "sale_receipts"("saleId", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "sale_receipts_organizationId_receiptNumber_key" ON "sale_receipts"("organizationId", "receiptNumber");

-- AddForeignKey
ALTER TABLE "sales" ADD CONSTRAINT "sales_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales" ADD CONSTRAINT "sales_customerId_organizationId_fkey" FOREIGN KEY ("customerId", "organizationId") REFERENCES "business_contacts"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales" ADD CONSTRAINT "sales_stockLocationId_organizationId_fkey" FOREIGN KEY ("stockLocationId", "organizationId") REFERENCES "stock_locations"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales" ADD CONSTRAINT "sales_cashierId_fkey" FOREIGN KEY ("cashierId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_items" ADD CONSTRAINT "sale_items_saleId_organizationId_fkey" FOREIGN KEY ("saleId", "organizationId") REFERENCES "sales"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_items" ADD CONSTRAINT "sale_items_productVariantId_organizationId_fkey" FOREIGN KEY ("productVariantId", "organizationId") REFERENCES "product_variants"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_payments" ADD CONSTRAINT "sale_payments_saleId_organizationId_fkey" FOREIGN KEY ("saleId", "organizationId") REFERENCES "sales"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_payments" ADD CONSTRAINT "sale_payments_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_returns" ADD CONSTRAINT "sale_returns_saleId_organizationId_fkey" FOREIGN KEY ("saleId", "organizationId") REFERENCES "sales"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_returns" ADD CONSTRAINT "sale_returns_processedById_fkey" FOREIGN KEY ("processedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_return_items" ADD CONSTRAINT "sale_return_items_saleReturnId_organizationId_fkey" FOREIGN KEY ("saleReturnId", "organizationId") REFERENCES "sale_returns"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_return_items" ADD CONSTRAINT "sale_return_items_saleItemId_organizationId_fkey" FOREIGN KEY ("saleItemId", "organizationId") REFERENCES "sale_items"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_refunds" ADD CONSTRAINT "sale_refunds_saleReturnId_organizationId_fkey" FOREIGN KEY ("saleReturnId", "organizationId") REFERENCES "sale_returns"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_refunds" ADD CONSTRAINT "sale_refunds_processedById_fkey" FOREIGN KEY ("processedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_carts" ADD CONSTRAINT "pos_carts_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_carts" ADD CONSTRAINT "pos_carts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_carts" ADD CONSTRAINT "pos_carts_stockLocationId_organizationId_fkey" FOREIGN KEY ("stockLocationId", "organizationId") REFERENCES "stock_locations"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_carts" ADD CONSTRAINT "pos_carts_customerId_organizationId_fkey" FOREIGN KEY ("customerId", "organizationId") REFERENCES "business_contacts"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_cart_items" ADD CONSTRAINT "pos_cart_items_cartId_organizationId_fkey" FOREIGN KEY ("cartId", "organizationId") REFERENCES "pos_carts"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_cart_items" ADD CONSTRAINT "pos_cart_items_productVariantId_organizationId_fkey" FOREIGN KEY ("productVariantId", "organizationId") REFERENCES "product_variants"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_receipts" ADD CONSTRAINT "sale_receipts_saleId_organizationId_fkey" FOREIGN KEY ("saleId", "organizationId") REFERENCES "sales"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "sale_items" ADD CONSTRAINT "sale_items_amounts_valid" CHECK ("quantity" > 0 AND "unitPrice" >= 0 AND "discountAmount" >= 0 AND "taxAmount" >= 0 AND "lineTotal" >= 0);
ALTER TABLE "sale_payments" ADD CONSTRAINT "sale_payments_amount_valid" CHECK ("amount" > 0);
ALTER TABLE "sale_return_items" ADD CONSTRAINT "sale_return_items_amounts_valid" CHECK ("quantity" > 0 AND "refundAmount" >= 0);
ALTER TABLE "sale_refunds" ADD CONSTRAINT "sale_refunds_amount_valid" CHECK ("amount" > 0);
ALTER TABLE "pos_cart_items" ADD CONSTRAINT "pos_cart_items_quantity_valid" CHECK ("quantity" > 0);

INSERT INTO "permissions" ("id", "key", "description", "module")
SELECT gen_random_uuid(), p.key, p.key, 'sales'
FROM (VALUES
  ('sales.checkout'), ('sales.discount'), ('sales.void'), ('sales.return'),
  ('sales.refund'), ('sales.payments.read'), ('sales.payments.record'), ('sales.reports.read')
) AS p(key)
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "role_permissions" ("roleId", "permissionId")
SELECT r.id, p.id FROM "roles" r JOIN "permissions" p ON p.module = 'sales'
WHERE r.name IN ('OWNER', 'ADMIN', 'MANAGER')
   OR (r.name = 'CASHIER' AND p.key = 'sales.checkout')
ON CONFLICT DO NOTHING;
