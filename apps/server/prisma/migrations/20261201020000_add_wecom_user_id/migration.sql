-- AlterTable: 企业微信用户映射（可空唯一，允许多个 NULL）
ALTER TABLE "users" ADD COLUMN "wecomUserId" VARCHAR(64);

-- CreateIndex
CREATE UNIQUE INDEX "users_wecomUserId_key" ON "users"("wecomUserId");
