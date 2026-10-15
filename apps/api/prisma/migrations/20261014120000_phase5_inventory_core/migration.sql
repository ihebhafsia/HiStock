-- CreateEnum
CREATE TYPE "StockMovementType" AS ENUM ('OPENING_STOCK', 'MANUAL_INCREASE', 'MANUAL_DECREASE', 'STOCK_COUNT_CORRECTION', 'REVERSAL');

-- CreateTable
CREATE TABLE "stock_locations" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "code" VARCHAR(40) NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "stock_locations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_balances" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "productVariantId" UUID NOT NULL,
    "stockLocationId" UUID NOT NULL,
    "quantity" DECIMAL(19,3) NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "stock_balances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_operations" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "idempotencyKey" VARCHAR(128) NOT NULL,
    "operationType" VARCHAR(40) NOT NULL,
    "requestHash" CHAR(64) NOT NULL,
    "resultPayload" JSONB,
    "performedById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMPTZ(3),

    CONSTRAINT "inventory_operations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_movements" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "productVariantId" UUID NOT NULL,
    "stockLocationId" UUID NOT NULL,
    "operationId" UUID NOT NULL,
    "movementType" "StockMovementType" NOT NULL,
    "quantityDelta" DECIMAL(19,3) NOT NULL,
    "quantityBefore" DECIMAL(19,3) NOT NULL,
    "quantityAfter" DECIMAL(19,3) NOT NULL,
    "reason" VARCHAR(200) NOT NULL,
    "notes" VARCHAR(1000),
    "reversesMovementId" UUID,
    "performedById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_movements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_outbox_events" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "eventType" VARCHAR(80) NOT NULL,
    "aggregateId" UUID NOT NULL,
    "payload" JSONB NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMPTZ(3),
    "retryCount" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "inventory_outbox_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "stock_locations_id_organizationId_key" ON "stock_locations"("id", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "stock_locations_organizationId_code_key" ON "stock_locations"("organizationId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "stock_balances_organizationId_productVariantId_stockLocatio_key" ON "stock_balances"("organizationId", "productVariantId", "stockLocationId");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_operations_organizationId_idempotencyKey_key" ON "inventory_operations"("organizationId", "idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_operations_id_organizationId_key" ON "inventory_operations"("id", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "stock_movements_reversesMovementId_key" ON "stock_movements"("reversesMovementId");

-- CreateIndex
CREATE INDEX "stock_movements_organizationId_productVariantId_stockLocati_idx" ON "stock_movements"("organizationId", "productVariantId", "stockLocationId", "createdAt", "id");

-- CreateIndex
CREATE INDEX "inventory_outbox_events_processedAt_createdAt_idx" ON "inventory_outbox_events"("processedAt", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "product_variants_id_organizationId_key" ON "product_variants"("id", "organizationId");

-- AddForeignKey
ALTER TABLE "stock_locations" ADD CONSTRAINT "stock_locations_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_balances" ADD CONSTRAINT "stock_balances_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_balances" ADD CONSTRAINT "stock_balances_productVariantId_organizationId_fkey" FOREIGN KEY ("productVariantId", "organizationId") REFERENCES "product_variants"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_balances" ADD CONSTRAINT "stock_balances_stockLocationId_organizationId_fkey" FOREIGN KEY ("stockLocationId", "organizationId") REFERENCES "stock_locations"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_operations" ADD CONSTRAINT "inventory_operations_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_productVariantId_organizationId_fkey" FOREIGN KEY ("productVariantId", "organizationId") REFERENCES "product_variants"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_stockLocationId_organizationId_fkey" FOREIGN KEY ("stockLocationId", "organizationId") REFERENCES "stock_locations"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_operationId_organizationId_fkey" FOREIGN KEY ("operationId", "organizationId") REFERENCES "inventory_operations"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_outbox_events" ADD CONSTRAINT "inventory_outbox_events_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX "stock_locations_single_default_idx" ON "stock_locations"("organizationId") WHERE "isDefault";
ALTER TABLE "stock_balances" ADD CONSTRAINT "stock_balances_nonnegative" CHECK ("quantity" >= 0 AND "version" >= 0);
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_arithmetic" CHECK ("quantityAfter" = "quantityBefore" + "quantityDelta" AND "quantityBefore" >= 0 AND "quantityAfter" >= 0 AND "quantityDelta" <> 0);
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_reversal_fkey" FOREIGN KEY ("reversesMovementId") REFERENCES "stock_movements"("id") ON DELETE RESTRICT;

CREATE FUNCTION prevent_stock_movement_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Committed stock movements are immutable';
END;
$$;
CREATE TRIGGER stock_movements_immutable BEFORE UPDATE OR DELETE ON "stock_movements"
  FOR EACH ROW EXECUTE FUNCTION prevent_stock_movement_mutation();
