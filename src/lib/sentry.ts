// Crash reports and page-load timing to Sentry. Loaded only when
// VITE_SENTRY_DSN is set, so it adds nothing to the main bundle. Reports carry
// the account's random id, never name, email or IP (sendDefaultPii stays off).
export function initSentry() {
  const dsn = import.meta.env.VITE_SENTRY_DSN as string | undefined;
  if (dsn) import("./sentry-init").then((m) => m.start(dsn));
}
