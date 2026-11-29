// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getActiveWorkerId } from "../services/activeWorker";
import { LOCAL_WORKER_ID } from "../types/work";

describe("keyless local workspace", () => {
  let unmount: (() => Promise<void>) | undefined;

  beforeEach(() => {
    vi.stubEnv("VITE_SUPABASE_URL", "");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "");
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.resetModules();
    localStorage.clear();
  });

  afterEach(async () => {
    await unmount?.();
    unmount = undefined;
    localStorage.clear();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("opens a persisted local workspace after explicit account-free continuation", async () => {
    const React = await import("react");
    const { createRoot } = await import("react-dom/client");
    const { AuthProvider, useAuth } = await import("./AuthProvider");
    const container = document.createElement("div");
    let workspaceState = "";

    function Probe() {
      const auth = useAuth();
      workspaceState = auth.state;
      return React.createElement("button", {
        type: "button",
        onClick: auth.continueWithoutAccount
      }, auth.state);
    }

    const root = createRoot(container);
    unmount = async () => { await React.act(async () => root.unmount()); };
    await React.act(async () => {
      root.render(React.createElement(AuthProvider, null, React.createElement(Probe)));
    });

    expect(workspaceState).toBe("welcome");
    await React.act(async () => {
      container.querySelector("button")?.click();
    });

    expect(workspaceState).toBe("local");
    expect(getActiveWorkerId()).toBe(LOCAL_WORKER_ID);
    expect(localStorage.getItem("mazdoormate.guestAccess")).toBe("true");

    await React.act(async () => root.unmount());
    unmount = undefined;
    let restoredState = "";
    function ReloadProbe() {
      const auth = useAuth();
      restoredState = auth.state;
      return null;
    }

    const reloadedRoot = createRoot(container);
    unmount = async () => { await React.act(async () => reloadedRoot.unmount()); };
    await React.act(async () => {
      reloadedRoot.render(React.createElement(AuthProvider, null, React.createElement(ReloadProbe)));
    });
    expect(restoredState).toBe("local");
  });
});
