// Theme engine: light / dark / system, persisted per-device.
//
// The user's preference ("light" | "dark" | "system") is stored in
// localStorage and resolved to a concrete theme. "system" follows
// prefers-color-scheme and live-updates when the OS theme changes. The
// resolved theme is applied as `data-theme` on <html>, so CSS only ever
// handles two states. An inline script in index.html applies the same
// resolution before first paint to avoid a flash (see app.css).

export type ThemePref = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

const KEY = "ruby-study-theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

function isPref(v: unknown): v is ThemePref {
  return v === "light" || v === "dark" || v === "system";
}

export function getPref(): ThemePref {
  try {
    const v = localStorage.getItem(KEY);
    if (isPref(v)) return v;
  } catch {
    /* localStorage unavailable (private mode, etc.) — fall back to system */
  }
  return "system";
}

export function resolve(pref: ThemePref): ResolvedTheme {
  if (pref !== "system") return pref;
  return window.matchMedia(DARK_QUERY).matches ? "dark" : "light";
}

export function apply(pref: ThemePref): ResolvedTheme {
  const resolved = resolve(pref);
  document.documentElement.setAttribute("data-theme", resolved);
  return resolved;
}

let watching = false;

/** Apply the stored theme and follow OS changes while the preference is "system". */
export function initTheme(): void {
  apply(getPref());
  if (watching) return;
  watching = true;
  window.matchMedia(DARK_QUERY).addEventListener("change", () => {
    if (getPref() === "system") apply("system");
  });
}

/** Persist a new preference and apply it. Returns the resolved theme. */
export function setPref(pref: ThemePref): ResolvedTheme {
  try {
    localStorage.setItem(KEY, pref);
  } catch {
    /* ignore persistence failure; still apply for this session */
  }
  return apply(pref);
}