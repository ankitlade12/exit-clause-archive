import { useEffect, useState } from "react";
import { rovo } from "@forge/bridge";

/** The app's Rovo agent, as `rovo.open` names it. */
export const AGENT = { type: "forge", agentName: "Exit Clause", agentKey: "exit-clause-agent" } as const;

/** Rovo is not on every site (free developer sites have none), so its buttons show only where it is enabled. */
export function useRovo(): boolean {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    rovo
      .isEnabled()
      .then(setEnabled)
      .catch(() => setEnabled(false));
  }, []);
  return enabled;
}
