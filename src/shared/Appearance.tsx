import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from "react";

type Theme = "day" | "night";
const Appearance = createContext<{ theme: Theme; setTheme: (value: Theme) => void } | null>(null);

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>("day");
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  return (
    <Appearance.Provider value={{ theme, setTheme }}>
      <meta name="theme-color" content={theme === "night" ? "#18362c" : "#224d3d"} />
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
          <label key={theme}>
            <input type="radio" name="appearance" value={theme}
              checked={appearance.theme === theme} onChange={() => appearance.setTheme(theme)} />
            {theme === "day" ? "Day" : "Night"}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
