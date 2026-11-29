import { describe, expect, it } from "vitest";
import { hasWorkspaceAccess } from "./workspaceAccess";

describe("protected workspace access", () => {
  it("allows local workspace access only when Supabase is not configured", () => {
    expect(hasWorkspaceAccess("local", false, false)).toBe(true);
    expect(hasWorkspaceAccess("local", false, true)).toBe(false);
    expect(hasWorkspaceAccess("welcome", false, false)).toBe(false);
  });

  it("requires a real session for configured account workspaces", () => {
    expect(hasWorkspaceAccess("account", true, true)).toBe(true);
    expect(hasWorkspaceAccess("account", false, true)).toBe(false);
    expect(hasWorkspaceAccess("account", true, false)).toBe(false);
  });
});
