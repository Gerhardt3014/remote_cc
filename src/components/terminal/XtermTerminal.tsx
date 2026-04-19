"use client";

import { useEffect, useRef, useCallback } from "react";
import { io, Socket } from "socket.io-client";

interface XtermTerminalProps {
  token: string;
}

export default function XtermTerminal({ token }: XtermTerminalProps) {
  const terminalRef = useRef<HTMLDivElement>(null);
  const socketRef = useRef<Socket | null>(null);
  const termRef = useRef<any>(null);

  const startTerminal = useCallback(() => {
    if (!socketRef.current) return;
    socketRef.current.emit("terminal:start");
  }, []);

  useEffect(() => {
    if (!terminalRef.current) return;

    let term: any;
    let fitAddon: any;
    let socket: Socket;

    // Dynamic imports for client-side only
    Promise.all([
      import("@xterm/xterm"),
      import("@xterm/addon-fit"),
    ]).then(([{ Terminal }, { FitAddon }]) => {
      // Create Socket.IO connection
      socket = io({
        path: "/api/socketio",
        auth: { token },
      });

      socketRef.current = socket;

      socket.on("connect_error", () => {
        console.error("Socket connection failed");
      });

      // Create terminal
      term = new Terminal({
        cursorBlink: true,
        fontSize: 14,
        fontFamily: "'Geist Mono', Menlo, Monaco, 'Courier New', monospace",
        theme: {
          background: "#1e1e2e",
          foreground: "#cdd6f4",
          cursor: "#f5e0dc",
          selectionBackground: "#585b7066",
        },
      });

      fitAddon = new FitAddon();
      term.loadAddon(fitAddon);
      term.open(terminalRef.current!);
      fitAddon.fit();

      termRef.current = term;

      // Terminal input → server
      term.onData((data: string) => {
        socket.emit("terminal:input", { data });
      });

      // Server output → terminal
      socket.on("terminal:output", ({ data }: { data: string }) => {
        term.write(data);
      });

      socket.on("terminal:ready", () => {
        term.focus();
      });

      socket.on("terminal:exit", ({ code }: { code: number }) => {
        term.write(`\r\n\x1b[90mProcess exited with code ${code}. Press Enter to restart.\x1b[0m\r\n`);
        // Allow restart on Enter
        const disposable = term.onData((data: string) => {
          if (data === "\r") {
            disposable.dispose();
            term.clear();
            socket.emit("terminal:start");
          }
        });
      });

      socket.on("error", ({ message }: { message: string }) => {
        term.write(`\r\n\x1b[31mError: ${message}\x1b[0m\r\n`);
      });

      // Auto-start terminal on connect
      socket.on("connect", () => {
        socket.emit("terminal:start");
      });

      // Resize handling
      const resizeObserver = new ResizeObserver(() => {
        try {
          fitAddon.fit();
          socket.emit("terminal:resize", {
            cols: term.cols,
            rows: term.rows,
          });
        } catch {}
      });
      resizeObserver.observe(terminalRef.current!);
    });

    return () => {
      if (term) term.dispose();
      if (socket) socket.disconnect();
    };
  }, [token]);

  return (
    <div
      ref={terminalRef}
      className="w-full h-full bg-[#1e1e2e] rounded-md overflow-hidden"
      style={{ minHeight: "400px" }}
    />
  );
}
