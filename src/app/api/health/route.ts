import { NextResponse } from "next/server";
import { ensureDatabaseReady, prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const checks = {
    databaseUrlSet: Boolean(process.env.DATABASE_URL),
    jwtSecretSet: Boolean(
      process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 16
    ),
    encryptionSecretSet: Boolean(
      process.env.ENCRYPTION_SECRET &&
        process.env.ENCRYPTION_SECRET.length >= 16
    ),
    dbConnected: false,
    userCount: 0,
    error: null as string | null,
  };

  try {
    await ensureDatabaseReady();
    checks.userCount = await prisma.user.count();
    checks.dbConnected = true;
  } catch (err) {
    checks.error = err instanceof Error ? err.message : String(err);
  }

  const ok =
    checks.dbConnected && checks.jwtSecretSet && checks.encryptionSecretSet;

  return NextResponse.json({ ok, checks }, { status: ok ? 200 : 500 });
}
