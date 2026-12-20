import { defineConfig } from "vite";
import { gzipSync } from "node:zlib";
import { readFileSync, writeFileSync } from "node:fs";

export default defineConfig({
  base: "/money-brackets/",
  build: { target: "es2022" },
  plugins: [
    {
      name: "compress-public-tables",
      apply: "build",
      closeBundle() {
        for (const name of ["geo", "acs"]) {
          const path = "dist/data/" + name;
          writeFileSync(
            path + ".bin",
            gzipSync(readFileSync(path + ".json"), { level: 9 }),
          );
        }
      },
    },
  ],
});
