import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { flushSync } from "react-dom";
import { AppHeader } from "../shared/AppHeader";
import { usePagePrivacy } from "../shared/usePagePrivacy";
import { envelopeUrl } from "./links";
import { EnvelopeDetails } from "./EnvelopeDetails";
import { describeEnvelope, openEnvelope, type Match } from "./crypto";
import { Icon } from "../shared/Icon";
import { MaskedInput } from "../shared/MaskedInput";
import { SettingsDialog } from "../shared/SettingsDialog";
import { soundEffects } from "../sound/effects";

export function PhoneEnvelope({ fragment }: { fragment: string }) {
  const envelope = useMemo(() => describeEnvelope(fragment), [fragment]);
  const owner = envelope?.owner;
  const requiresPassword = envelope?.requiresPassword;
  const longOwner = owner && Array.from(owner).length > 18;
  const [recipient, setRecipient] = useState<Match | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const action = useRef<HTMLButtonElement>(null);
  const operation = useRef(0),
    working = useRef(false);
  function lock() {
    soundEffects.stop();
    operation.current++;
    working.current = false;
    if (input.current) input.current.value = "";
    setPasswordVisible(false);
    setBusy(false);
    setRecipient(null);
    setError("");
    setMessage("");
  }
  usePagePrivacy({
    onHide: lock,
    onEscape: () => {
      lock();
      action.current?.focus({ preventScroll: true });
    },
    onDispose: () => {
      operation.current++;
      soundEffects.stop();
    },
  });
  useLayoutEffect(() => {
    if (!recipient) return;
    // A phone can still be scrolled down to the controls after typing a password.
    action.current?.form?.scrollIntoView({ block: "nearest" });
    action.current?.focus({ preventScroll: true });
  }, [recipient]);
  useLayoutEffect(() => {
    if (error && document.hasFocus()) input.current?.focus();
  }, [error]);
  async function toggleMatch(e: FormEvent) {
    e.preventDefault();
    if (recipient) {
      lock();
      action.current?.focus({ preventScroll: true });
      return;
    }
    if (working.current) return;
    working.current = true;
    const token = ++operation.current;
    const playReveal = soundEffects.prepare("reveal");
    const pending = openEnvelope(fragment, input.current?.value);
    if (input.current) input.current.value = "";
    setPasswordVisible(false);
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const match = await pending;
      if (
        operation.current === token &&
        !document.hidden &&
        document.hasFocus()
      ) {
        setRecipient(match);
        playReveal();
      }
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
    // The native sheet may snapshot the page as soon as share() is called.
    flushSync(lock);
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
  const header = <AppHeader openSettings={() => {
    lock();
    setSettingsOpen(true);
  }} />;
  const settings = settingsOpen && <SettingsDialog close={() => setSettingsOpen(false)} />;
  if (!envelope) {
    return (
      <>
        {header}
        <main>
          <section className="card center phone-card">
            <span className="seal" aria-hidden="true"><Icon name="mail" /></span>
            <h1>This envelope link can’t be read</h1>
            <p>Scan the original QR code again or open the complete link you saved.</p>
          </section>
        </main>
        {settings}
      </>
    );
  }
  return (
    <>
      {header}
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
              {recipient && <span className="envelope-shimmer" />}
            </div>
          </div>
          <form onSubmit={toggleMatch} autoComplete="off">
            <div className="envelope-panel" key={recipient ? "open" : "sealed"}>
              <EnvelopeDetails>
                {recipient ? (
                  <>
                    <p>
                      {owner ? (
                        <><bdi className="participant-name">{owner}</bdi>, you’re</>
                      ) : "You’re"}{" "}buying a gift for…
                    </p>
                    <h1 className="recipient participant-name" dir="auto"
                      data-long={Array.from(recipient.name).length > 18 || undefined}>{recipient.name}</h1>
                    {recipient.hint && (
                      <div className="gift-note">
                        <h2><Icon name="gift" size={16} /> Gift hint</h2>
                        <p dir="auto">{recipient.hint}</p>
                      </div>
                    )}
                    <p>Keep it a surprise!</p>
                  </>
                ) : (
                  <h1 data-long={longOwner || undefined}>
                    {owner ? (
                      <>An envelope for <bdi className="participant-name">{owner}</bdi></>
                    ) : "Your Christmas envelope"}
                  </h1>
                )}
              </EnvelopeDetails>
              {!recipient && (error ? (
                <p role="alert" className="error" id="unlock-error">{error}</p>
              ) : (
                <p>{requiresPassword
                  ? "Enter your password to reveal your match."
                  : "Ready for a peek? Open your envelope to see who you’re buying for."}</p>
              ))}
              {!recipient && requiresPassword && (
                <div className="field">
                  <label htmlFor="unlock">Envelope password</label>
                  <MaskedInput
                    id="unlock"
                    subject="password"
                    visible={passwordVisible}
                    onVisibilityChange={setPasswordVisible}
                    onChange={() => { if (error) setError(""); }}
                    required
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? "unlock-error" : undefined}
                    ref={input}
                    disabled={busy}
                  />
                </div>
              )}
            </div>
            <button type="submit" className="primary" disabled={busy} ref={action}>
              {recipient ? "Hide my match" : busy ? "Opening your envelope…" : "Reveal my match"}
              <Icon name={recipient ? "lock" : "mail"} />
            </button>
          </form>
          <button className="quiet" onClick={share}>
            {typeof navigator.share === "function"
              ? "Share envelope link"
              : "Copy envelope link"}
          </button>
          <div className="save-note">
            <p aria-hidden={message ? true : undefined}>
              Bookmark this page to open your envelope again, even after the
              laptop session ends.{" "}
              {requiresPassword
                ? "Keep your envelope password somewhere private."
                : "Keep this link private. Anyone with it can reveal your match."}
            </p>
            <p role="status">{message}</p>
          </div>
        </section>
      </main>
      {settings}
    </>
  );
}
