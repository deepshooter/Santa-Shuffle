import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { DrawShuffle, shuffleDuration } from "./DrawShuffle";
import { PhoneEnvelope, ScanCard } from "./Envelope";
import { Session } from "./session";
import { OrnamentRoster } from "./OrnamentRoster";
import { Icon } from "./Icon";
import ornaments from "./ornaments.svg?inline";
import robin from "./post-robin.svg?inline";
import winter from "./winter.svg?inline";
import gifts from "./gifts.svg?inline";
import "./style.css";

type DialogKind = "settings" | "guide" | "draw" | "remove" | "end" | null;
function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="modal-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <h2 id="modal-title">{title}</h2>
      {children}
    </dialog>
  );
}
function Password({
  label,
  id,
  hint,
  show,
  disabled,
}: {
  label: string;
  id: string;
  hint?: string;
  show?: boolean;
  disabled?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <label className="field" htmlFor={id}>
      {label}
      <span className="input-wrap">
        <input
          required
          id={id}
          type={visible ? "text" : "password"}
          data-secret=""
          autoComplete="off"
          disabled={disabled}
          aria-describedby={hint}
          placeholder={
            id === "confirm"
              ? "Enter it once more"
              : "Enter your envelope password"
          }
        />
        {show && (
          <button
            className="eye"
            type="button"
            aria-label={visible ? "Mask password" : "Show password"}
            aria-pressed={visible}
            onClick={() => setVisible(!visible)}
          >
            <Icon name="eye" size={17} />
          </button>
        )}
      </span>
    </label>
  );
}
const getField = (id: string) =>
  (document.getElementById(id) as HTMLInputElement).value;
const initials = (name: string) =>
  name
    .split(" ")
    .filter((_, i, a) => i === 0 || i === a.length - 1)
    .map((s) => [...s][0])
    .join("")
    .toUpperCase();
