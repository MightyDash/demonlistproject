export function normalizeSiteTheme(value) {
  return value === "Doomsday" || value === "Christmas" ? value : "Basic";
}

export function applySiteTheme(value) {
  const theme = normalizeSiteTheme(value);
  document.documentElement.dataset.theme = theme.toLowerCase();
  try {
    window.localStorage.setItem("site_theme", theme);
  } catch {
    // The active theme still works when local storage is unavailable.
  }
}
