-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "appliedPromotionId" TEXT,
ADD COLUMN     "discountAmount" DECIMAL(10,2);

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_appliedPromotionId_fkey" FOREIGN KEY ("appliedPromotionId") REFERENCES "Promotion"("id") ON DELETE SET NULL ON UPDATE CASCADE;
