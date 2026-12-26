/*
  Warnings:

  - Added the required column `encrypted_token` to the `order_confirmations` table without a default value. This is not possible if the table is not empty.
*/

-- AlterTable
ALTER TABLE "order_confirmations" ADD COLUMN "encrypted_token" TEXT NOT NULL;