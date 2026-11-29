import type { Session } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { LOCAL_WORKER_ID } from "../types/work";
import { setActiveWorkerId } from "../services/activeWorker";
import { getPreferences, savePreferences } from "../services/preferences";
import { getSupabaseClient, isSupabaseConfigured } from "./supabase";
import type { WorkspaceState } from "./workspaceAccess";

type AuthContextValue = {
  state: WorkspaceState;
  session: Session | null;
  authError: string;
  continueWithoutAccount: () => void;
  signInWithGoogle: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, name: string) => Promise<boolean>;
  signOut: () => Promise<void>;
};

const guestChoiceKey = "mazdoormate.guestAccess";
const AuthContext = createContext<AuthContextValue | null>(null);

function hasGuestAccessChoice(): boolean {
  try {
    return localStorage.getItem(guestChoiceKey) === "true";
  } catch {
    return false;
  }
}

function activateSession(session: Session | null): void {
  if (session?.user.id) {
    setActiveWorkerId(`account:${session.user.id}`);
    localStorage.removeItem(guestChoiceKey);
    const fullName = session.user.user_metadata?.full_name;
    if (typeof fullName === "string" && fullName.trim() && !getPreferences().name) {
      savePreferences({ ...getPreferences(), name: fullName.trim() });
    }
    return;
  }
  setActiveWorkerId(LOCAL_WORKER_ID);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<WorkspaceState>("loading");
  const [session, setSession] = useState<Session | null>(null);
  const [authError, setAuthError] = useState("");

  const applySession = useCallback((nextSession: Session | null) => {
    localStorage.removeItem(guestChoiceKey);
    activateSession(nextSession);
    setSession(nextSession);
    setState(nextSession ? "account" : "welcome");
  }, []);

  const continueWithoutAccount = useCallback(() => {
    if (isSupabaseConfigured) {
      throw new Error("Local access is unavailable while account authentication is configured.");
    }
    setActiveWorkerId(LOCAL_WORKER_ID);
    localStorage.setItem(guestChoiceKey, "true");
    setSession(null);
    setAuthError("");
    setState("local");
  }, []);

  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};
    if (!isSupabaseConfigured) {
      setActiveWorkerId(LOCAL_WORKER_ID);
      setState(hasGuestAccessChoice() ? "local" : "welcome");
      return () => { active = false; };
    }
    localStorage.removeItem(guestChoiceKey);

    void getSupabaseClient().then(async (client) => {
      if (!active || !client) return;
      const { data: { subscription } } = client.auth.onAuthStateChange((_event, nextSession) => {
        if (active) applySession(nextSession);
      });
      unsubscribe = () => subscription.unsubscribe();
      const { data, error } = await client.auth.getSession();
      if (!active) return;
      if (error) {
        setAuthError("Your saved sign-in session could not be checked. Try signing in again.");
        setState("welcome");
        setActiveWorkerId(LOCAL_WORKER_ID);
        return;
      }
      applySession(data.session);
    }).catch((cause: unknown) => {
      if (!active) return;
      console.error("Could not initialize the Supabase client.", cause);
      setAuthError("Account sign-in could not be initialized.");
      setActiveWorkerId(LOCAL_WORKER_ID);
      setState("welcome");
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [applySession]);

  const signInWithGoogle = useCallback(async () => {
    const client = await getSupabaseClient();
    if (!client) throw new Error("Cloud sign-in is not configured.");
    const { error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/welcome` }
    });
    if (error) throw error;
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const client = await getSupabaseClient();
    if (!client) throw new Error("Cloud sign-in is not configured.");
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
    if (!data.session) throw new Error("Sign-in did not create an authenticated session.");
    applySession(data.session);
    setAuthError("");
  }, [applySession]);

  const signUp = useCallback(async (email: string, password: string, name: string) => {
    const client = await getSupabaseClient();
    if (!client) throw new Error("Cloud registration is not configured.");
    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: { data: name.trim() ? { full_name: name.trim() } : {} }
    });
    if (error) throw error;
    if (data.session) applySession(data.session);
    setAuthError("");
    return data.session !== null;
  }, [applySession]);

  const signOut = useCallback(async () => {
    const client = await getSupabaseClient();
    if (!client || state !== "account") throw new Error("There is no active cloud account to sign out from.");
    const { error } = await client.auth.signOut();
    if (error) throw error;
    localStorage.removeItem(guestChoiceKey);
    setActiveWorkerId(LOCAL_WORKER_ID);
    setSession(null);
    setState("welcome");
  }, [state]);

  const value = useMemo(() => ({
    state, session, authError, continueWithoutAccount, signInWithGoogle, signIn, signUp, signOut
  }), [state, session, authError, continueWithoutAccount, signInWithGoogle, signIn, signUp, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider.");
  return value;
}
