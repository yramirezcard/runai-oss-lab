import type { ReactNode } from "react";

export function ConfigurationColumns({ children }: { children: ReactNode }) {
  return (
    <div className="grid items-start gap-5 md:grid-cols-2 md:gap-7 [&>div]:min-w-0 [&>div>div:first-child]:mt-0 [&>div>p:first-child]:mt-0">
      {children}
    </div>
  );
}
