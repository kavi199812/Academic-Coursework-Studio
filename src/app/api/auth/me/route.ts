import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const inviteRequired = Boolean(process.env.INVITE_CODE?.trim());
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ user: null, inviteRequired });
  }

  return NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      isAdmin: user.isAdmin,
      canUseDefaultKey: user.canUseDefaultKey,
      hasApiKey: Boolean(user.encryptedApiKey),
    },
    inviteRequired,
  });
}
