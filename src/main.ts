// Must be first: patches window.fetch to use the Rust HTTP plugin in Tauri.
import "./lib/tauriFetchSetup";
import { mount } from "svelte";
import App from "./App.svelte";
import "./app.css";

const app = mount(App, {
  target: document.getElementById("app")!,
});

export default app;
