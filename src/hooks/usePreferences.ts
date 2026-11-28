import { useCallback, useEffect, useState } from "react";
import { getPreferences, savePreferences, type WorkerPreferences } from "../services/preferences";

export function usePreferences() {
  const [preferences, setState] = useState<WorkerPreferences>(getPreferences);

  useEffect(() => {
    const refresh = () => setState(getPreferences());
    window.addEventListener("storage", refresh);
    window.addEventListener("mazdoormate:preferences", refresh);
    window.addEventListener("mazdoormate:workspace", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("mazdoormate:preferences", refresh);
      window.removeEventListener("mazdoormate:workspace", refresh);
    };
  }, []);

  const update = useCallback((patch: Partial<WorkerPreferences>) => {
    const next = { ...getPreferences(), ...patch };
    savePreferences(next);
    setState(next);
  }, []);

  return { preferences, update };
}
