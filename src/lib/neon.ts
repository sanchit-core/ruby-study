import { createClient } from "@neon/neon-js";
import { databaseUrlFromDataApiUrl } from "./url";

/**
 * Create the combined Neon Auth + Data API client.
 * Reads the public Data API URL from the env and derives the database URL.
 * The SDK derives the Auth URL from it, so no secret is involved.
 */
let neonClient: ReturnType<typeof createClient> | null = null;

/**
 * One shared client for the whole app (auth + sync). A single instance keeps
 * the Neon Auth session in one place, so the sync's Data API calls carry the
 * same sign-in the Login form established (separate instances would each start
 * unauthenticated and get rejected by RLS).
 */
export function createNeonClient() {
  if (neonClient) return neonClient;
  const dataApiUrl = import.meta.env.VITE_NEON_DATA_API_URL as string | undefined;
  if (!dataApiUrl) {
    throw new Error("VITE_NEON_DATA_API_URL is not set (check .env)");
  }
  neonClient = createClient(databaseUrlFromDataApiUrl(dataApiUrl));
  return neonClient;
}