function App() {
  const [game] = useState(() => new Session());
  const [, update] = useState(0),
    redraw = () => update((n) => n + 1);
  const [shuffling, setShuffling] = useState(false);
  const [turn, setTurn] = useState<string | null>(null);
  const [modal, setModal] = useState<DialogKind>(null),
    [removeId, setRemoveId] = useState("");
  const [error, setError] = useState(""),
    [notice, setNotice] = useState<ReactNode>("");
  const [fields, rekey] = useState(0);
  const epoch = useRef(0);
  const roster = game.roster(),
    phase = shuffling ? "drawing" : game.phase,
    setup = ["setup", "joining", "drawing"].includes(phase);
  const selected = roster.find((p) => p.id === turn),
    toRemove = roster.find((p) => p.id === removeId);
  const clearPasswords = () => {
    document
      .querySelectorAll<HTMLInputElement>("input[data-secret]")
      .forEach((el) => {
        el.value = "";
        el.type = "password";
      });
    rekey((n) => n + 1);
  };
  function hide() {
    clearPasswords();
    setTurn(null);
    setError("");
  }
  function reset(message = "") {
    epoch.current++;
    game.reset();
    setShuffling(false);
    hide();
    setModal(null);
    setRemoveId("");
    setNotice(message);
    redraw();
    document
      .querySelectorAll<HTMLInputElement>("input")
      .forEach((el) => (el.value = ""));
  }
  useEffect(() => {
    const lock = () =>
      flushSync(() => {
        if (!["setup", "joining", "drawing"].includes(game.phase)) hide();
        else clearPasswords();
      });
    const visibility = () => {
      if (document.hidden) lock();
    };
    const leave = () => flushSync(() => reset());
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) leave();
    };
    const escape = (e: KeyboardEvent) => {
      if (
        e.key === "Escape" &&
        !document.querySelector("dialog[open]") &&
        !["setup", "joining", "drawing"].includes(game.phase)
      )
        lock();
    };
    window.addEventListener("blur", lock);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", leave);
    window.addEventListener("pageshow", restore);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("blur", lock);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("pageshow", restore);
      window.removeEventListener("keydown", escape);
    };
  }, [game]);
  useEffect(() => {
    if (!shuffling) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finish = () => setShuffling(false);
    const timer = window.setTimeout(
      finish,
      motion.matches ? 500 : shuffleDuration,
    );
    const preferenceChanged = () => {
      if (motion.matches) finish();
    };
    motion.addEventListener("change", preferenceChanged);
    return () => {
      window.clearTimeout(timer);
      motion.removeEventListener("change", preferenceChanged);
    };
  }, [shuffling]);
  const neutral = useRef<HTMLHeadingElement>(null),
    pass = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (turn !== null) pass.current?.focus();
    else if (!setup && !turn) neutral.current?.focus();
  }, [turn, setup]);
  const dialog = (kind: DialogKind) => {
    setModal(kind);
  };
  async function join(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (game.phase !== "setup") return;
    const gen = epoch.current,
      form = e.currentTarget;
    setError("");
    setNotice("");
    const pending = game.join(
      getField("name"),
      game.requiresPasswords ? getField("password") : "",
      game.requiresPasswords ? getField("confirm") : "",
      getField("gift-hint"),
    );
    clearPasswords();
    redraw();
    try {
      const name = await pending;
      if (gen === epoch.current && name) {
        form.reset();
        setNotice(
          <>
            You’re in, <bdi className="participant-name">{name}</bdi>. Please
            pass the laptop.
          </>,
        );
        requestAnimationFrame(() => document.getElementById("name")?.focus());
      }
    } catch (e) {
      if (gen === epoch.current)
        setError(
          e instanceof Error && e.constructor === Error
            ? e.message
            : "Couldn’t prepare your entry. Please try again.",
        );
    } finally {
      if (gen === epoch.current) redraw();
    }
  }
  function removeParticipant(id: string) {
    const index = roster.findIndex((person) => person.id === id);
    const neighbor = roster[index + 1] ?? roster[index - 1];
    flushSync(() => {
      game.remove(id);
      setNotice("Entry removed.");
      setRemoveId("");
      dialog(null);
    });
    const focusId = neighbor ? `ornament-${neighbor.id}` : "roster-heading";
    document.getElementById(focusId)?.focus({ preventScroll: true });
  }
  async function draw() {
    if (game.phase !== "setup") return;
    const gen = epoch.current;
    dialog(null);
    setNotice("");
    setError("");
    setShuffling(true);
    const pending = game.draw();
    redraw();
    try {
      await pending;
    } catch {
      if (gen === epoch.current) {
        setShuffling(false);
        setError("Couldn’t prepare all the envelopes. Please draw again.");
      }
    } finally {
      if (gen === epoch.current) redraw();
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
            Santa Shuffle<span className="branddot">✦</span>
          </div>
          <div className="header-actions">
            <button className="guide" onClick={() => dialog("guide")}>
              <Icon name="book" size={17} /> How to play
            </button>
            <button
              className="guide settings-button"
              aria-label="Settings"
              title="Session settings"
              aria-haspopup="dialog"
              onClick={() => dialog("settings")}
            >
              <Icon name="settings" size={19} />
              <span>Settings</span>
            </button>
          </div>
        </div>
      </header>
      <main>
        <nav aria-label="Game progress" className="steps">
          {["Join the draw", "Draw names", "Scan your code"].map((s, i) => {
            const active = phase === "drawing" ? 1 : setup ? 0 : 2;
            return (
              <span
                key={s}
                className={i === active ? "current" : ""}
                aria-current={i === active ? "step" : undefined}
              >
                <b>{i < active ? "✓" : i + 1}</b>
                {s}
              </span>
            );
          })}
        </nav>
        {setup && phase !== "drawing" ? (
          <>
            <div className="columns">
              <section className="hero">
                <img className="ornaments" src={ornaments} alt="" />
                <div className="hero-copy">
                  <div className="postline">
                    <span>✦</span> THE SECRET SANTA DRAW <span>✦</span>
                  </div>
                  <h1>
                    A little mystery.
                    <br />
                    <em>A lot of joy.</em>
                  </h1>
                  <p>
                    Gather around, join one at a time, and keep your Christmas
                    match a surprise.
                  </p>
                </div>
                <div className="landscape" aria-hidden="true">
                  <img className="winter" src={winter} alt="" />
                  <div className="parcel-illustration">
                    <img className="gifts" src={gifts} alt="" />
                    <img className="hero-robin" src={robin} alt="" />
                  </div>
                </div>
              </section>
              <section className="card register">
                <span className="postage" aria-hidden="true">
                  <Icon name="tree" size={28} />
                </span>
                <h2>Join the draw</h2>
                <form onSubmit={join} autoComplete="off">
                  <label className="field" htmlFor="name">
                    Your name
                    <input
                      id="name"
                      required
                      disabled={phase === "joining"}
                      placeholder="Enter your name"
                      autoComplete="off"
                    />
                  </label>
                  <label className="field" htmlFor="gift-hint">
                    Gift hint <span className="optional">(optional)</span>
                    <input
                      id="gift-hint"
                      autoComplete="off"
                      disabled={phase === "joining"}
                      placeholder="A chessboard or a mystery novel"
                      aria-describedby="gift-hint-help"
                    />
                    <small id="gift-hint-help">
                      Up to 100 characters for the person buying your gift.
                    </small>
                  </label>
                  {game.requiresPasswords && (
                    <>
                      <Password
                        key={"p" + fields}
                        label="Envelope password"
                        id="password"
                        hint="helper"
                        show
                        disabled={phase === "joining"}
                      />
                      <Password
                        key={"c" + fields}
                        label="Confirm envelope password"
                        id="confirm"
                        disabled={phase === "joining"}
                      />
                      <p className="helper" id="helper">
                        <Icon name="lock" size={15} />
                        <span>
                          Use 5–128 characters. Choose a memorable phrase just for
                          this game. You’ll need it to open your envelope on your
                          phone. There’s no password recovery.
                        </span>
                      </p>
                    </>
                  )}
                  {error && (
                    <p role="alert" className="error">
                      {error}
                    </p>
                  )}
                  <button
                    className="primary"
                    disabled={phase === "joining" || roster.length >= 50}
                  >
                    {phase === "joining"
                      ? "Preparing your entry…"
                      : "Join the draw"}
                    <Icon name="arrow" size={18} />
                  </button>
                </form>
                {notice && (
                  <p role="status" className="notice">
                    {notice}
                  </p>
                )}
              </section>
            </div>
            <OrnamentRoster
              people={roster}
              busy={phase !== "setup"}
              draw={() => dialog("draw")}
              requestRemove={(id) => {
                setRemoveId(id);
                dialog("remove");
              }}
            />
          </>
        ) : (
          <section
            className={
              phase === "drawing"
                ? "card center shuffle-card"
                : selected
                  ? "card center scan-card"
                  : "card center"
            }
          >
            {phase === "drawing" ? (
              <DrawShuffle roster={roster} />
            ) : selected ? (
              <ScanCard
                owner={selected.name}
                fragment={game.envelope(selected.id)}
                pass={pass}
                done={() => {
                  game.markCollected(selected.id);
                  hide();
                }}
              />
            ) : (
              <>
                <div className="courier-vignette" aria-hidden="true">
                  <img src={robin} alt="" />
                </div>
                <h1 ref={neutral} tabIndex={-1}>
                  Choose your name
                </h1>
                <p>
                  The envelopes are ready. Choose your name and scan your code
                  with your phone.
                </p>
                <div className="choices">
                  {roster.map((p, i) => (
                    <button
                      key={p.id}
                      onClick={() => {
                        setError("");
                        setTurn(p.id);
                      }}
                    >
                      <i className={"badge b" + (i % 5)}>{initials(p.name)}</i>
                      <strong className="participant-name" dir="auto">
                        {p.name}
                      </strong>
                      {p.collected && <small>Collected</small>}
                      <Icon name="arrow" size={16} />
                    </button>
                  ))}
                </div>
                <button className="quiet" onClick={() => dialog("end")}>
                  End session
                </button>
              </>
            )}
          </section>
        )}
        <footer>
          <span>
            <Icon name="info" size={15} /> Keep this tab open until everyone has
            saved their QR code or link. Refreshing clears this laptop.
          </span>
          <details>
            <summary>How privacy works</summary>
            <p>
              Anyone opening your link can see your name.{" "}
              {game.requiresPasswords
                ? "Your envelope password unlocks your recipient and their optional gift hint."
                : "Anyone with your link can reveal your recipient and their optional gift hint."}{" "}
              The laptop clears its session when you leave.
              Saved links stay usable, and the site receives no participant
              details.
            </p>
            <p>
              Someone controlling the device or its code could inspect the draw
              or capture passwords. Memory cleanup is best effort. Use
              headphones with a screen reader.
            </p>
          </details>
        </footer>
      </main>
      {modal && (
        <Modal
          title={
            {
              settings: "Session settings",
              guide: "How to play",
              draw: "Draw names?",
              end: "End this session?",
              remove: "Delete participant?",
            }[modal]
          }
          close={() => dialog(null)}
        >
          {modal === "settings" ? (
            <>
              <div className="session-passwords">
                <label>
                  Require envelope passwords
                  <input
                    type="checkbox"
                    role="switch"
                    aria-describedby="session-password-help"
                    checked={game.requiresPasswords}
                    disabled={!game.canChangePasswords}
                    onChange={(event) => {
                      game.setRequirePasswords(event.currentTarget.checked);
                      setError("");
                      redraw();
                    }}
                  />
                </label>
                <p id="session-password-help">
                  {game.requiresPasswords
                    ? "Each person sets their own password."
                    : "Anyone with an envelope link can reveal its match."}{" "}
                  {game.canChangePasswords
                    ? "This setting locks when the first person joins."
                    : "This setting is locked for this session."}
                </p>
              </div>
              <button className="primary" onClick={() => dialog(null)}>
                Done
              </button>
            </>
          ) : modal === "guide" ? (
            <>
              <ol>
                <li>
                  <strong>Join privately.</strong> Each of the 3–50 players adds
                  their name and an optional gift hint. To require a personal
                  envelope password for everyone, open Settings before the first
                  person joins.
                </li>
                <li>
                  <strong>Draw once.</strong> Check the participant list, then
                  lock it and prepare the envelopes.
                </li>
                <li>
                  <strong>Take turns.</strong> Choose your name and scan your QR
                  code. Save the link on your phone and tap Reveal my match.
                  Enter your password if the session requires one.
                </li>
              </ol>
              <button className="primary" onClick={() => dialog(null)}>
                Got it
              </button>
            </>
          ) : modal === "remove" && toRemove ? (
            <>
              <p>
                Remove <bdi className="participant-name">{toRemove.name}</bdi>{" "}
                from this draw? They can join again before names are drawn.
              </p>
              <div className="actions">
                <button
                  className="quiet"
                  autoFocus
                  onClick={() => dialog(null)}
                >
                  Cancel
                </button>
                <button
                  className="primary"
                  onClick={() => removeParticipant(toRemove.id)}
                >
                  Delete participant
                </button>
              </div>
            </>
          ) : (
            <>
              <p>
                {modal === "end"
                  ? "This clears the roster and codes from the laptop. Saved codes and links will still work. Make sure everyone has theirs."
                  : roster.length +
                    " participants have joined. Drawing locks the roster and prepares one private envelope for each person."}
              </p>
              <div className="actions">
                <button
                  className="quiet"
                  autoFocus
                  onClick={() => dialog(null)}
                >
                  Cancel
                </button>
                <button
                  className="primary"
                  onClick={
                    modal === "draw"
                      ? draw
                      : () =>
                          reset("Session ended. You can start a fresh draw.")
                  }
                >
                  {modal === "draw" ? "Draw names" : "End session"}
                </button>
              </div>
            </>
          )}
        </Modal>
      )}
    </>
  );
}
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
    <App />
  );
}
createRoot(document.getElementById("root")!).render(
  window.isSecureContext &&
    globalThis.crypto?.subtle &&
    typeof crypto.randomUUID === "function" ? (
    <Screen />
  ) : (
    <main>
      <h1>This browser can’t lock your envelopes.</h1>
      <p>
        Open the app in a modern browser using HTTPS or a localhost server with
        Web Crypto support.
      </p>
    </main>
  ),
);
