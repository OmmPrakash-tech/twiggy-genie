"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  login,
  signup,
  type LoginInput,
  type SignupInput,
  type User,
} from "../../lib/auth";

import {
  clearSession,
  getSession,
  saveSession,
  type Session,
} from "../../lib/session";

type AuthContextValue = {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  signIn: (input: LoginInput) => Promise<void>;
  signUp: (input: SignupInput) => Promise<void>;
  signOut: () => void;
};

const AuthContext = createContext<AuthContextValue | undefined>(
  undefined,
);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setSession(getSession());
    setIsLoading(false);
  }, []);

  async function signIn(input: LoginInput) {
    const result = await login(input);

    const nextSession: Session = {
      user: result.user,
      access_token: result.access_token,
    };

    saveSession(nextSession);
    setSession(nextSession);
  }

  async function signUp(input: SignupInput) {
    const result = await signup(input);

    const nextSession: Session = {
      user: result.user,
      access_token: result.access_token,
    };

    saveSession(nextSession);
    setSession(nextSession);
  }

  function signOut() {
    clearSession();
    setSession(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user: session?.user ?? null,
        token: session?.access_token ?? null,
        isLoading,
        signIn,
        signUp,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }

  return context;
}
