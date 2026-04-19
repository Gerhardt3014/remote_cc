"use client";

import { useEffect, useState, createContext, useContext } from "react";
import { useRouter } from "next/navigation";

interface AuthContextType {
  userId: string | null;
  username: string | null;
  token: string | null;
}

const AuthContext = createContext<AuthContextType>({
  userId: null,
  username: null,
  token: null,
});

export function useAuth() {
  return useContext(AuthContext);
}

export default function TerminalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [auth, setAuth] = useState<AuthContextType>({
    userId: null,
    username: null,
    token: null,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("token");
    const username = localStorage.getItem("username");
    if (!token || !username) {
      router.replace("/login");
      return;
    }
    try {
      const payload = JSON.parse(atob(token.split(".")[1]));
      setAuth({ userId: payload.userId, username, token });
    } catch {
      router.replace("/login");
      return;
    }
    setLoading(false);
  }, [router]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        加载中...
      </div>
    );
  }

  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>;
}
