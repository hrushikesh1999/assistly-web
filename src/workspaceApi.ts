import { api } from "./api";
import { useDemoWorkspace } from "./demo/context";
import { request } from "./transport";

export function useWorkspaceApi() {
  const demo = useDemoWorkspace();
  if (!demo) return api;
  return <T>(path: string, options?: RequestInit) =>
    request<T>(path, options, undefined, demo.scope);
}
