import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

// Collapsed sample output placed directly under a runnable shell cell.
export function ExpectedOutput({ children }: { children: ReactNode }) {
  return (
    <details className="group/output -mt-3 mb-5">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-xs font-semibold text-[var(--color-kai-bright)] hover:underline [&::-webkit-details-marker]:hidden">
        <ChevronRight size={14} aria-hidden="true" className="transition-transform group-open/output:rotate-90" />
        Expected output example
      </summary>
      <div className="[&>div]:mt-2">{children}</div>
      <p className="mt-1 text-xs text-[var(--color-fg-mut)]">
        Names, ages, IDs, and counts in your lab can differ.
      </p>
    </details>
  );
}
