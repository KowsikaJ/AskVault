import { useEffect, useState } from "react";

const KEY = "knowflow-theme";

function initialTheme() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return saved === "dark";
  } catch {
    // Storage may be blocked; use the system setting.
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

const apply = (dark: boolean) => {
  document.documentElement.dataset.theme = dark ? "dark" : "light";
};

// Apply as soon as the app loads, including on the login page.
apply(initialTheme());

export default function ThemeToggle() {
  const [dark, setDark] = useState(initialTheme);

  useEffect(() => apply(dark), [dark]);

  function toggle() {
    try {
      localStorage.setItem(KEY, dark ? "light" : "dark");
    } catch {
      // The theme still changes for this visit.
    }
    setDark(!dark);
  }

  return (
    <button type="button" className="theme" onClick={toggle}>
      {dark ? "☀️ Light mode" : "🌙 Dark mode"}
    </button>
  );
}
