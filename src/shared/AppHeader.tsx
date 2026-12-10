import type { ReactNode } from "react";
import { Icon } from "./Icon";

export function AppHeader({ children }: { children?: ReactNode }) {
  return (
    <header>
      <div className="bar">
        <div className="brand">
          <span className="brandmark"><Icon name="tree" size={25} /></span>
          Santa Shuffle{children && <span className="branddot">✦</span>}
        </div>
        {children && <div className="header-actions">{children}</div>}
      </div>
    </header>
  );
}
