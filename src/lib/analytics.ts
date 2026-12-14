import { supabase } from "@/integrations/supabase/client";

const KEY = import.meta.env.VITE_POSTHOG_KEY as string | undefined;
const HOST = (import.meta.env.VITE_POSTHOG_HOST as string | undefined) || "https://us.i.posthog.com";

// Funnel events for signed-in users, keyed by account id only: no cookies,
// names, emails or trip contents. Does nothing without VITE_POSTHOG_KEY.
// ponytail: no posthog-js, so no anonymous visitors or session replay; add it if landing-page conversion matters.
export function track(event: string, properties: Record<string, unknown> = {}, userId?: string) {
  if (!KEY) return;
  void (async () => {
    try {
      const id = userId ?? (await supabase.auth.getSession()).data.session?.user.id;
      if (!id) return;
      await fetch(`${HOST}/i/v0/e/`, {
        method: "POST",
        keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: KEY,
          event,
          distinct_id: id,
          properties: { ...properties, $geoip_disable: true },
        }),
      });
    } catch {
      // Analytics must never break the app.
    }
  })();
}
