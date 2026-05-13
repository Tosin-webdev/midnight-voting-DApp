import { readFileSync, readdirSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import wasm from "vite-plugin-wasm";
import { nodePolyfills } from "vite-plugin-node-polyfills";

const __dirname = dirname(fileURLToPath(import.meta.url));
const managedDir = resolve(__dirname, "../contract/src/managed/voting");

export default defineConfig({
  plugins: [
    react(),
    nodePolyfills(),
    wasm(),
    // Serve compiled ZK key material (keys/, zkir/) so FetchZkConfigProvider
    // can fetch them at {origin}/keys/{circuit}.verifier during dev and prod.
    {
      name: "midnight-zk-assets",
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const match = (req.url ?? "").match(/^\/(keys|zkir)\/([^?#]+)$/);
          if (match) {
            const [, subdir, rawName] = match;
            const filename = basename(rawName);
            try {
              const data = readFileSync(resolve(managedDir, subdir, filename));
              res.setHeader("Content-Type", "application/octet-stream");
              res.end(data);
              return;
            } catch {
              // file not found — fall through
            }
          }
          next();
        });
      },
      generateBundle() {
        for (const subdir of ["keys", "zkir"]) {
          try {
            for (const file of readdirSync(resolve(managedDir, subdir))) {
              this.emitFile({
                type: "asset",
                fileName: `${subdir}/${file}`,
                source: readFileSync(resolve(managedDir, subdir, file)),
              });
            }
          } catch {
            // compiled artifacts not present yet; skip silently
          }
        }
      },
    },
    // compact-runtime re-exports from onchain-runtime-v3; keep it non-external
    // so rolldown can inline it with native top-level-await support.
    {
      name: "midnight-wasm-resolver",
      resolveId(source, importer) {
        if (
          source === "@midnight-ntwrk/onchain-runtime-v3" &&
          importer?.includes("@midnight-ntwrk/compact-runtime")
        ) {
          return { id: source, external: false, moduleSideEffects: true };
        }
        return null;
      },
    },
  ],
  optimizeDeps: {
    rolldownOptions: {
      platform: "browser",
    },
    include: ["@midnight-ntwrk/compact-runtime"],
    exclude: [
      "@midnight-ntwrk/onchain-runtime-v3",
      "@midnight-ntwrk/ledger",
      "@midnight-ntwrk/zswap",
    ],
  },
  build: {
    target: "esnext",
    commonjsOptions: {
      ignoreDynamicRequires: true,
      transformMixedEsModules: true,
    },
  },
  resolve: {
    alias: {
      // Force a single copy of compact-runtime so checkRuntimeVersion always
      // sees one consistent version (compact-js pins 0.15.0 nested, we need 0.16.0).
      "@midnight-ntwrk/compact-runtime": resolve(
        __dirname,
        "../node_modules/@midnight-ntwrk/compact-runtime"
      ),
    },
    extensions: [".mjs", ".js", ".ts", ".jsx", ".tsx", ".json", ".wasm"],
    mainFields: ["browser", "module", "main"],
  },
  server: {
    fs: { allow: [".."] },
  },
});
