import fs from "fs";
import path from "path";

const WORKSPACE_ROOT = path.join(process.cwd(), "workspaces");

export function getWorkspacePath(userId: string): string {
  return path.join(WORKSPACE_ROOT, userId);
}

export function ensureWorkspace(userId: string): string {
  const ws = getWorkspacePath(userId);
  if (!fs.existsSync(ws)) {
    fs.mkdirSync(ws, { recursive: true });
  }
  return ws;
}
