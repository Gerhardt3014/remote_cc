import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { encrypt } from "@/lib/crypto";
import { verifyToken } from "@/lib/jwt";

function getUserId(req: NextRequest): string | null {
  const auth = req.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) return null;
  try {
    const payload = verifyToken(auth.slice(7));
    return payload.userId;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const userId = getUserId(req);
  if (!userId) {
    return NextResponse.json({ error: "未授权" }, { status: 401 });
  }

  const db = getDb();
  const user = db
    .prepare("SELECT has_api_key FROM users WHERE id = ?")
    .get(userId) as { has_api_key: number } | undefined;

  return NextResponse.json({ hasApiKey: !!user?.has_api_key });
}

export async function PUT(req: NextRequest) {
  const userId = getUserId(req);
  if (!userId) {
    return NextResponse.json({ error: "未授权" }, { status: 401 });
  }

  const { apiKey, apiUrl } = await req.json();
  if (!apiKey) {
    return NextResponse.json(
      { error: "API Key 不能为空" },
      { status: 400 }
    );
  }

  const { encrypted, iv, tag } = encrypt(apiKey);
  const db = getDb();
  db.prepare(
    `UPDATE users SET api_key_enc = ?, api_key_iv = ?, api_key_tag = ?,
     api_url = ?, has_api_key = 1 WHERE id = ?`
  ).run(encrypted, iv, tag, apiUrl || null, userId);

  return NextResponse.json({ success: true });
}
