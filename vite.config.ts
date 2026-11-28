import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const { PORT } = loadEnv(mode, process.cwd(), "PORT");
  const apiPort = PORT?.trim() || "3001";
  return {
    plugins: [react()],
    build: { outDir: "dist/client" },
    server: {
      host: "0.0.0.0",
      port: 5173,
      proxy: { "/api": `http://localhost:${apiPort}` }
    }
  };
});
