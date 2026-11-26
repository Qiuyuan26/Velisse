import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const apiTarget = env.VITE_API_PROXY_TARGET || "http://127.0.0.1:5000";

  return {
    plugins: [react()],
    server: {
      proxy: Object.fromEntries(["/api", "/images", "/uploads"].map((path) => [path, {
        target: apiTarget,
        changeOrigin: true,
      }])),
    },
  };
});
