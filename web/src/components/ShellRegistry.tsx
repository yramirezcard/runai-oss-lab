"use client";

import { createContext } from "react";

export type ShellSession = { scope: string; title: string };

// The lesson owns its sessions; command blocks only register their shell's label.
export const ShellRegistry = createContext<
  ((session: ShellSession) => void) | null
>(null);
