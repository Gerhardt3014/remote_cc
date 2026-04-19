"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";

interface FileEntry {
  name: string;
  path: string;
  isDirectory: boolean;
  size: number;
  modified: string;
}

interface FileBrowserProps {
  token: string;
  userId: string;
}

export default function FileBrowser({ token, userId }: FileBrowserProps) {
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [currentPath, setCurrentPath] = useState(".");
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchFiles = useCallback(
    async (dirPath: string = ".") => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/files?path=${encodeURIComponent(dirPath)}`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        const data = await res.json();
        setFiles(data.files || []);
        setCurrentPath(dirPath);
      } catch {
        console.error("Failed to fetch files");
      } finally {
        setLoading(false);
      }
    },
    [token]
  );

  useEffect(() => {
    fetchFiles(".");
  }, [fetchFiles]);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append("file", file);
    formData.append("path", currentPath);

    try {
      const res = await fetch("/api/files", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      if (res.ok) {
        fetchFiles(currentPath);
      }
    } catch {
      console.error("Upload failed");
    }
    e.target.value = "";
  }

  function handleDownload(filePath: string) {
    window.open(
      `/api/files/download?path=${encodeURIComponent(filePath)}&token=${token}`,
      "_blank"
    );
  }

  async function handleDelete(filePath: string) {
    if (!confirm("确定删除此文件？")) return;
    try {
      const res = await fetch(
        `/api/files?path=${encodeURIComponent(filePath)}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (res.ok) {
        fetchFiles(currentPath);
      }
    } catch {
      console.error("Delete failed");
    }
  }

  function navigateTo(dirPath: string) {
    fetchFiles(dirPath);
  }

  function goUp() {
    if (currentPath === ".") return;
    const parent = currentPath.split("/").slice(0, -1).join("/") || ".";
    navigateTo(parent);
  }

  function formatSize(bytes: number): string {
    if (bytes === 0) return "0 B";
    const units = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
  }

  const pathParts = currentPath === "." ? [] : currentPath.split("/");

  return (
    <div className="flex flex-col h-full">
      {/* Breadcrumb */}
      <div className="p-2 border-b text-xs flex items-center gap-1 flex-wrap">
        <button
          onClick={() => navigateTo(".")}
          className="text-primary hover:underline"
        >
          ~
        </button>
        {pathParts.map((part, i) => (
          <span key={i} className="flex items-center gap-1">
            <span className="text-muted-foreground">/</span>
            <button
              onClick={() =>
                navigateTo(pathParts.slice(0, i + 1).join("/"))
              }
              className="text-primary hover:underline"
            >
              {part}
            </button>
          </span>
        ))}
      </div>

      {/* Upload button */}
      <div className="p-2 border-b">
        <Button
          variant="outline"
          size="sm"
          className="w-full text-xs"
          onClick={() => fileInputRef.current?.click()}
        >
          上传文件
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={handleUpload}
        />
      </div>

      {/* File list */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="p-4 text-center text-sm text-muted-foreground">
            加载中...
          </div>
        ) : (
          <>
            {currentPath !== "." && (
              <button
                onClick={goUp}
                className="w-full text-left px-3 py-2 text-sm hover:bg-muted flex items-center gap-2"
              >
                <span className="text-muted-foreground">..</span>
              </button>
            )}
            {files.length === 0 && currentPath === "." && (
              <div className="p-4 text-center text-sm text-muted-foreground">
                工作空间为空
              </div>
            )}
            {files.map((file) => (
              <div
                key={file.path}
                className="px-3 py-2 text-sm hover:bg-muted flex items-center justify-between group"
              >
                <button
                  onClick={() =>
                    file.isDirectory
                      ? navigateTo(file.path)
                      : handleDownload(file.path)
                  }
                  className="flex items-center gap-2 text-left flex-1 min-w-0"
                >
                  <span className="shrink-0">
                    {file.isDirectory ? "📁" : "📄"}
                  </span>
                  <span className="truncate">{file.name}</span>
                  {!file.isDirectory && (
                    <span className="text-xs text-muted-foreground shrink-0">
                      {formatSize(file.size)}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => handleDelete(file.path)}
                  className="opacity-0 group-hover:opacity-100 text-xs text-destructive hover:underline shrink-0 ml-2"
                >
                  删除
                </button>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
