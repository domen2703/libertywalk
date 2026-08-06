import { defineConfig } from 'vite';
import { readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));

// Every .html at the project root is a page — no manifest to keep in sync.
const input = Object.fromEntries(
  readdirSync(root)
    .filter((f) => f.endsWith('.html'))
    .map((f) => [f.replace(/\.html$/, ''), resolve(root, f)])
);

export default defineConfig({
  server: { port: 5173, host: true },
  build: {
    target: 'es2022',
    rollupOptions: { input },
    assetsInlineLimit: 2048,
  },
});
