/**
 * Where to send the user after auth. Only same-origin relative paths are
 * accepted, so `?next=https://evil.example` can't turn login into an
 * open redirect.
 */
export const safeNextPath = (raw: string | null | undefined, fallback = "/dashboard") => {
  if (!raw) return fallback;
  try {
    const decoded = decodeURIComponent(raw);
    if (decoded.startsWith("/") && !decoded.startsWith("//") && !decoded.includes("\\")) {
      return decoded;
    }
  } catch {
    // malformed escape sequence
  }
  return fallback;
};

export const withNext = (path: string, next: string | null) =>
  next && next !== "/dashboard" ? `${path}?next=${encodeURIComponent(next)}` : path;
