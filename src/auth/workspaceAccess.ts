export type WorkspaceState = "loading" | "welcome" | "local" | "account";

export function hasWorkspaceAccess(
  state: WorkspaceState,
  hasSession: boolean,
  supabaseConfigured: boolean
): boolean {
  return supabaseConfigured
    ? state === "account" && hasSession
    : state === "local" && !hasSession;
}
