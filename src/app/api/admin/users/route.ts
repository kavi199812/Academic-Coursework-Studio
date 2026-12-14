import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

const toggleUserSchema = z.object({
  userId: z.string().min(1),
  canUseDefaultKey: z.boolean().optional(),
  isAdmin: z.boolean().optional(),
});

export async function PATCH(req: NextRequest) {
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!currentUser.isAdmin) {
    return NextResponse.json({ error: "Forbidden: Admin only" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = toggleUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const { userId, canUseDefaultKey, isAdmin } = parsed.data;

    // Prevent an admin from accidentally removing their own admin status
    if (userId === currentUser.id && isAdmin === false) {
      return NextResponse.json(
        { error: "You cannot remove your own admin privileges." },
        { status: 400 }
      );
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(canUseDefaultKey !== undefined ? { canUseDefaultKey } : {}),
        ...(isAdmin !== undefined ? { isAdmin } : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        isAdmin: true,
        canUseDefaultKey: true,
      },
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    console.error("Admin update error:", error);
    return NextResponse.json(
      { error: "Failed to update user permissions." },
      { status: 500 }
    );
  }
}
