import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import path from "node:path";

// The app is served by the Cloudflare worker under /app/. `npm run build` writes into the worker's static folder.
export default defineConfig({
  base: "/app/",
  plugins: [react(), tailwind()],
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  build: { outDir: "../cloud/public/app", emptyOutDir: true, target: "es2022", sourcemap: false },
  server: { proxy: { "/web": "http://localhost:8799" } },
});
