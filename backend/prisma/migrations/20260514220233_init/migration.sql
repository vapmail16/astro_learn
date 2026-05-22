-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'LEARNER');

-- CreateEnum
CREATE TYPE "McqStatus" AS ENUM ('draft', 'published');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'LEARNER',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "topics" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "topics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "study_notes" (
    "id" UUID NOT NULL,
    "topic_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "blocks" JSONB NOT NULL DEFAULT '[]',
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "deleted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "study_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "uploads" (
    "id" UUID NOT NULL,
    "owner_user_id" UUID NOT NULL,
    "mime_type" TEXT NOT NULL,
    "byte_size" INTEGER NOT NULL,
    "storage_key" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "uploads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mcq_questions" (
    "id" UUID NOT NULL,
    "note_id" UUID NOT NULL,
    "stem" TEXT NOT NULL,
    "options" TEXT[],
    "correct_index" INTEGER NOT NULL,
    "explanation" TEXT,
    "status" "McqStatus" NOT NULL DEFAULT 'draft',
    "deleted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mcq_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_mcq_cycles" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "scope_key" TEXT NOT NULL,
    "ordered_ids" UUID[],
    "next_index" INTEGER NOT NULL DEFAULT 0,
    "scope_revision" INTEGER NOT NULL DEFAULT 1,
    "cycle_ordinal" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_mcq_cycles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_main_attempts" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "cycle_id" UUID NOT NULL,
    "question_id" UUID NOT NULL,
    "chosen_index" INTEGER NOT NULL,
    "correct" BOOLEAN NOT NULL,
    "client_attempt_id" UUID NOT NULL,
    "started_at_ms" BIGINT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_main_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "study_notes_topic_id_idx" ON "study_notes"("topic_id");

-- CreateIndex
CREATE UNIQUE INDEX "uploads_storage_key_key" ON "uploads"("storage_key");

-- CreateIndex
CREATE INDEX "uploads_owner_user_id_idx" ON "uploads"("owner_user_id");

-- CreateIndex
CREATE INDEX "mcq_questions_note_id_idx" ON "mcq_questions"("note_id");

-- CreateIndex
CREATE INDEX "mcq_questions_status_idx" ON "mcq_questions"("status");

-- CreateIndex
CREATE INDEX "user_mcq_cycles_user_id_idx" ON "user_mcq_cycles"("user_id");

-- CreateIndex
CREATE INDEX "user_mcq_cycles_scope_key_idx" ON "user_mcq_cycles"("scope_key");

-- CreateIndex
CREATE UNIQUE INDEX "user_mcq_cycles_user_id_scope_key_key" ON "user_mcq_cycles"("user_id", "scope_key");

-- CreateIndex
CREATE UNIQUE INDEX "user_main_attempts_client_attempt_id_key" ON "user_main_attempts"("client_attempt_id");

-- CreateIndex
CREATE INDEX "user_main_attempts_user_id_idx" ON "user_main_attempts"("user_id");

-- CreateIndex
CREATE INDEX "user_main_attempts_cycle_id_idx" ON "user_main_attempts"("cycle_id");

-- CreateIndex
CREATE INDEX "user_main_attempts_question_id_idx" ON "user_main_attempts"("question_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_main_attempts_cycle_id_question_id_key" ON "user_main_attempts"("cycle_id", "question_id");

-- AddForeignKey
ALTER TABLE "study_notes" ADD CONSTRAINT "study_notes_topic_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "topics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "uploads" ADD CONSTRAINT "uploads_owner_user_id_fkey" FOREIGN KEY ("owner_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mcq_questions" ADD CONSTRAINT "mcq_questions_note_id_fkey" FOREIGN KEY ("note_id") REFERENCES "study_notes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_mcq_cycles" ADD CONSTRAINT "user_mcq_cycles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_main_attempts" ADD CONSTRAINT "user_main_attempts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_main_attempts" ADD CONSTRAINT "user_main_attempts_cycle_id_fkey" FOREIGN KEY ("cycle_id") REFERENCES "user_mcq_cycles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_main_attempts" ADD CONSTRAINT "user_main_attempts_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "mcq_questions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
