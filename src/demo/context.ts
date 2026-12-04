import { createContext, useContext } from "react";
import type { CredentialedScope } from "../transport";
import type { DemoSession } from "./access";

export const DemoWorkspaceContext = createContext<{
  session: DemoSession;
  scope: CredentialedScope;
  refresh: () => void;
} | null>(null);
export const useDemoWorkspace = () => useContext(DemoWorkspaceContext);
