/* 在任何 React/CSS 之前套用主题，避免启动瞬间闪白。 */
(function () {
  try {
    var raw = localStorage.getItem("tradeclock.ui");
    var p = raw ? JSON.parse(raw) : {};
    var systemDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    var theme = p.theme || "system";
    var dark = theme === "dark" || (theme === "system" && systemDark);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    document.documentElement.dataset.density = p.density === "compact" ? "compact" : "comfortable";
    document.documentElement.classList.toggle("dark", dark);
    window.__UI_PREFS__ = p;
  } catch (e) {
    // 偏好读取失败时仍跟随系统，避免深色桌面上闪一帧白
    var fallbackDark = !!(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.dataset.theme = fallbackDark ? "dark" : "light";
    document.documentElement.dataset.density = "comfortable";
    document.documentElement.classList.toggle("dark", fallbackDark);
  }
})();
