import { spawn } from "@homebridge/node-pty-prebuilt-multiarch";
import type { IPty } from "@homebridge/node-pty-prebuilt-multiarch";

interface UserSession {
  pty: IPty;
  containerId: string | null;
}

const sessions = new Map<string, UserSession>();

function getImageName(): string {
  return process.env.DOCKER_IMAGE || "remote-cc-claude:latest";
}

function getWorkspaceHostPath(userId: string): string {
  // Host path for volume mount
  const base = process.env.WORKSPACE_HOST_PATH || "/home/hgh/hu.guanghua/remote_cc/workspaces";
  return `${base}/${userId}`;
}

/**
 * Ensure a Docker container exists for the user. Returns container ID.
 * If container already exists and running, returns its ID.
 */
async function ensureContainer(userId: string): Promise<string> {
  const { execFile } = require("child_process");
  const execAsync = (cmd: string, args: string[]) =>
    new Promise<string>((resolve, reject) => {
      execFile(cmd, args, { timeout: 30000 }, (err: any, stdout: string) => {
        if (err) reject(err);
        else resolve(stdout.trim());
      });
    });

  const containerName = `cc-${userId}`;

  // Check if container exists
  try {
    const existing = await execAsync("docker", [
      "ps", "-aq", "-f", `name=${containerName}`,
    ]);
    if (existing) {
      // Check if running
      const running = await execAsync("docker", [
        "ps", "-q", "-f", `name=${containerName}`,
      ]);
      if (running) {
        return containerName;
      }
      // Start stopped container
      await execAsync("docker", ["start", containerName]);
      return containerName;
    }
  } catch {
    // Docker not available or other error, fallback to direct mode
    return "";
  }

  // Create workspace dir on host
  const fs = require("fs");
  const workspaceHost = getWorkspaceHostPath(userId);
  fs.mkdirSync(workspaceHost, { recursive: true });

  // Create new container
  try {
    await execAsync("docker", [
      "run",
      "-d",
      "--name", containerName,
      "-v", `${workspaceHost}:/workspace`,
      "--memory=1g",
      "--cpus=1",
      "--restart=unless-stopped",
      getImageName(),
      "sleep", "infinity",
    ]);
    return containerName;
  } catch {
    return "";
  }
}

/**
 * Spawn a PTY that runs claude inside the user's Docker container (or directly if Docker unavailable).
 */
export async function spawnForUser(
  userId: string,
  apiKey: string,
  apiUrl: string,
  cols: number,
  rows: number
): Promise<{ pty: IPty; containerId: string | null }> {
  const containerId = await ensureContainer(userId);

  let pty: IPty;

  if (containerId) {
    // Docker mode: exec claude inside container
    pty = spawn("docker", [
      "exec",
      "-i",
      "-e", `ANTHROPIC_API_KEY=${apiKey}`,
      "-e", `ANTHROPIC_BASE_URL=${apiUrl}`,
      containerId,
      "claude",
    ], {
      name: "xterm-256color",
      cols,
      rows,
      cwd: process.cwd(),
      env: {
        ...process.env,
        TERM: "xterm-256color",
      } as Record<string, string>,
    });
  } else {
    // Fallback: direct mode (no Docker)
    const { ensureWorkspace } = require("../lib/workspace");
    const workspaceDir = ensureWorkspace(userId);

    pty = spawn("claude", [], {
      name: "xterm-256color",
      cols,
      rows,
      cwd: workspaceDir,
      env: {
        ...process.env,
        HOME: workspaceDir,
        ANTHROPIC_API_KEY: apiKey,
        ANTHROPIC_BASE_URL: apiUrl || process.env.ANTHROPIC_BASE_URL || "",
        TERM: "xterm-256color",
      } as Record<string, string>,
    });
  }

  sessions.set(userId, { pty, containerId });
  return { pty, containerId };
}

export function get(userId: string): IPty | undefined {
  return sessions.get(userId)?.pty;
}

export function remove(userId: string) {
  sessions.delete(userId);
}

export function killAll() {
  for (const [, session] of sessions) {
    try {
      session.pty.kill();
    } catch {}
  }
  sessions.clear();
}

/**
 * Remove a user's Docker container (called when user account is deleted or cleanup)
 */
export async function removeContainer(userId: string): Promise<void> {
  const { execFile } = require("child_process");
  const execAsync = (cmd: string, args: string[]) =>
    new Promise<void>((resolve, reject) => {
      execFile(cmd, args, { timeout: 15000 }, (err: any) => {
        if (err) reject(err);
        else resolve();
      });
    });

  const containerName = `cc-${userId}`;
  try {
    await execAsync("docker", ["rm", "-f", containerName]);
  } catch {}
}
