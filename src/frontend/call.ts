import { invoke } from "@forge/bridge";

/**
 * Call a resolver and return its body. `invoke` types its result as body-or-wrapper, but the wrapper only
 * appears when metadata is requested, which this app never does; this is the one place that narrows it.
 */
export async function call<T>(functionKey: string, payload: Record<string, unknown> = {}): Promise<T> {
  return (await invoke<Record<string, unknown>, T>(functionKey, payload)) as T;
}
