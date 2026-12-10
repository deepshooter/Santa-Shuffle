import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { AppHeader } from "../shared/AppHeader";
import { usePagePrivacy } from "../shared/usePagePrivacy";
import { envelopeUrl } from "./links";
import { envelopeOwner, needsEnvelopePassword, openEnvelope, type Match } from "./crypto";
import { Icon } from "../shared/Icon";

export function PhoneEnvelope({ fragment }: { fragment: string }) {
  const owner = useMemo(() => envelopeOwner(fragment), [fragment]);
  const requiresPassword = needsEnvelopePassword(fragment);
  const [recipient, setRecipient] = useState<Match | null>(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const input = useRef<HTMLInputElement>(null),
    hideButton = useRef<HTMLButtonElement>(null),
    revealButton = useRef<HTMLButtonElement>(null);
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
  usePagePrivacy({
    onHide: lock,
    onDispose: () => { operation.current++; },
  });
  useLayoutEffect(() => {
    if (recipient) hideButton.current?.focus();
  }, [recipient]);
  async function reveal(e: FormEvent) {
    e.preventDefault();
    if (working.current) return;
    working.current = true;
    const token = ++operation.current;
    const pending = openEnvelope(fragment, input.current?.value);
    if (input.current) input.current.value = "";
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const match = await pending;
      if (
        operation.current === token &&
        !document.hidden &&
        document.hasFocus()
      )
        setRecipient(match);
    } catch {
      if (operation.current === token)
        setError(
          requiresPassword
            ? "Couldn’t unlock this envelope. Check the complete link and your envelope password."
            : "Couldn’t open this envelope. Check that you have the complete link.",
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
    const url = envelopeUrl(fragment);
    try {
      if (navigator.share)
        await navigator.share({ title: "My Santa Shuffle envelope", url });
      else {
        await navigator.clipboard.writeText(url);
        setMessage(requiresPassword
          ? "Envelope link copied. Keep your password separate."
          : "Envelope link copied. Anyone with it can reveal your match.");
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
      <AppHeader />
      <main>
        <section className="card center phone-card">
          <div className="phone-vignette" aria-hidden="true">
            <div
              className={recipient ? "envelope opened" : "envelope"}
              aria-hidden="true"
            >
              <span className="letter" />
              <span className="seal">
                <Icon name="tree" size={16} />
              </span>
            </div>
          </div>
          {recipient ? (
            <>
              <p>
                {owner ? (
                  <>
                    <bdi className="participant-name">{owner}</bdi>, you’re
                  </>
                ) : "You’re"}{" "}
                buying a gift for…
              </p>
              <h1 className="recipient participant-name" dir="auto">
                {recipient.name}
              </h1>
              {recipient.hint && (
                <div className="gift-note">
                  <h2>
                    <Icon name="gift" size={16} /> Gift hint
                  </h2>
                  <p dir="auto">{recipient.hint}</p>
                </div>
              )}
              <p>Keep it a surprise!</p>
              <button
                className="primary"
                ref={hideButton}
                onClick={() => {
                  lock();
                  requestAnimationFrame(() => (input.current ?? revealButton.current)?.focus());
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
              <p>{requiresPassword
                ? "Enter your envelope password to see who you’re buying for."
                : "Ready for a peek? Open your envelope to see who you’re buying for."}</p>
              <form onSubmit={reveal} autoComplete="off">
                {requiresPassword && (
                  <label className="field">
                    Envelope password
                    <input
                      id="unlock"
                      type="password"
                      autoComplete="off"
                      required
                      ref={input}
                      disabled={busy}
                    />
                  </label>
                )}
                {error && (
                  <p role="alert" className="error">
                    {error}
                  </p>
                )}
                <button className="primary" disabled={busy} ref={revealButton}>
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
            laptop session ends.{" "}
            {requiresPassword
              ? "Keep your envelope password somewhere private."
              : "Keep this link private. Anyone with it can reveal your match."}
          </p>
        </section>
      </main>
    </>
  );
}
