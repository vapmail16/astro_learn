-- AlterTable
ALTER TABLE "mcq_questions" ADD COLUMN "external_id" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "mcq_questions_external_id_key" ON "mcq_questions"("external_id");
