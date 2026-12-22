export function normalizeSiteTheme(value) {
  return ["Doomsday", "Christmas", "Solar Eclipse", "Caramel", "Driftwood Pearl", "Rose Quartz", "New Year", "Gothic"].includes(value) ? value : "Basic";
}

export function applySiteTheme(value) {
  const theme = normalizeSiteTheme(value);
  document.documentElement.dataset.theme = theme.toLowerCase().replaceAll(" ", "-");
  try {
    window.localStorage.setItem("site_theme", theme);
  } catch {
    // The active theme still works when local storage is unavailable.
  }
}
