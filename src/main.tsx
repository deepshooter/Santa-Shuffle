import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { DrawShuffle, shuffleDuration } from "./DrawShuffle";
import { PhoneEnvelope, ScanCard } from "./Envelope";
import { Session } from "./session";
import { Icon } from "./Icon";
import ornaments from "./ornaments.svg?inline";
import robin from "./post-robin.svg?inline";
import winter from "./winter.svg?inline";
import gifts from "./gifts.svg?inline";
import "./style.css";

type DialogKind = "guide" | "draw" | "edit" | "end" | null;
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
    [edit, setEdit] = useState("");
  const [error, setError] = useState(""),
    [notice, setNotice] = useState<ReactNode>(""),
    [modalError, setModalError] = useState("");
  const [fields, rekey] = useState(0);
  const epoch = useRef(0);
  const roster = game.roster(),
    phase = shuffling ? "drawing" : game.phase,
    setup = ["setup", "joining", "drawing"].includes(phase);
  const selected = roster.find((p) => p.id === turn),
    edited = roster.find((p) => p.id === edit);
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
    setEdit("");
    setModalError("");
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
    setModalError("");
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
      getField("password"),
      getField("confirm"),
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
          <button className="guide" onClick={() => dialog("guide")}>
            <Icon name="book" size={17} /> How to play
          </button>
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
                <div className="eyebrow">
                  <Icon name="mail" size={16} /> ROUND ONE
                </div>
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
                      placeholder="Something you’d enjoy, like tea or a puzzle"
                      aria-describedby="gift-hint-help"
                    />
                    <small id="gift-hint-help">
                      Up to 100 characters for the person buying your gift.
                    </small>
                  </label>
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
            <section className="roster">
              <div className="roster-head">
                <div className="roster-icon">
                  <Icon name="people" size={23} />
                </div>
                <div>
                  <div className="roster-title">
                    <h2>Participant list</h2>
                    <span className="count">{roster.length} joined</span>
                  </div>
                  <p>
                    {roster.length < 3
                      ? "Gather at least 3 people to draw names."
                      : "Ready when everyone has joined."}
                  </p>
                </div>
                <button
                  className="draw"
                  disabled={roster.length < 3 || phase !== "setup"}
                  onClick={() => dialog("draw")}
                >
                  <Icon name="gift" size={17} /> Draw names
                </button>
              </div>
              {roster.length > 0 && (
                <div className="chips">
                  {roster.map((p, i) => (
                    <button
                      key={p.id}
                      disabled={phase !== "setup"}
                      aria-label={"Edit " + p.name}
                      onClick={() => {
                        setEdit(p.id);
                        dialog("edit");
                      }}
                    >
                      <i className={"badge b" + (i % 5)}>{initials(p.name)}</i>
                      <bdi className="participant-name">{p.name}</bdi>
                      <Icon name="pen" size={13} />
                    </button>
                  ))}
                </div>
              )}
            </section>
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
              Anyone opening your link can see your name. Your gift recipient
              and their optional hint stay encrypted until you enter your
              envelope password. The laptop clears its session when you leave.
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
              guide: "How to play",
              draw: "Draw names?",
              end: "End this session?",
              edit: "Edit participant",
            }[modal]
          }
          close={() => dialog(null)}
        >
          {modal === "guide" ? (
            <>
              <ol>
                <li>
                  <strong>Join privately.</strong> Each of the 3–50 players adds
                  their name and an envelope password. Add a gift hint if you
                  like.
                </li>
                <li>
                  <strong>Draw once.</strong> Check the participant list, then
                  lock it and prepare the envelopes.
                </li>
                <li>
                  <strong>Take turns.</strong> Choose your name and scan your QR
                  code. Save the link on your phone and use your envelope
                  password to reveal your match privately.
                </li>
              </ol>
              <button className="primary" onClick={() => dialog(null)}>
                Got it
              </button>
            </>
          ) : modal === "edit" && edited ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                try {
                  game.rename(edit, getField("rename"));
                  dialog(null);
                  redraw();
                } catch (e) {
                  setModalError((e as Error).message);
                }
              }}
            >
              <label className="field">
                Display name
                <input id="rename" required defaultValue={edited.name} />
              </label>
              {modalError && <p role="alert">{modalError}</p>}
              <p>
                Forgotten password? Remove this entry and join again before
                drawing.
              </p>
              <button className="primary">Save name</button>
              <div className="actions">
                <button
                  type="button"
                  className="quiet danger"
                  onClick={() => {
                    game.remove(edit);
                    dialog(null);
                    setNotice("Entry removed.");
                    redraw();
                    document.getElementById("name")?.focus();
                  }}
                >
                  Remove entry
                </button>
                <button
                  type="button"
                  className="quiet"
                  onClick={() => dialog(null)}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <>
              <p>
                {modal === "end"
                  ? "This clears the roster and codes from the laptop. Saved codes and links will still open with the envelope password. Make sure everyone has theirs."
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
