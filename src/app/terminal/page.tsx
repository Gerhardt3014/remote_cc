"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "./layout";
import ApiKeyDialog from "@/components/settings/ApiKeyDialog";
import XtermTerminal from "@/components/terminal/XtermTerminal";
import FileBrowser from "@/components/files/FileBrowser";
import { Button } from "@/components/ui/button";

export default function TerminalPage() {
  const { userId, username, token } = useAuth();
  const router = useRouter();
  const [showApiKeyDialog, setShowApiKeyDialog] = useState(false);
  const [activeTab, setActiveTab] = useState<"terminal" | "files">("terminal");
  const [sidebarOpen, setSidebarOpen] = useState(true);

  useEffect(() => {
    const hasApiKey = localStorage.getItem("hasApiKey");
    if (hasApiKey !== "1") {
      setShowApiKeyDialog(true);
    }
  }, []);

  function handleLogout() {
    localStorage.removeItem("token");
    localStorage.removeItem("username");
    localStorage.removeItem("hasApiKey");
    router.replace("/login");
  }

  if (!token) return null;

  return (
    <div className="h-screen flex flex-col bg-background">
      {/* Header */}
      <header className="h-12 border-b flex items-center justify-between px-4 shrink-0">
        <div className="flex items-center gap-4">
          <h1 className="font-semibold text-sm">Remote Claude Code</h1>
          <span className="text-xs text-muted-foreground">{username}</span>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            {sidebarOpen ? "隐藏文件" : "显示文件"}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setActiveTab("terminal")}
          >
            终端
          </Button>
          <Button variant="ghost" size="sm" onClick={handleLogout}>
            退出
          </Button>
        </div>
      </header>

      {/* Main content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar: File Browser */}
        {sidebarOpen && (
          <div className="w-72 border-r overflow-y-auto shrink-0">
            <FileBrowser token={token} userId={userId!} />
          </div>
        )}

        {/* Terminal */}
        <div className="flex-1 p-2">
          <XtermTerminal token={token} />
        </div>
      </div>

      {/* API Key Dialog (first login) */}
      <ApiKeyDialog
        open={showApiKeyDialog}
        onSuccess={() => setShowApiKeyDialog(false)}
      />
    </div>
  );
}
