export type PublicSettings = {
  ticker?: { enabled?: boolean; items?: string[] };
  season?: { active?: boolean; theme?: string; snow?: boolean; lights?: boolean; santa?: boolean; tree?: boolean; mistletoe?: boolean; bows?: boolean };
};

let cached: Promise<PublicSettings | null> | null = null;

/** Ajustes públicos del sitio (cinta y decoración). Se piden una sola vez por visita. */
export function getPublicSettings() {
  cached ??= fetch("/api/public/settings")
    .then((response) => (response.ok ? (response.json() as Promise<PublicSettings>) : null))
    .catch(() => null);
  return cached;
}
