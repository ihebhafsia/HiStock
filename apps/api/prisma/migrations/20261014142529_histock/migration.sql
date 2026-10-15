-- DropForeignKey
ALTER TABLE "stock_movements" DROP CONSTRAINT "stock_movements_reversal_fkey";

-- DropIndex
DROP INDEX "products_name_trgm_idx";
