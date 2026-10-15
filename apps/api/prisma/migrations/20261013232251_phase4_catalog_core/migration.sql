-- CreateEnum
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE TYPE "ProductType" AS ENUM ('SIMPLE', 'VARIABLE', 'SERVICE');

-- CreateEnum
CREATE TYPE "ProductStatus" AS ENUM ('DRAFT', 'ACTIVE', 'ARCHIVED');

-- CreateTable
CREATE TABLE "categories" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "slug" VARCHAR(160) NOT NULL,
    "description" VARCHAR(1000),
    "parentId" UUID,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "deletedAt" TIMESTAMPTZ(3),

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "units_of_measure" (
    "id" UUID NOT NULL,
    "organizationId" UUID,
    "name" VARCHAR(80) NOT NULL,
    "symbol" VARCHAR(20) NOT NULL,
    "precision" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "units_of_measure_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "products" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "categoryId" UUID,
    "name" VARCHAR(200) NOT NULL,
    "description" VARCHAR(4000),
    "brand" VARCHAR(120),
    "productType" "ProductType" NOT NULL DEFAULT 'SIMPLE',
    "status" "ProductStatus" NOT NULL DEFAULT 'DRAFT',
    "baseUnitId" UUID NOT NULL,
    "trackInventory" BOOLEAN NOT NULL DEFAULT true,
    "isTaxable" BOOLEAN NOT NULL DEFAULT false,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "deletedAt" TIMESTAMPTZ(3),

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_variants" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "sku" VARCHAR(100) NOT NULL,
    "barcode" VARCHAR(160),
    "name" VARCHAR(160) NOT NULL,
    "attributes" JSONB NOT NULL DEFAULT '{}',
    "salePrice" DECIMAL(19,3) NOT NULL,
    "referenceCost" DECIMAL(19,3) NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "product_variants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_attributes" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "type" VARCHAR(30) NOT NULL DEFAULT 'TEXT',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_attributes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_attribute_values" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "attributeId" UUID NOT NULL,
    "value" VARCHAR(160) NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "product_attribute_values_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "categories_organizationId_parentId_isActive_idx" ON "categories"("organizationId", "parentId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "categories_organizationId_slug_key" ON "categories"("organizationId", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "categories_id_organizationId_key" ON "categories"("id", "organizationId");

-- CreateIndex
CREATE INDEX "units_of_measure_organizationId_symbol_idx" ON "units_of_measure"("organizationId", "symbol");

-- CreateIndex
CREATE UNIQUE INDEX "units_of_measure_id_organizationId_key" ON "units_of_measure"("id", "organizationId");

-- CreateIndex
CREATE INDEX "products_organizationId_status_createdAt_id_idx" ON "products"("organizationId", "status", "createdAt", "id");

-- CreateIndex
CREATE INDEX "products_organizationId_categoryId_status_idx" ON "products"("organizationId", "categoryId", "status");

-- CreateIndex
CREATE INDEX "products_organizationId_name_idx" ON "products"("organizationId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "products_id_organizationId_key" ON "products"("id", "organizationId");

-- CreateIndex
CREATE INDEX "product_variants_organizationId_productId_isActive_idx" ON "product_variants"("organizationId", "productId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "product_variants_organizationId_sku_key" ON "product_variants"("organizationId", "sku");

-- CreateIndex
CREATE UNIQUE INDEX "product_variants_organizationId_barcode_key" ON "product_variants"("organizationId", "barcode");

-- CreateIndex
CREATE UNIQUE INDEX "product_attributes_id_organizationId_key" ON "product_attributes"("id", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "product_attributes_organizationId_name_key" ON "product_attributes"("organizationId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "product_attribute_values_attributeId_value_key" ON "product_attribute_values"("attributeId", "value");

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_parentId_organizationId_fkey" FOREIGN KEY ("parentId", "organizationId") REFERENCES "categories"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "units_of_measure" ADD CONSTRAINT "units_of_measure_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_categoryId_organizationId_fkey" FOREIGN KEY ("categoryId", "organizationId") REFERENCES "categories"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_baseUnitId_fkey" FOREIGN KEY ("baseUnitId") REFERENCES "units_of_measure"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_variants" ADD CONSTRAINT "product_variants_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_variants" ADD CONSTRAINT "product_variants_productId_organizationId_fkey" FOREIGN KEY ("productId", "organizationId") REFERENCES "products"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_attributes" ADD CONSTRAINT "product_attributes_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_attribute_values" ADD CONSTRAINT "product_attribute_values_attributeId_organizationId_fkey" FOREIGN KEY ("attributeId", "organizationId") REFERENCES "product_attributes"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "product_variants" ADD CONSTRAINT "product_variants_prices_nonnegative" CHECK ("salePrice" >= 0 AND "referenceCost" >= 0);
CREATE UNIQUE INDEX "product_variants_one_default_per_product" ON "product_variants"("productId") WHERE "isDefault" = true;
CREATE INDEX "products_name_trgm_idx" ON "products" USING gin ("name" gin_trgm_ops);

INSERT INTO "units_of_measure" ("id", "name", "symbol", "precision") VALUES
('00000000-0000-4000-8000-000000000001', 'Piece', 'pcs', 0),
('00000000-0000-4000-8000-000000000002', 'Kilogram', 'kg', 3),
('00000000-0000-4000-8000-000000000003', 'Gram', 'g', 0),
('00000000-0000-4000-8000-000000000004', 'Liter', 'L', 3),
('00000000-0000-4000-8000-000000000005', 'Meter', 'm', 3),
('00000000-0000-4000-8000-000000000006', 'Box', 'box', 0);

INSERT INTO "permissions" ("id", "key", "description", "module")
SELECT gen_random_uuid(), key, key, split_part(key, '.', 1)
FROM unnest(ARRAY['categories.read','categories.manage','variants.manage','products.import','products.export','products.manage_images','products.view_cost']) AS key
ON CONFLICT ("key") DO NOTHING;
INSERT INTO "role_permissions" ("roleId", "permissionId")
SELECT r.id, p.id FROM "roles" r CROSS JOIN "permissions" p
WHERE p.key IN ('categories.read','categories.manage','variants.manage','products.import','products.export','products.manage_images','products.view_cost')
AND (r.name IN ('OWNER','ADMIN','MANAGER') OR (r.name IN ('CASHIER','VIEWER') AND p.key = 'categories.read'))
ON CONFLICT DO NOTHING;
