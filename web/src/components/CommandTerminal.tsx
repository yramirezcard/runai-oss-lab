"use client";
import { useId } from "react";
import { CodeBlockClient } from "./CodeBlockClient";

export function CommandTerminal({
  title,
  command,
}: {
  title: string;
  command: string;
}) {
  const scope = useId();
  return (
    <section aria-label={title}>
      <CodeBlockClient
        code={command}
        lang="bash"
        shellScope={scope}
        shellTitle={title}
      />
    </section>
  );
}
