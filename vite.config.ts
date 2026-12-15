import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const target = `http://127.0.0.1:${env.PORT || 3001}`;
  return {
    plugins: [react()],
    server: {
      host: env.HOST || "127.0.0.1",
      port: 5173,
      strictPort: true,
      proxy: {
        "/api": { target: target, changeOrigin: true },
        "/socket.io": { target: target, ws: true },
      },
    },
  };
});
