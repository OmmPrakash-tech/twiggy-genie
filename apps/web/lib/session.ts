import type { User } from "./auth";

const SESSION_KEY = "twiggy_genie_session";

export type Session = {
  user: User;
  access_token: string;
};

export function saveSession(session: Session): void {
  if (typeof window === "undefined") return;

  window.sessionStorage.setItem(
    SESSION_KEY,
    JSON.stringify(session),
  );
}

export function getSession(): Session | null {
  if (typeof window === "undefined") return null;

  const stored = window.sessionStorage.getItem(SESSION_KEY);

  if (!stored) return null;

  try {
    const session = JSON.parse(stored) as Session;

    if (!session.user?.id || !session.access_token) {
      clearSession();
      return null;
    }

    return session;
  } catch {
    clearSession();
    return null;
  }
}

export function clearSession(): void {
  if (typeof window === "undefined") return;

  window.sessionStorage.removeItem(SESSION_KEY);
}
