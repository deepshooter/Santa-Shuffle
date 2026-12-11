import type { ReactNode } from "react";
import { Icon } from "./Icon";

export function AppHeader({ children, openSettings }: { children?: ReactNode; openSettings?: () => void }) {
  return (
    <header>
      <div className="bar">
        <div className="brand">
          <span className="brandmark"><Icon name="tree" size={25} /></span>
          Santa Shuffle{children && <span className="branddot">✦</span>}
        </div>
        {(children || openSettings) && (
          <div className="header-actions">
            {children}
            {openSettings && (
              <button className="guide settings-button" aria-label="Settings"
                title="Settings" aria-haspopup="dialog" onClick={openSettings}>
                <Icon name="settings" size={19} />
                <span>Settings</span>
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
