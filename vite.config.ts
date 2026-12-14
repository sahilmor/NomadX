import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { sentryVitePlugin } from "@sentry/vite-plugin";

// https://vitejs.dev/config/
export default defineConfig({
  server: {
    host: "::",
    port: 8080,
  },
  // Source maps are built but not served: the Sentry plugin uploads them
  // (when SENTRY_AUTH_TOKEN is set, i.e. on Vercel), tags the release with the
  // Git commit, then deletes them from the output.
  build: { sourcemap: process.env.SENTRY_AUTH_TOKEN ? "hidden" : false },
  plugins: [
    react(),
    sentryVitePlugin({
      org: "developer-builds",
      project: "nomadx-frontend",
      authToken: process.env.SENTRY_AUTH_TOKEN,
      disable: !process.env.SENTRY_AUTH_TOKEN,
      sourcemaps: { filesToDeleteAfterUpload: ["./dist/**/*.map"] },
      telemetry: false,
    }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
