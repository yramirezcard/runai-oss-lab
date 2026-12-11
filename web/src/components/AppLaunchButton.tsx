"use client";
import { useEffect, useState } from "react";
export function AppLaunchButton({ label = "Open Run:ai" }: { label?: string }) {
  const [url, setUrl] = useState("https://runai.brev.cloud/");
  useEffect(() => {
    fetch("/api/workshop")
      .then((r) => r.json())
      .then((d) => setUrl(d.runaiUrl || "https://runai.brev.cloud/"))
      .catch(() => {});
  }, []);
  return (
    <a
      className="my-5 inline-flex rounded-lg border border-[var(--color-kai)] px-4 py-2 font-semibold"
      href={url}
      target="_blank"
      rel="noreferrer"
    >
      {label} ↗
    </a>
  );
}
