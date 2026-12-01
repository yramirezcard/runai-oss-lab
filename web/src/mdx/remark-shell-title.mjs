// ```bash shell="Cluster info"
// labels a command cell. Every shell fence runs in place.
export default function remarkShellTitle() {
  return (tree) => {
    walk(tree);
  };
}

function walk(node) {
  if (node?.type === "code" && typeof node.meta === "string") {
    const match = /(?:^|\s)shell="([^"]*)"/.exec(node.meta);
    const title = match?.[1]?.trim();
    if (title) {
      node.data ??= {};
      node.data.hProperties = {
        ...(node.data.hProperties ?? {}),
        "data-shell-title": title,
      };
    }
  }
  if (Array.isArray(node?.children)) {
    for (const child of node.children) walk(child);
  }
}
