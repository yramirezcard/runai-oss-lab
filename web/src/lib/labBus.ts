// Exercises can own separate sessions inside the shared shell drawer.
type Sender = (text: string) => void;
export const DEFAULT_SHELL = "default";
const senders = new Map<string, Sender>();
const queues = new Map<string, string[]>();

export function registerShellSender(
  sender: Sender | null,
  scope = DEFAULT_SHELL,
) {
  if (!sender) {
    senders.delete(scope);
    return;
  }
  senders.set(scope, sender);
  const pending = queues.get(scope) ?? [];
  queues.delete(scope);
  for (const command of pending) sender(command);
}

export function clearShellQueue(scope: string) {
  queues.delete(scope);
}

export function runInShell(text: string, scope = DEFAULT_SHELL) {
  const command = text.replace(/\s+$/, "");
  if (!command) return;
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("runai-lab:start-shell", { detail: { scope } }),
    );
  }
  const sender = senders.get(scope);
  if (sender) sender(command);
  else {
    const pending = queues.get(scope) ?? [];
    pending.push(command);
    queues.set(scope, pending);
  }
}
