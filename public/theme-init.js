// Apply the saved theme before first paint to avoid a flash. Mirrors
// src/lib/theme.ts; the module takes over (system listener, toggling) once
// the app boots. External file (not inline) so the CSP can stay strict:
// script-src 'self' with no 'unsafe-inline'.
(function () {
  try {
    var p = localStorage.getItem("ruby-study-theme");
    if (p !== "light" && p !== "dark") p = "system";
    var r =
      p === "system"
        ? window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light"
        : p;
    document.documentElement.setAttribute("data-theme", r);
  } catch (e) {
    document.documentElement.setAttribute("data-theme", "light");
  }
})();