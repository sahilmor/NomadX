// Named imports so the bundler keeps only what's used (a namespace import pulls in all of Sentry).
import { browserTracingIntegration, init, setUser } from "@sentry/react";
import { supabase } from "@/integrations/supabase/client";

export function start(dsn: string) {
  init({
    dsn,
    environment: import.meta.env.MODE,
    integrations: [browserTracingIntegration()],
    // Every trace locally, 1 in 10 visits on the live site.
    tracesSampleRate: import.meta.env.DEV ? 1.0 : 0.1,
  });
  supabase.auth.onAuthStateChange((_event, session) =>
    setUser(session?.user ? { id: session.user.id } : null)
  );
}
