import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { verifyToken } from "@/lib/jwt";
import fs from "fs";
import path from "path";

const WORKSPACE_ROOT = path.join(process.cwd(), "workspaces");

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

function sanitizePath(userId: string, requestedPath: string): string {
  const workspaceRoot = path.resolve(WORKSPACE_ROOT, userId);
  const resolved = path.resolve(workspaceRoot, requestedPath || ".");
  if (!resolved.startsWith(workspaceRoot)) {
    throw new Error("Path traversal detected");
  }
  return resolved;
}

interface FileEntry {
  name: string;
  path: string;
  isDirectory: boolean;
  size: number;
  modified: string;
}

function listDir(dirPath: string, relPath: string): FileEntry[] {
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  return entries
    .filter((e) => !e.name.startsWith("."))
    .map((e) => {
      const fullPath = path.join(dirPath, e.name);
      const stat = fs.statSync(fullPath);
      return {
        name: e.name,
        path: path.join(relPath, e.name),
        isDirectory: e.isDirectory(),
        size: stat.size,
        modified: stat.mtime.toISOString(),
      };
    })
    .sort((a, b) => {
      if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
}

// GET: list files
export async function GET(req: NextRequest) {
  const userId = getUserId(req);
  if (!userId) {
    return NextResponse.json({ error: "未授权" }, { status: 401 });
  }

  const dirPath = req.nextUrl.searchParams.get("path") || ".";
  try {
    const resolved = sanitizePath(userId, dirPath);
    if (!fs.existsSync(resolved)) {
      return NextResponse.json({ files: [], currentPath: dirPath });
    }
    const files = listDir(resolved, dirPath === "." ? "" : dirPath);
    return NextResponse.json({ files, currentPath: dirPath });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}

// POST: upload file
export async function POST(req: NextRequest) {
  const userId = getUserId(req);
  if (!userId) {
    return NextResponse.json({ error: "未授权" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File;
    const dirPath = (formData.get("path") as string) || ".";

    if (!file) {
      return NextResponse.json({ error: "没有文件" }, { status: 400 });
    }

    const resolved = sanitizePath(userId, dirPath);
    if (!fs.existsSync(resolved)) {
      fs.mkdirSync(resolved, { recursive: true });
    }

    const filePath = path.join(resolved, file.name);
    const buffer = Buffer.from(await file.arrayBuffer());
    fs.writeFileSync(filePath, buffer);

    return NextResponse.json({ success: true, name: file.name });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}

// DELETE: delete file
export async function DELETE(req: NextRequest) {
  const userId = getUserId(req);
  if (!userId) {
    return NextResponse.json({ error: "未授权" }, { status: 401 });
  }

  const filePath = req.nextUrl.searchParams.get("path");
  if (!filePath) {
    return NextResponse.json({ error: "缺少路径" }, { status: 400 });
  }

  try {
    const resolved = sanitizePath(userId, filePath);
    if (!fs.existsSync(resolved)) {
      return NextResponse.json({ error: "文件不存在" }, { status: 404 });
    }
    const stat = fs.statSync(resolved);
    if (stat.isDirectory()) {
      fs.rmSync(resolved, { recursive: true });
    } else {
      fs.unlinkSync(resolved);
    }
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
