import { useEffectEvent, useLayoutEffect } from "react";
import { flushSync } from "react-dom";

type PrivacyActions = {
  onHide: () => void;
  onLeave?: () => void;
  onEscape?: () => void;
  onDispose: () => void;
};

// Commit cleanup before the browser can repaint or save a page for back navigation.
export function usePagePrivacy({ onHide, onLeave, onEscape, onDispose }: PrivacyActions) {
  const hide = useEffectEvent(() => flushSync(onHide));
  const leave = useEffectEvent(() => flushSync(onLeave ?? onHide));
  const escape = useEffectEvent(() => flushSync(onEscape ?? onHide));
  const dispose = useEffectEvent(onDispose);

  useLayoutEffect(() => {
    const visibility = () => {
      if (document.hidden) hide();
    };
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) leave();
    };
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector("dialog[open]")) escape();
    };
    window.addEventListener("blur", hide);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", leave);
    window.addEventListener("pageshow", restore);
    window.addEventListener("keydown", keydown);
    return () => {
      window.removeEventListener("blur", hide);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("pageshow", restore);
      window.removeEventListener("keydown", keydown);
      dispose();
    };
  }, []);
}
