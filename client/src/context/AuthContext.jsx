import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState
} from "react";
import {
  broadcastLogout,
  setAccessToken,
  setUnauthorizedHandler
} from "../api/axios.js";
import {
  getCurrentUserRequest,
  loginRequest,
  logoutRequest,
  refreshSessionRequest,
  registerRequest,
  registerTeamHeadRequest
} from "../api/auth.api.js";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isInitializing, setIsInitializing] = useState(true);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clearSession);
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  useEffect(() => {
    let isMounted = true;

    const bootstrapAuth = async () => {
      try {
        const refreshRes = await refreshSessionRequest();
        const token = refreshRes.data?.accessToken;
        if (!token) {
          return;
        }
        setAccessToken(token);
        const meRes = await getCurrentUserRequest();
        if (isMounted) {
          setUser(meRes.data?.user || refreshRes.data?.user || null);
        }
      } catch {
        if (isMounted) {
          clearSession();
        }
      } finally {
        if (isMounted) {
          setIsInitializing(false);
        }
      }
    };

    bootstrapAuth();
    return () => {
      isMounted = false;
    };
  }, [clearSession]);

  const login = useCallback(async (credentials) => {
    const res = await loginRequest(credentials);
    const token = res.data?.accessToken;
    const authenticatedUser = res.data?.user;
    setAccessToken(token);
    setUser(authenticatedUser);
    return authenticatedUser;
  }, []);

  const register = useCallback(async (payload, asTeamHead = false) => {
    const res = asTeamHead
      ? await registerTeamHeadRequest(payload)
      : await registerRequest(payload);
    return res.data?.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } finally {
      broadcastLogout();
      clearSession();
    }
  }, [clearSession]);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isInitializing,
      isAdmin: user?.role === "admin",
      login,
      register,
      logout
    }),
    [user, isInitializing, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

//  eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
};
