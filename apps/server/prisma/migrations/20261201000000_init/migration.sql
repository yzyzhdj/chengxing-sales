-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'SALES');
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'DISABLED');
CREATE TYPE "OrderStatus" AS ENUM ('PENDING', 'SIGNED', 'COMPLETED', 'CANCELLED');
CREATE TYPE "CustomerLevel" AS ENUM ('A', 'B', 'C');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "username" VARCHAR(50) NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "name" VARCHAR(30) NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'SALES',
    "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "tokenHash" CHAR(64) NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "customers" (
    "id" TEXT NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "industry" VARCHAR(50),
    "region" VARCHAR(50),
    "source" VARCHAR(30),
    "level" "CustomerLevel" NOT NULL,
    "contactName" VARCHAR(30) NOT NULL,
    "phone" VARCHAR(30) NOT NULL,
    "address" VARCHAR(200),
    "ownerId" TEXT NOT NULL,
    "nextFollowUp" DATE,
    "remark" VARCHAR(1000),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "sales_orders" (
    "id" TEXT NOT NULL,
    "orderNo" VARCHAR(50) NOT NULL,
    "customerId" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "status" "OrderStatus" NOT NULL,
    "signDate" DATE,
    "expectedDate" DATE,
    "productSummary" VARCHAR(500),
    "remark" VARCHAR(1000),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    CONSTRAINT "sales_orders_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "visits" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "visitAt" TIMESTAMP(3) NOT NULL,
    "method" VARCHAR(30) NOT NULL,
    "contactName" VARCHAR(30) NOT NULL,
    "content" VARCHAR(2000) NOT NULL,
    "result" VARCHAR(1000),
    "nextPlan" VARCHAR(1000),
    "nextVisitAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    CONSTRAINT "visits_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "users_username_key" ON "users"("username");
CREATE INDEX "users_status_role_idx" ON "users"("status", "role");
CREATE UNIQUE INDEX "sessions_tokenHash_key" ON "sessions"("tokenHash");
CREATE INDEX "sessions_userId_idx" ON "sessions"("userId");
CREATE INDEX "sessions_expiresAt_idx" ON "sessions"("expiresAt");
CREATE UNIQUE INDEX "customers_code_key" ON "customers"("code");
CREATE INDEX "customers_ownerId_deletedAt_idx" ON "customers"("ownerId", "deletedAt");
CREATE INDEX "customers_level_deletedAt_idx" ON "customers"("level", "deletedAt");
CREATE INDEX "customers_source_deletedAt_idx" ON "customers"("source", "deletedAt");
CREATE INDEX "customers_nextFollowUp_deletedAt_idx" ON "customers"("nextFollowUp", "deletedAt");
CREATE INDEX "customers_createdAt_deletedAt_idx" ON "customers"("createdAt", "deletedAt");
CREATE UNIQUE INDEX "sales_orders_orderNo_key" ON "sales_orders"("orderNo");
CREATE INDEX "sales_orders_customerId_deletedAt_idx" ON "sales_orders"("customerId", "deletedAt");
CREATE INDEX "sales_orders_ownerId_deletedAt_idx" ON "sales_orders"("ownerId", "deletedAt");
CREATE INDEX "sales_orders_status_deletedAt_idx" ON "sales_orders"("status", "deletedAt");
CREATE INDEX "sales_orders_signDate_deletedAt_idx" ON "sales_orders"("signDate", "deletedAt");
CREATE INDEX "sales_orders_createdAt_deletedAt_idx" ON "sales_orders"("createdAt", "deletedAt");
CREATE INDEX "visits_customerId_deletedAt_idx" ON "visits"("customerId", "deletedAt");
CREATE INDEX "visits_ownerId_deletedAt_idx" ON "visits"("ownerId", "deletedAt");
CREATE INDEX "visits_visitAt_deletedAt_idx" ON "visits"("visitAt", "deletedAt");

ALTER TABLE "sessions" ADD CONSTRAINT "sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "customers" ADD CONSTRAINT "customers_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "sales_orders" ADD CONSTRAINT "sales_orders_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "sales_orders" ADD CONSTRAINT "sales_orders_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "visits" ADD CONSTRAINT "visits_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "visits" ADD CONSTRAINT "visits_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
