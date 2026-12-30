import { isTauri } from "@tauri-apps/api/core";
import { fetch as tauriFetch } from "@tauri-apps/plugin-http";

// In Tauri, route every http(s) fetch through the Rust HTTP plugin.
//
// Why: the webview's native fetch is subject to CORS and, on the custom
// `tauri:` scheme, drops/never-persists the Secure session cookie that Neon
// Auth (Better Auth) relies on — so sign-in fails or the session never sticks.
// The plugin's fetch runs in Rust (no CORS) and keeps cookies in its own jar,
// so Neon Auth sessions work on desktop and Android.
//
// Pattern: tauri-apps discussion #5337 / better-auth-tauri.
// Imported first from main.ts so the override is in place before any request.

const w = window as unknown as {
  fetch: typeof window.fetch;
  __rubyStudyFetchPatched?: boolean;
};

if (isTauri() && !w.__rubyStudyFetchPatched) {
  w.__rubyStudyFetchPatched = true;
  const original = w.fetch.bind(window);
  w.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (/^https?:\/\//i.test(url)) {
      return tauriFetch(input, init);
    }
    return original(input, init);
  }) as typeof window.fetch;
}
