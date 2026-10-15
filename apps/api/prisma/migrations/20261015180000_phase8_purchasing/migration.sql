-- CreateEnum
CREATE TYPE "PurchaseOrderStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'ORDERED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED', 'CLOSED');

-- CreateEnum
CREATE TYPE "GoodsReceiptStatus" AS ENUM ('DRAFT', 'POSTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "SupplierReturnStatus" AS ENUM ('DRAFT', 'APPROVED', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PurchaseApprovalAction" AS ENUM ('APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "ReorderRecommendationStatus" AS ENUM ('OPEN', 'CONVERTED', 'DISMISSED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "StockMovementType" ADD VALUE 'PURCHASE_RECEIPT';
ALTER TYPE "StockMovementType" ADD VALUE 'SUPPLIER_RETURN';

-- CreateTable
CREATE TABLE "purchase_orders" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "purchaseOrderNumber" VARCHAR(40) NOT NULL,
    "supplierId" UUID NOT NULL,
    "stockLocationId" UUID NOT NULL,
    "createdById" UUID NOT NULL,
    "approvedById" UUID,
    "status" "PurchaseOrderStatus" NOT NULL DEFAULT 'DRAFT',
    "currency" VARCHAR(3) NOT NULL,
    "subtotal" DECIMAL(19,3) NOT NULL,
    "discountTotal" DECIMAL(19,3) NOT NULL DEFAULT 0,
    "taxTotal" DECIMAL(19,3) NOT NULL DEFAULT 0,
    "grandTotal" DECIMAL(19,3) NOT NULL,
    "expectedDeliveryDate" DATE,
    "notes" VARCHAR(1000),
    "submittedAt" TIMESTAMPTZ(3),
    "approvedAt" TIMESTAMPTZ(3),
    "orderedAt" TIMESTAMPTZ(3),
    "version" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "purchase_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_order_items" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "purchaseOrderId" UUID NOT NULL,
    "productVariantId" UUID NOT NULL,
    "productNameSnapshot" VARCHAR(200) NOT NULL,
    "skuSnapshot" VARCHAR(100) NOT NULL,
    "orderedQuantity" DECIMAL(19,3) NOT NULL,
    "unitCost" DECIMAL(19,3) NOT NULL,
    "discountAmount" DECIMAL(19,3) NOT NULL DEFAULT 0,
    "taxRate" DECIMAL(9,6) NOT NULL DEFAULT 0,
    "taxAmount" DECIMAL(19,3) NOT NULL DEFAULT 0,
    "lineTotal" DECIMAL(19,3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "purchase_order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "goods_receipts" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "purchaseOrderId" UUID NOT NULL,
    "receiptNumber" VARCHAR(40) NOT NULL,
    "idempotencyKey" VARCHAR(128) NOT NULL,
    "requestHash" CHAR(64) NOT NULL,
    "receivedById" UUID NOT NULL,
    "stockLocationId" UUID NOT NULL,
    "status" "GoodsReceiptStatus" NOT NULL DEFAULT 'POSTED',
    "supplierDeliveryReference" VARCHAR(160),
    "receivedAt" TIMESTAMPTZ(3) NOT NULL,
    "postedAt" TIMESTAMPTZ(3),
    "notes" VARCHAR(1000),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "goods_receipts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "goods_receipt_items" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "goodsReceiptId" UUID NOT NULL,
    "purchaseOrderItemId" UUID NOT NULL,
    "receivedQuantity" DECIMAL(19,3) NOT NULL,
    "acceptedQuantity" DECIMAL(19,3) NOT NULL,
    "rejectedQuantity" DECIMAL(19,3) NOT NULL,
    "rejectionReason" VARCHAR(300),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "goods_receipt_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplier_returns" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "supplierId" UUID NOT NULL,
    "purchaseOrderId" UUID,
    "goodsReceiptId" UUID,
    "returnNumber" VARCHAR(40) NOT NULL,
    "reason" VARCHAR(500) NOT NULL,
    "status" "SupplierReturnStatus" NOT NULL DEFAULT 'DRAFT',
    "createdById" UUID NOT NULL,
    "approvedById" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMPTZ(3),

    CONSTRAINT "supplier_returns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplier_return_items" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "supplierReturnId" UUID NOT NULL,
    "productVariantId" UUID NOT NULL,
    "goodsReceiptItemId" UUID,
    "quantity" DECIMAL(19,3) NOT NULL,
    "unitCostSnapshot" DECIMAL(19,3) NOT NULL,
    "reason" VARCHAR(300) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "supplier_return_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_approvals" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "purchaseOrderId" UUID NOT NULL,
    "approverId" UUID NOT NULL,
    "action" "PurchaseApprovalAction" NOT NULL,
    "comment" VARCHAR(1000),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "purchase_approvals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplier_products" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "supplierId" UUID NOT NULL,
    "productVariantId" UUID NOT NULL,
    "supplierSku" VARCHAR(100),
    "lastPurchaseCost" DECIMAL(19,3),
    "currency" VARCHAR(3) NOT NULL,
    "minimumOrderQuantity" DECIMAL(19,3) NOT NULL DEFAULT 1,
    "leadTimeDays" INTEGER NOT NULL DEFAULT 0,
    "isPreferred" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "supplier_products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reorder_rules" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "productVariantId" UUID NOT NULL,
    "stockLocationId" UUID NOT NULL,
    "minimumQuantity" DECIMAL(19,3) NOT NULL,
    "targetQuantity" DECIMAL(19,3) NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "reorder_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reorder_recommendations" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "productVariantId" UUID NOT NULL,
    "stockLocationId" UUID NOT NULL,
    "currentQuantity" DECIMAL(19,3) NOT NULL,
    "incomingQuantity" DECIMAL(19,3) NOT NULL,
    "minimumQuantity" DECIMAL(19,3) NOT NULL,
    "suggestedQuantity" DECIMAL(19,3) NOT NULL,
    "preferredSupplierId" UUID,
    "status" "ReorderRecommendationStatus" NOT NULL DEFAULT 'OPEN',
    "generatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "reorder_recommendations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "purchase_orders_organizationId_status_createdAt_idx" ON "purchase_orders"("organizationId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "purchase_orders_organizationId_supplierId_createdAt_idx" ON "purchase_orders"("organizationId", "supplierId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "purchase_orders_id_organizationId_key" ON "purchase_orders"("id", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "purchase_orders_organizationId_purchaseOrderNumber_key" ON "purchase_orders"("organizationId", "purchaseOrderNumber");

-- CreateIndex
CREATE UNIQUE INDEX "purchase_order_items_id_organizationId_key" ON "purchase_order_items"("id", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "purchase_order_items_organizationId_purchaseOrderId_product_key" ON "purchase_order_items"("organizationId", "purchaseOrderId", "productVariantId");

-- CreateIndex
CREATE INDEX "goods_receipts_organizationId_purchaseOrderId_receivedAt_idx" ON "goods_receipts"("organizationId", "purchaseOrderId", "receivedAt");

-- CreateIndex
CREATE UNIQUE INDEX "goods_receipts_id_organizationId_key" ON "goods_receipts"("id", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "goods_receipts_organizationId_receiptNumber_key" ON "goods_receipts"("organizationId", "receiptNumber");

-- CreateIndex
CREATE UNIQUE INDEX "goods_receipts_organizationId_idempotencyKey_key" ON "goods_receipts"("organizationId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "goods_receipt_items_organizationId_purchaseOrderItemId_idx" ON "goods_receipt_items"("organizationId", "purchaseOrderItemId");

-- CreateIndex
CREATE UNIQUE INDEX "goods_receipt_items_id_organizationId_key" ON "goods_receipt_items"("id", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "goods_receipt_items_organizationId_goodsReceiptId_purchaseO_key" ON "goods_receipt_items"("organizationId", "goodsReceiptId", "purchaseOrderItemId");

-- CreateIndex
CREATE INDEX "supplier_returns_organizationId_supplierId_createdAt_idx" ON "supplier_returns"("organizationId", "supplierId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "supplier_returns_id_organizationId_key" ON "supplier_returns"("id", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "supplier_returns_organizationId_returnNumber_key" ON "supplier_returns"("organizationId", "returnNumber");

-- CreateIndex
CREATE INDEX "supplier_return_items_organizationId_supplierReturnId_idx" ON "supplier_return_items"("organizationId", "supplierReturnId");

-- CreateIndex
CREATE INDEX "supplier_return_items_organizationId_goodsReceiptItemId_idx" ON "supplier_return_items"("organizationId", "goodsReceiptItemId");

-- CreateIndex
CREATE INDEX "purchase_approvals_organizationId_purchaseOrderId_createdAt_idx" ON "purchase_approvals"("organizationId", "purchaseOrderId", "createdAt");

-- CreateIndex
CREATE INDEX "supplier_products_organizationId_productVariantId_isPreferr_idx" ON "supplier_products"("organizationId", "productVariantId", "isPreferred");

-- CreateIndex
CREATE UNIQUE INDEX "supplier_products_organizationId_supplierId_productVariantI_key" ON "supplier_products"("organizationId", "supplierId", "productVariantId");

-- CreateIndex
CREATE UNIQUE INDEX "reorder_rules_organizationId_productVariantId_stockLocation_key" ON "reorder_rules"("organizationId", "productVariantId", "stockLocationId");

-- CreateIndex
CREATE INDEX "reorder_recommendations_organizationId_status_generatedAt_idx" ON "reorder_recommendations"("organizationId", "status", "generatedAt");

-- CreateIndex
CREATE INDEX "reorder_recommendations_organizationId_productVariantId_sto_idx" ON "reorder_recommendations"("organizationId", "productVariantId", "stockLocationId", "status");

-- AddForeignKey
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_supplierId_organizationId_fkey" FOREIGN KEY ("supplierId", "organizationId") REFERENCES "business_contacts"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_stockLocationId_organizationId_fkey" FOREIGN KEY ("stockLocationId", "organizationId") REFERENCES "stock_locations"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_order_items" ADD CONSTRAINT "purchase_order_items_purchaseOrderId_organizationId_fkey" FOREIGN KEY ("purchaseOrderId", "organizationId") REFERENCES "purchase_orders"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_order_items" ADD CONSTRAINT "purchase_order_items_productVariantId_organizationId_fkey" FOREIGN KEY ("productVariantId", "organizationId") REFERENCES "product_variants"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "goods_receipts" ADD CONSTRAINT "goods_receipts_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "goods_receipts" ADD CONSTRAINT "goods_receipts_purchaseOrderId_organizationId_fkey" FOREIGN KEY ("purchaseOrderId", "organizationId") REFERENCES "purchase_orders"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "goods_receipts" ADD CONSTRAINT "goods_receipts_receivedById_fkey" FOREIGN KEY ("receivedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "goods_receipts" ADD CONSTRAINT "goods_receipts_stockLocationId_organizationId_fkey" FOREIGN KEY ("stockLocationId", "organizationId") REFERENCES "stock_locations"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "goods_receipt_items" ADD CONSTRAINT "goods_receipt_items_goodsReceiptId_organizationId_fkey" FOREIGN KEY ("goodsReceiptId", "organizationId") REFERENCES "goods_receipts"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "goods_receipt_items" ADD CONSTRAINT "goods_receipt_items_purchaseOrderItemId_organizationId_fkey" FOREIGN KEY ("purchaseOrderItemId", "organizationId") REFERENCES "purchase_order_items"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_returns" ADD CONSTRAINT "supplier_returns_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_returns" ADD CONSTRAINT "supplier_returns_supplierId_organizationId_fkey" FOREIGN KEY ("supplierId", "organizationId") REFERENCES "business_contacts"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_returns" ADD CONSTRAINT "supplier_returns_purchaseOrderId_organizationId_fkey" FOREIGN KEY ("purchaseOrderId", "organizationId") REFERENCES "purchase_orders"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_returns" ADD CONSTRAINT "supplier_returns_goodsReceiptId_organizationId_fkey" FOREIGN KEY ("goodsReceiptId", "organizationId") REFERENCES "goods_receipts"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_returns" ADD CONSTRAINT "supplier_returns_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_returns" ADD CONSTRAINT "supplier_returns_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_return_items" ADD CONSTRAINT "supplier_return_items_supplierReturnId_organizationId_fkey" FOREIGN KEY ("supplierReturnId", "organizationId") REFERENCES "supplier_returns"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_return_items" ADD CONSTRAINT "supplier_return_items_productVariantId_organizationId_fkey" FOREIGN KEY ("productVariantId", "organizationId") REFERENCES "product_variants"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_return_items" ADD CONSTRAINT "supplier_return_items_goodsReceiptItemId_organizationId_fkey" FOREIGN KEY ("goodsReceiptItemId", "organizationId") REFERENCES "goods_receipt_items"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_approvals" ADD CONSTRAINT "purchase_approvals_purchaseOrderId_organizationId_fkey" FOREIGN KEY ("purchaseOrderId", "organizationId") REFERENCES "purchase_orders"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_approvals" ADD CONSTRAINT "purchase_approvals_approverId_fkey" FOREIGN KEY ("approverId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_products" ADD CONSTRAINT "supplier_products_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_products" ADD CONSTRAINT "supplier_products_supplierId_organizationId_fkey" FOREIGN KEY ("supplierId", "organizationId") REFERENCES "business_contacts"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_products" ADD CONSTRAINT "supplier_products_productVariantId_organizationId_fkey" FOREIGN KEY ("productVariantId", "organizationId") REFERENCES "product_variants"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reorder_rules" ADD CONSTRAINT "reorder_rules_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reorder_rules" ADD CONSTRAINT "reorder_rules_productVariantId_organizationId_fkey" FOREIGN KEY ("productVariantId", "organizationId") REFERENCES "product_variants"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reorder_rules" ADD CONSTRAINT "reorder_rules_stockLocationId_organizationId_fkey" FOREIGN KEY ("stockLocationId", "organizationId") REFERENCES "stock_locations"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reorder_recommendations" ADD CONSTRAINT "reorder_recommendations_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reorder_recommendations" ADD CONSTRAINT "reorder_recommendations_productVariantId_organizationId_fkey" FOREIGN KEY ("productVariantId", "organizationId") REFERENCES "product_variants"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reorder_recommendations" ADD CONSTRAINT "reorder_recommendations_stockLocationId_organizationId_fkey" FOREIGN KEY ("stockLocationId", "organizationId") REFERENCES "stock_locations"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reorder_recommendations" ADD CONSTRAINT "reorder_recommendations_preferredSupplierId_organizationId_fkey" FOREIGN KEY ("preferredSupplierId", "organizationId") REFERENCES "business_contacts"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_totals_valid" CHECK ("subtotal" >= 0 AND "discountTotal" >= 0 AND "taxTotal" >= 0 AND "grandTotal" >= 0 AND "grandTotal" = "subtotal" - "discountTotal" + "taxTotal");
ALTER TABLE "purchase_order_items" ADD CONSTRAINT "purchase_order_items_amounts_valid" CHECK ("orderedQuantity" > 0 AND "unitCost" >= 0 AND "discountAmount" >= 0 AND "taxRate" >= 0 AND "taxRate" <= 1 AND "taxAmount" >= 0 AND "lineTotal" >= 0);
ALTER TABLE "goods_receipt_items" ADD CONSTRAINT "goods_receipt_items_quantity_valid" CHECK ("receivedQuantity" > 0 AND "acceptedQuantity" >= 0 AND "rejectedQuantity" >= 0 AND "receivedQuantity" = "acceptedQuantity" + "rejectedQuantity");
ALTER TABLE "supplier_return_items" ADD CONSTRAINT "supplier_return_items_quantity_valid" CHECK ("quantity" > 0 AND "unitCostSnapshot" >= 0);
ALTER TABLE "supplier_products" ADD CONSTRAINT "supplier_products_settings_valid" CHECK ("minimumOrderQuantity" > 0 AND "leadTimeDays" >= 0 AND ("lastPurchaseCost" IS NULL OR "lastPurchaseCost" >= 0));
ALTER TABLE "reorder_rules" ADD CONSTRAINT "reorder_rules_quantities_valid" CHECK ("minimumQuantity" >= 0 AND "targetQuantity" >= "minimumQuantity");
ALTER TABLE "reorder_recommendations" ADD CONSTRAINT "reorder_recommendations_quantities_valid" CHECK ("currentQuantity" >= 0 AND "incomingQuantity" >= 0 AND "minimumQuantity" >= 0 AND "suggestedQuantity" > 0);
CREATE UNIQUE INDEX "supplier_products_one_preferred_per_variant" ON "supplier_products" ("organizationId", "productVariantId") WHERE "isPreferred" = true;
CREATE UNIQUE INDEX "reorder_recommendations_one_open_per_variant_location" ON "reorder_recommendations" ("organizationId", "productVariantId", "stockLocationId") WHERE "status" = 'OPEN';

INSERT INTO "permissions" ("id", "key", "description", "module")
SELECT gen_random_uuid(), p.key, p.key, 'purchasing'
FROM (VALUES
  ('purchasing.read'), ('purchasing.create'), ('purchasing.update'),
  ('purchasing.submit'), ('purchasing.approve'), ('purchasing.cancel'),
  ('purchasing.receive'), ('purchasing.return'), ('purchasing.restock'),
  ('purchasing.reports.read'), ('purchasing.supplier_products.manage')
) AS p(key)
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "role_permissions" ("roleId", "permissionId")
SELECT r.id, p.id FROM "roles" r JOIN "permissions" p ON p.module = 'purchasing'
WHERE r.name IN ('OWNER', 'ADMIN', 'MANAGER')
   OR (r.name = 'VIEWER' AND p.key = 'purchasing.read')
ON CONFLICT DO NOTHING;
