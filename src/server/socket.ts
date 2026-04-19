import { Server } from "socket.io";
import { spawnForUser, get, remove } from "./pty-manager";
import { getDb } from "../lib/db";
import { decrypt } from "../lib/crypto";

function getUserApiKey(
  userId: string
): { apiKey: string; apiUrl: string } | null {
  const db = getDb();
  const user = db
    .prepare(
      "SELECT api_key_enc, api_key_iv, api_key_tag, api_url, has_api_key FROM users WHERE id = ?"
    )
    .get(userId) as {
    api_key_enc: string | null;
    api_key_iv: string | null;
    api_key_tag: string | null;
    api_url: string | null;
    has_api_key: number;
  } | undefined;

  if (!user?.has_api_key || !user.api_key_enc || !user.api_key_iv || !user.api_key_tag) {
    return null;
  }

  try {
    const apiKey = decrypt(user.api_key_enc, user.api_key_iv, user.api_key_tag);
    return { apiKey, apiUrl: user.api_url || "" };
  } catch {
    return null;
  }
}

export function registerTerminalHandlers(io: Server) {
  io.on("connection", (socket) => {
    const userId = socket.data.userId as string;
    console.log(`[socket] user connected: ${userId}`);

    socket.on("terminal:start", async () => {
      console.log(`[terminal:start] userId=${userId}`);
      const keys = getUserApiKey(userId);
      console.log(`[terminal:start] keys=${keys ? 'found' : 'NOT found'}`);
      if (!keys) {
        socket.emit("error", { message: "API Key 未配置，请先在设置中填写" });
        return;
      }

      try {
        const { pty } = await spawnForUser(
          userId,
          keys.apiKey,
          keys.apiUrl,
          80,
          24
        );
        console.log(`[terminal:start] PTY spawned for ${userId}`);

        pty.onData((data) => {
          socket.emit("terminal:output", { data });
        });

        pty.onExit(({ exitCode }) => {
          console.log(`[terminal] PTY exited for ${userId}, code=${exitCode}`);
          socket.emit("terminal:exit", { code: exitCode });
          remove(userId);
        });

        socket.emit("terminal:ready", {});
      } catch (err: any) {
        console.error(`[terminal:start] spawn failed:`, err.message);
        socket.emit("error", { message: `启动终端失败: ${err.message}` });
      }
    });

    socket.on("terminal:input", ({ data }: { data: string }) => {
      const pty = get(userId);
      pty?.write(data);
    });

    socket.on("terminal:resize", ({ cols, rows }: { cols: number; rows: number }) => {
      const pty = get(userId);
      try {
        pty?.resize(cols, rows);
      } catch {}
    });

    socket.on("disconnect", () => {
      const pty = get(userId);
      if (pty) {
        try {
          pty.kill();
        } catch {}
        remove(userId);
      }
    });
  });
}
