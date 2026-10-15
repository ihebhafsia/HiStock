-- CreateEnum
CREATE TYPE "BusinessContactType" AS ENUM ('INDIVIDUAL', 'COMPANY');

-- CreateEnum
CREATE TYPE "BusinessContactStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "BusinessContactRole" AS ENUM ('CUSTOMER', 'SUPPLIER');

-- CreateEnum
CREATE TYPE "ContactCustomFieldType" AS ENUM ('TEXT', 'NUMBER', 'DATE', 'BOOLEAN', 'SELECT');

-- CreateEnum
CREATE TYPE "ContactImportStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');

-- CreateTable
CREATE TABLE "business_contacts" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "type" "BusinessContactType" NOT NULL,
    "displayName" VARCHAR(200) NOT NULL,
    "legalName" VARCHAR(200),
    "firstName" VARCHAR(100),
    "lastName" VARCHAR(100),
    "email" CITEXT,
    "phone" VARCHAR(40),
    "alternatePhone" VARCHAR(40),
    "website" VARCHAR(500),
    "taxIdentifier" VARCHAR(100),
    "registrationNumber" VARCHAR(100),
    "preferredLanguage" VARCHAR(12),
    "currency" VARCHAR(3),
    "status" "BusinessContactStatus" NOT NULL DEFAULT 'ACTIVE',
    "notes" VARCHAR(4000),
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "deletedAt" TIMESTAMPTZ(3),

    CONSTRAINT "business_contacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contact_roles" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "contactId" UUID NOT NULL,
    "role" "BusinessContactRole" NOT NULL,

    CONSTRAINT "contact_roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contact_addresses" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "contactId" UUID NOT NULL,
    "label" VARCHAR(80) NOT NULL,
    "addressLine1" VARCHAR(300) NOT NULL,
    "addressLine2" VARCHAR(300),
    "city" VARCHAR(120),
    "region" VARCHAR(120),
    "postalCode" VARCHAR(30),
    "country" VARCHAR(2) NOT NULL,
    "isDefaultBilling" BOOLEAN NOT NULL DEFAULT false,
    "isDefaultShipping" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "contact_addresses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contact_people" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "businessContactId" UUID NOT NULL,
    "fullName" VARCHAR(160) NOT NULL,
    "jobTitle" VARCHAR(120),
    "email" CITEXT,
    "phone" VARCHAR(40),
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "notes" VARCHAR(1000),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "contact_people_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contact_financial_settings" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "contactId" UUID NOT NULL,
    "paymentTermsDays" INTEGER NOT NULL DEFAULT 0,
    "creditLimit" DECIMAL(19,3),
    "currency" VARCHAR(3) NOT NULL,
    "taxExempt" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "contact_financial_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contact_tags" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "color" VARCHAR(9) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contact_tags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contact_tag_assignments" (
    "organizationId" UUID NOT NULL,
    "contactId" UUID NOT NULL,
    "tagId" UUID NOT NULL,

    CONSTRAINT "contact_tag_assignments_pkey" PRIMARY KEY ("organizationId","contactId","tagId")
);

-- CreateTable
CREATE TABLE "contact_custom_field_definitions" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "key" VARCHAR(80) NOT NULL,
    "label" VARCHAR(120) NOT NULL,
    "type" "ContactCustomFieldType" NOT NULL,
    "options" JSONB,
    "required" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contact_custom_field_definitions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contact_custom_field_values" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "contactId" UUID NOT NULL,
    "definitionId" UUID NOT NULL,
    "value" JSONB NOT NULL,

    CONSTRAINT "contact_custom_field_values_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contact_activities" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "contactId" UUID NOT NULL,
    "actorId" UUID NOT NULL,
    "activityType" VARCHAR(80) NOT NULL,
    "description" VARCHAR(1000) NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contact_activities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contact_import_jobs" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "createdById" UUID NOT NULL,
    "status" "ContactImportStatus" NOT NULL DEFAULT 'PENDING',
    "sourceFileKey" VARCHAR(500) NOT NULL,
    "totalRows" INTEGER NOT NULL DEFAULT 0,
    "processedRows" INTEGER NOT NULL DEFAULT 0,
    "failedRows" INTEGER NOT NULL DEFAULT 0,
    "errorReportKey" VARCHAR(500),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMPTZ(3),

    CONSTRAINT "contact_import_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "business_contacts_organizationId_status_displayName_id_idx" ON "business_contacts"("organizationId", "status", "displayName", "id");

-- CreateIndex
CREATE INDEX "business_contacts_organizationId_createdAt_id_idx" ON "business_contacts"("organizationId", "createdAt", "id");

-- CreateIndex
CREATE INDEX "business_contacts_organizationId_email_idx" ON "business_contacts"("organizationId", "email");

-- CreateIndex
CREATE INDEX "business_contacts_organizationId_phone_idx" ON "business_contacts"("organizationId", "phone");

-- CreateIndex
CREATE INDEX "business_contacts_organizationId_taxIdentifier_idx" ON "business_contacts"("organizationId", "taxIdentifier");

-- CreateIndex
CREATE UNIQUE INDEX "business_contacts_id_organizationId_key" ON "business_contacts"("id", "organizationId");

-- CreateIndex
CREATE INDEX "contact_roles_organizationId_role_contactId_idx" ON "contact_roles"("organizationId", "role", "contactId");

-- CreateIndex
CREATE UNIQUE INDEX "contact_roles_organizationId_contactId_role_key" ON "contact_roles"("organizationId", "contactId", "role");

-- CreateIndex
CREATE INDEX "contact_addresses_organizationId_contactId_city_idx" ON "contact_addresses"("organizationId", "contactId", "city");

