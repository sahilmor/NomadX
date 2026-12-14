// Each trip gets its own poster colour, picked from its id so it never changes.
// All are dark enough for cream text.
const POSTER = ["#2F5D50", "#3D3B8E", "#B4532A", "#6D2E46", "#1F6F78", "#14213D"];

export function tripColor(key: string): string {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  return POSTER[Math.abs(h) % POSTER.length];
}
