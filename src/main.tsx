import "./styles/site.css";
import "./styles/night.css";
import { useLayoutEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { HostGame } from "./host/HostGame";
import { PhoneEnvelope } from "./envelopes/PhoneEnvelope";
import { AppearancePicker, AppearanceProvider } from "./shared/Appearance";

function Screen() {
  const [fragment, setFragment] = useState(location.hash);
  useLayoutEffect(() => {
    const route = () => flushSync(() => setFragment(location.hash));
    window.addEventListener("hashchange", route);
    window.addEventListener("pageshow", route);
    return () => {
      window.removeEventListener("hashchange", route);
      window.removeEventListener("pageshow", route);
    };
  }, []);
  return fragment.startsWith("#envelope=") ? (
    <PhoneEnvelope key={fragment} fragment={fragment} />
  ) : (
    <HostGame />
  );
}
const supported = window.isSecureContext && globalThis.crypto?.subtle && typeof crypto.randomUUID === "function";
createRoot(document.getElementById("root")!).render(
  <AppearanceProvider>
    {supported ? <Screen /> : (
      <main>
        <h1>This browser can’t lock your envelopes.</h1>
        <p>
          Open the app in a modern browser using HTTPS or a localhost server with
          Web Crypto support.
        </p>
        <AppearancePicker />
      </main>
    )}
  </AppearanceProvider>,
);