-- CreateIndex
CREATE UNIQUE INDEX "contact_addresses_id_organizationId_key" ON "contact_addresses"("id", "organizationId");

-- CreateIndex
CREATE INDEX "contact_people_organizationId_businessContactId_idx" ON "contact_people"("organizationId", "businessContactId");

-- CreateIndex
CREATE UNIQUE INDEX "contact_people_id_organizationId_key" ON "contact_people"("id", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "contact_financial_settings_organizationId_contactId_key" ON "contact_financial_settings"("organizationId", "contactId");

-- CreateIndex
CREATE UNIQUE INDEX "contact_financial_settings_contactId_organizationId_key" ON "contact_financial_settings"("contactId", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "contact_tags_id_organizationId_key" ON "contact_tags"("id", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "contact_tags_organizationId_name_key" ON "contact_tags"("organizationId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "contact_custom_field_definitions_id_organizationId_key" ON "contact_custom_field_definitions"("id", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "contact_custom_field_definitions_organizationId_key_key" ON "contact_custom_field_definitions"("organizationId", "key");

-- CreateIndex
CREATE UNIQUE INDEX "contact_custom_field_values_organizationId_contactId_defini_key" ON "contact_custom_field_values"("organizationId", "contactId", "definitionId");

-- CreateIndex
CREATE INDEX "contact_activities_organizationId_contactId_createdAt_id_idx" ON "contact_activities"("organizationId", "contactId", "createdAt", "id");

-- CreateIndex
CREATE INDEX "contact_import_jobs_organizationId_createdAt_id_idx" ON "contact_import_jobs"("organizationId", "createdAt", "id");

-- AddForeignKey
ALTER TABLE "business_contacts" ADD CONSTRAINT "business_contacts_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_contacts" ADD CONSTRAINT "business_contacts_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_roles" ADD CONSTRAINT "contact_roles_contactId_organizationId_fkey" FOREIGN KEY ("contactId", "organizationId") REFERENCES "business_contacts"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_addresses" ADD CONSTRAINT "contact_addresses_contactId_organizationId_fkey" FOREIGN KEY ("contactId", "organizationId") REFERENCES "business_contacts"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_people" ADD CONSTRAINT "contact_people_businessContactId_organizationId_fkey" FOREIGN KEY ("businessContactId", "organizationId") REFERENCES "business_contacts"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_financial_settings" ADD CONSTRAINT "contact_financial_settings_contactId_organizationId_fkey" FOREIGN KEY ("contactId", "organizationId") REFERENCES "business_contacts"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_tags" ADD CONSTRAINT "contact_tags_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_tag_assignments" ADD CONSTRAINT "contact_tag_assignments_contactId_organizationId_fkey" FOREIGN KEY ("contactId", "organizationId") REFERENCES "business_contacts"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_tag_assignments" ADD CONSTRAINT "contact_tag_assignments_tagId_organizationId_fkey" FOREIGN KEY ("tagId", "organizationId") REFERENCES "contact_tags"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_custom_field_definitions" ADD CONSTRAINT "contact_custom_field_definitions_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_custom_field_values" ADD CONSTRAINT "contact_custom_field_values_contactId_organizationId_fkey" FOREIGN KEY ("contactId", "organizationId") REFERENCES "business_contacts"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_custom_field_values" ADD CONSTRAINT "contact_custom_field_values_definitionId_organizationId_fkey" FOREIGN KEY ("definitionId", "organizationId") REFERENCES "contact_custom_field_definitions"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_activities" ADD CONSTRAINT "contact_activities_contactId_organizationId_fkey" FOREIGN KEY ("contactId", "organizationId") REFERENCES "business_contacts"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_activities" ADD CONSTRAINT "contact_activities_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_import_jobs" ADD CONSTRAINT "contact_import_jobs_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_import_jobs" ADD CONSTRAINT "contact_import_jobs_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Enforce one default of each kind without limiting the number of addresses.
CREATE UNIQUE INDEX "contact_addresses_one_billing_default" ON "contact_addresses" ("organizationId", "contactId") WHERE "isDefaultBilling" = true;
CREATE UNIQUE INDEX "contact_addresses_one_shipping_default" ON "contact_addresses" ("organizationId", "contactId") WHERE "isDefaultShipping" = true;
CREATE UNIQUE INDEX "contact_people_one_primary" ON "contact_people" ("organizationId", "businessContactId") WHERE "isPrimary" = true;
ALTER TABLE "contact_financial_settings" ADD CONSTRAINT "contact_financial_terms_valid" CHECK ("paymentTermsDays" >= 0 AND ("creditLimit" IS NULL OR "creditLimit" >= 0));

-- Backfill permissions for existing organizations and their default roles.
INSERT INTO "permissions" ("id", "key", "description", "module")
SELECT gen_random_uuid(), p.key, p.key, 'contacts'
FROM (VALUES
  ('contacts.read'), ('contacts.create'), ('contacts.update'), ('contacts.archive'),
  ('contacts.export'), ('contacts.import'), ('contacts.financial.read'),
  ('contacts.financial.update'), ('contacts.settings.manage')
) AS p(key)
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "role_permissions" ("roleId", "permissionId")
SELECT r.id, p.id FROM "roles" r JOIN "permissions" p ON p.module = 'contacts'
WHERE r.name IN ('OWNER', 'ADMIN')
   OR (r.name = 'MANAGER' AND p.key <> 'contacts.settings.manage')
   OR (r.name IN ('CASHIER', 'VIEWER') AND p.key = 'contacts.read')
ON CONFLICT DO NOTHING;
