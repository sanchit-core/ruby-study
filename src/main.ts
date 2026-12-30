// Must be first: patches window.fetch to use the Rust HTTP plugin in Tauri.
import "./lib/tauriFetchSetup";
import { initTheme } from "./lib/theme";
import { mount } from "svelte";
import App from "./App.svelte";
import "./app.css";

// Apply the saved theme (light/dark/system) before mounting. The inline script
// in index.html already set data-theme to avoid a flash; this wires the runtime
// (follows OS changes while the preference is "system").
initTheme();

const app = mount(App, {
  target: document.getElementById("app")!,
});

export default app;
