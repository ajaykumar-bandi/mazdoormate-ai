import { describe, expect, it } from "vitest";
import { hasSupabaseCredentials } from "./supabase";

describe("Supabase configuration detection", () => {
  it("treats missing, partial or blank URL and key values as unconfigured", () => {
    expect(hasSupabaseCredentials(undefined, undefined)).toBe(false);
    expect(hasSupabaseCredentials(" ", undefined)).toBe(false);
    expect(hasSupabaseCredentials(undefined, " ")).toBe(false);
    expect(hasSupabaseCredentials("  ", "  ")).toBe(false);
  });
});
