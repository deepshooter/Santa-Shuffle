import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from "react";
import { Icon } from "./Icon";

type Theme = "day" | "night";
const themeKey = "santa-shuffle.theme";
const Appearance = createContext<{ theme: Theme; setTheme: (value: Theme) => void } | null>(null);

function readTheme(): Theme {
  try {
    return window.localStorage.getItem(themeKey) === "night" ? "night" : "day";
  } catch {
    return "day";
  }
}

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(readTheme);
  useLayoutEffect(() => {
    function syncTheme(event: StorageEvent) {
      if (event.key === themeKey || event.key === null) setTheme(readTheme());
    }
    window.addEventListener("storage", syncTheme);
    return () => window.removeEventListener("storage", syncTheme);
  }, []);
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    const toolbar = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (toolbar) toolbar.content = theme === "night" ? "#18362c" : "#224d3d";
  }, [theme]);

  function chooseTheme(value: Theme) {
    setTheme(value);
    try {
      window.localStorage.setItem(themeKey, value);
    } catch {
      // The current tab can still use the selection when storage is unavailable.
    }
  }

  return (
    <Appearance.Provider value={{ theme, setTheme: chooseTheme }}>
      {children}
    </Appearance.Provider>
  );
}

export function AppearancePicker() {
  const appearance = useContext(Appearance);
  if (!appearance) throw new Error("AppearancePicker requires an AppearanceProvider");
  return (
    <fieldset className="appearance">
      <legend>Appearance</legend>
      <div className="theme-options">
        {(["day", "night"] as const).map(theme => (
          <label key={theme} className={`theme-${theme}`}>
            <input type="radio" name="appearance" value={theme}
              checked={appearance.theme === theme} onChange={() => appearance.setTheme(theme)} />
            <Icon name={theme === "day" ? "sun" : "moon"} size={22} />
            {theme === "day" ? "Day" : "Night"}
            <Icon name="check" size={15} />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
