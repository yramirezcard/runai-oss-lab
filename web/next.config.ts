import path from "node:path";
import type { NextConfig } from "next";
import createMDX from "@next/mdx";

// A path string stays serializable for Turbopack. The MDX loader imports it.
const remarkShellTitle = path.join(
  process.cwd(),
  "src/mdx/remark-shell-title.mjs",
);

const nextConfig: NextConfig = {
  pageExtensions: ["ts", "tsx", "mdx"],
  // node-pty is a native addon used only by the custom server (server.mjs) at runtime —
  // keep it out of the bundler.
  serverExternalPackages: ["node-pty"],
};

const withMDX = createMDX({
  options: {
    remarkPlugins: ["remark-gfm", remarkShellTitle],
    rehypePlugins: ["rehype-slug"],
  },
});

export default withMDX(nextConfig);
