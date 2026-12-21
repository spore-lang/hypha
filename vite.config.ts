import { defineConfig } from "vite-plus";

export default defineConfig({
  fmt: {
    // Tombi and rumdl own TOML and Markdown. Lezer checks its generated table byte for byte.
    ignorePatterns: ["**/*.toml", "**/*.md", "grammars/lezer/spore.syntax.json"],
  },
  lint: {
    categories: { correctness: "error", suspicious: "warn" },
  },
});
