import { createContext } from "react";
import type { AuthContextType } from "@/contexts/auth-types";

/**
 * The one auth context object. Both the transitional legacy provider
 * (contexts/AuthContext.tsx) and the feature 42 BFF provider
 * (lib/web-session/BffAuthProvider.tsx) supply it, so `useAuth()` consumers do
 * not change when the session mode changes.
 */
export const AuthContext = createContext<AuthContextType | undefined>(undefined);
