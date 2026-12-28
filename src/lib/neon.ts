import { createClient } from "@neon/neon-js";
import { databaseUrlFromDataApiUrl } from "./url";

/**
 * Create the combined Neon Auth + Data API client.
 * Reads the public Data API URL from the env and derives the database URL.
 * The SDK derives the Auth URL from it, so no secret is involved.
 */
export function createNeonClient() {
  const dataApiUrl = import.meta.env.VITE_NEON_DATA_API_URL as string | undefined;
  if (!dataApiUrl) {
    throw new Error("VITE_NEON_DATA_API_URL is not set (check .env)");
  }
  return createClient(databaseUrlFromDataApiUrl(dataApiUrl));
}
