import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  dbReadyPromise: Promise<void> | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

/**
 * Ensures SQLite tables exist at runtime even if the hosting platform
 * runs builds in a separate container from the runtime filesystem.
 */
export async function ensureDatabaseReady(): Promise<void> {
  if (!globalForPrisma.dbReadyPromise) {
    globalForPrisma.dbReadyPromise = (async () => {
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "User" (
          "id" TEXT NOT NULL PRIMARY KEY,
          "email" TEXT NOT NULL,
          "name" TEXT NOT NULL,
          "passwordHash" TEXT NOT NULL,
          "isAdmin" BOOLEAN NOT NULL DEFAULT false,
          "canUseDefaultKey" BOOLEAN NOT NULL DEFAULT false,
          "encryptedApiKey" TEXT,
          "systemPrompt" TEXT,
          "humanizePrompt" TEXT,
          "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
      `);
      await prisma.$executeRawUnsafe(`
        CREATE UNIQUE INDEX IF NOT EXISTS "User_email_key" ON "User"("email");
      `);

      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "Project" (
          "id" TEXT NOT NULL PRIMARY KEY,
          "userId" TEXT NOT NULL,
          "title" TEXT NOT NULL,
          "moduleCode" TEXT NOT NULL DEFAULT '',
          "targetWords" INTEGER NOT NULL DEFAULT 6000,
          "facts" TEXT NOT NULL DEFAULT '',
          "references" TEXT NOT NULL DEFAULT '',
          "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "Project_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
        );
      `);
      await prisma.$executeRawUnsafe(`
        CREATE INDEX IF NOT EXISTS "Project_userId_idx" ON "Project"("userId");
      `);

      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "Section" (
          "id" TEXT NOT NULL PRIMARY KEY,
          "projectId" TEXT NOT NULL,
          "title" TEXT NOT NULL,
          "content" TEXT NOT NULL DEFAULT '',
          "targetWords" INTEGER NOT NULL DEFAULT 500,
          "instructions" TEXT NOT NULL DEFAULT '',
          "order" INTEGER NOT NULL DEFAULT 0,
          "isReferenceList" BOOLEAN NOT NULL DEFAULT false,
          "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "Section_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
        );
      `);
      await prisma.$executeRawUnsafe(`
        CREATE INDEX IF NOT EXISTS "Section_projectId_order_idx" ON "Section"("projectId", "order");
      `);
    })().catch((err) => {
      globalForPrisma.dbReadyPromise = undefined;
      throw err;
    });
  }

  return globalForPrisma.dbReadyPromise;
}
