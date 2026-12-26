-- CreateEnum
CREATE TYPE "DishCategory" AS ENUM ('starter', 'main_course', 'dessert', 'snack', 'beverage', 'other');

-- AlterTable
ALTER TABLE "dishes" ADD COLUMN     "category" "DishCategory" NOT NULL DEFAULT 'other';

-- CreateIndex
CREATE INDEX "dishes_category_price_idx" ON "dishes"("category", "price");
