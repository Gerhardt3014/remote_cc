import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/jwt";
import fs from "fs";
import path from "path";

const WORKSPACE_ROOT = path.join(process.cwd(), "workspaces");

function sanitizePath(userId: string, requestedPath: string): string {
  const workspaceRoot = path.resolve(WORKSPACE_ROOT, userId);
  const resolved = path.resolve(workspaceRoot, requestedPath || ".");
  if (!resolved.startsWith(workspaceRoot)) {
    throw new Error("Path traversal detected");
  }
  return resolved;
}

export async function GET(req: NextRequest) {
  // Support both header and query param for token
  const token =
    req.nextUrl.searchParams.get("token") ||
    req.headers.get("authorization")?.slice(7);

  if (!token) {
    return NextResponse.json({ error: "未授权" }, { status: 401 });
  }

  let userId: string;
  try {
    const payload = verifyToken(token);
    userId = payload.userId;
  } catch {
    return NextResponse.json({ error: "未授权" }, { status: 401 });
  }

  const filePath = req.nextUrl.searchParams.get("path");
  if (!filePath) {
    return NextResponse.json({ error: "缺少路径" }, { status: 400 });
  }

  try {
    const resolved = sanitizePath(userId, filePath);
    if (!fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
      return NextResponse.json({ error: "文件不存在" }, { status: 404 });
    }

    const fileName = path.basename(resolved);
    const buffer = fs.readFileSync(resolved);

    return new NextResponse(buffer, {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="${fileName}"`,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
