
import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";
import type { ReactNode } from "react";

import {
  meApi,
  logoutApi,
  type Admin,
} from "../../api/authApi";

interface AuthContextType {
  authenticated: boolean;
  loading: boolean;
  admin: Admin | null;
  checkAuth: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [authenticated, setAuthenticated] = useState(false);
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [loading, setLoading] = useState(true);

  const checkAuth = async () => {
    try {
      const response = await meApi();

      if (response.data.authenticated && response.data.admin) {
        setAuthenticated(true);
        setAdmin(response.data.admin);
      } else {
        setAuthenticated(false);
        setAdmin(null);
      }
    } catch {
      setAuthenticated(false);
      setAdmin(null);
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      await logoutApi();
    } finally {
      setAuthenticated(false);
      setAdmin(null);
    }
  };

  useEffect(() => {
    void checkAuth();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        authenticated,
        loading,
        admin,
        checkAuth,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
