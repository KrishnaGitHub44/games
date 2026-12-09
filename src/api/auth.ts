import { backendRequest, backendUrl } from "./backend";

export interface GamesAccount {
  user: {
    id: string;
    email: string;
    name: string;
    picture?: string;
  };
  membership: {
    plan: "free";
    status: "active";
    label: string;
  };
}

export function getCurrentAccount(): Promise<GamesAccount> {
  return backendRequest<GamesAccount>("auth/me");
}

export function startGoogleSignIn(): void {
  window.location.assign(backendUrl("auth/google"));
}

export function signOut(): Promise<void> {
  return backendRequest<void>("auth/logout", { method: "POST" });
}