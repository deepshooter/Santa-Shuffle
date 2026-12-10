import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { flushSync } from "react-dom";
import qrcode from "qrcode-generator";
import { envelopeOwner, openEnvelope } from "./crypto";
import { Icon } from "./Icon";

export function ScanCard({
  owner,
  fragment,
  done,
  pass,
}: {
  owner: string;
  fragment: string;
  done: () => void;
  pass: React.RefObject<HTMLButtonElement | null>;
}) {
  const image = useMemo(() => {
    const code = qrcode(0, "M");
    code.addData(location.origin + location.pathname + fragment, "Byte");
    code.make();
    return code.createDataURL(5, 20);
  }, [fragment]);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  return (
    <>
      <div className="scan-copy">
        <span className="seal" aria-hidden="true">
          <Icon name="mail" size={22} />
        </span>
        <h1>
          <bdi className="participant-name">{owner}</bdi>, this is your QR code.
        </h1>
        <p>
          Scan with your phone camera and enter your event password. Save the
          link or a photo of this code for later.
        </p>
        {local && (
          <p className="helper">
            Local preview · This address opens on this laptop. Phone scans need
            the site at a reachable HTTPS address.
          </p>
        )}
        <button ref={pass} className="primary" onClick={done}>
          Done &amp; pass the laptop <Icon name="arrow" />
        </button>
      </div>
      <div className="qr-frame">
        <img
          className="match-qr"
          src={image}
          alt="Private envelope QR code. Scan with your phone camera."
        />
      </div>
    </>
  );
}
export function PhoneEnvelope({ fragment }: { fragment: string }) {
  const owner = useMemo(() => envelopeOwner(fragment), [fragment]);
  const [recipient, setRecipient] = useState<string | null>(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const input = useRef<HTMLInputElement>(null),
    hideButton = useRef<HTMLButtonElement>(null);
  const operation = useRef(0),
    working = useRef(false);
  function lock() {
    operation.current++;
    working.current = false;
    if (input.current) input.current.value = "";
    setBusy(false);
    setRecipient(null);
    setError("");
    setMessage("");
  }
  useLayoutEffect(() => {
    const hide = () => flushSync(lock);
    const visibility = () => {
      if (document.hidden) hide();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") hide();
    };
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) hide();
    };
    window.addEventListener("blur", hide);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", restore);
    window.addEventListener("keydown", escape);
    return () => {
      operation.current++;
      window.removeEventListener("blur", hide);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", restore);
      window.removeEventListener("keydown", escape);
    };
  }, []);
  useLayoutEffect(() => {
    if (recipient) hideButton.current?.focus();
  }, [recipient]);
  async function reveal(e: FormEvent) {
    e.preventDefault();
    if (working.current || !input.current) return;
    working.current = true;
    const token = ++operation.current;
    const pending = openEnvelope(fragment, input.current.value);
    input.current.value = "";
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const name = await pending;
      if (
        operation.current === token &&
        !document.hidden &&
        document.hasFocus()
      )
        setRecipient(name);
    } catch {
      if (operation.current === token)
        setError(
          "Couldn’t unlock this envelope. Check the complete link and your event password.",
        );
    } finally {
      if (operation.current === token) {
        working.current = false;
        setBusy(false);
      }
    }
  }
  async function share() {
    lock();
    const url = location.origin + location.pathname + fragment;
    try {
      if (navigator.share)
        await navigator.share({ title: "My Santa Shuffle envelope", url });
      else {
        await navigator.clipboard.writeText(url);
        setMessage("Envelope link copied. Keep your password separate.");
      }
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError"))
        setMessage(
          "Use your browser’s Share or Bookmark option to save this link.",
        );
    }
  }
  return (
    <>
      <header>
        <div className="bar">
          <div className="brand">
            <span className="brandmark">
              <Icon name="tree" size={25} />
            </span>
            Santa Shuffle
          </div>
        </div>
      </header>
      <main>
        <section className="card center phone-card">
          <div
            className={recipient ? "envelope opened" : "envelope"}
            aria-hidden="true"
          >
            <span className="letter" />
            <span className="seal">
              <Icon name="tree" size={16} />
            </span>
          </div>
          {recipient ? (
            <>
              <p>You’re buying a gift for…</p>
              <h1 className="recipient participant-name" dir="auto">
                {recipient}
              </h1>
              <p>Keep it a surprise!</p>
              <button
                className="primary"
                ref={hideButton}
                onClick={() => {
                  lock();
                  requestAnimationFrame(() => input.current?.focus());
                }}
              >
                Hide my match <Icon name="lock" />
              </button>
            </>
          ) : (
            <>
              <h1>
                {owner ? (
                  <>
                    An envelope for{" "}
                    <bdi className="participant-name">{owner}</bdi>
                  </>
                ) : (
                  "Your Christmas envelope"
                )}
              </h1>
              <p>Enter your event password to see who you’re buying for.</p>
              <form onSubmit={reveal} autoComplete="off">
                <label className="field">
                  Event password
                  <input
                    id="unlock"
                    type="password"
                    autoComplete="off"
                    required
                    ref={input}
                    disabled={busy}
                  />
                </label>
                {error && (
                  <p role="alert" className="error">
                    {error}
                  </p>
                )}
                <button className="primary" disabled={busy}>
                  {busy ? "Opening your envelope…" : "Reveal my match"}
                  <Icon name="mail" />
                </button>
              </form>
            </>
          )}
          <button className="quiet" onClick={share}>
            {typeof navigator.share === "function"
              ? "Share envelope link"
              : "Copy envelope link"}
          </button>
          {message && <p role="status">{message}</p>}
          <p className="save-note">
            Bookmark this page to open your envelope again, even after the
            laptop session ends. Keep your event password somewhere private.
          </p>
        </section>
      </main>
    </>
  );
}
