import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma, ensureDatabaseReady } from "@/lib/db";
import { hashPassword, setSessionCookie, signSessionToken } from "@/lib/auth";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  inviteCode: z.string().optional().default(""),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid registration data" },
        { status: 400 }
      );
    }

    const { name, email, password, inviteCode } = parsed.data;

    const requiredInviteCode = process.env.INVITE_CODE?.trim();
    if (requiredInviteCode && inviteCode.trim() !== requiredInviteCode) {
      return NextResponse.json(
        { error: "Invalid or missing invite code." },
        { status: 403 }
      );
    }

    await ensureDatabaseReady();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const userCount = await prisma.user.count();
    const isFirstUser = userCount === 0;

    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        isAdmin: isFirstUser,
        canUseDefaultKey: isFirstUser,
      },
      select: {
        id: true,
        name: true,
        email: true,
        isAdmin: true,
        canUseDefaultKey: true,
      },
    });

    const token = await signSessionToken({
      userId: user.id,
      email: user.email,
      isAdmin: user.isAdmin,
    });
    await setSessionCookie(token);

    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    console.error("Register error:", error);
    return NextResponse.json(
      { error: "Unable to create account. Please try again." },
      { status: 500 }
    );
  }
}
