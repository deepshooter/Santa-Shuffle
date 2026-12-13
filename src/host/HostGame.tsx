import {
  useEffect, useRef, useState, useSyncExternalStore,
  type FormEvent, type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { maxParticipants, RegistrationError, Session } from "../game/session";
import { AppHeader } from "../shared/AppHeader";
import { Icon } from "../shared/Icon";
import { usePagePrivacy } from "../shared/usePagePrivacy";
import { soundEffects } from "../sound/effects";
import { DrawShuffle, shuffleDuration } from "./shuffle/DrawShuffle";
import { Handoff } from "./Handoff";
import { HostDialog, type DialogState } from "./HostDialog";
import { OrnamentRoster } from "./OrnamentRoster";
import { RegistrationPanel } from "./RegistrationPanel";

export function HostGame() {
  const [game] = useState(() => new Session());
  const session = useSyncExternalStore(game.subscribe, game.getSnapshot);
  const { roster, requiresPasswords, canChangePasswords } = session;
  const collectedCount = roster.filter((person) => person.collected).length;
  const [shuffling, setShuffling] = useState(false);
  const [turn, setTurn] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [error, setError] = useState<RegistrationError | null>(null);
  const [notice, setNotice] = useState<ReactNode>("");
  const [passwordRevision, setPasswordRevision] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const drawButton = useRef<HTMLButtonElement>(null);
  const phase = shuffling ? "drawing" : session.phase;
  const registering = phase === "setup" || phase === "joining";
  const activeStep = registering ? 0 : phase === "drawing" ? 1 : 2;

  function hide() {
    soundEffects.stop();
    setTurn(null);
    setError(null);
  }

  function openHeaderDialog(kind: "guide" | "settings") {
    setTurn(null);
    setDialog({ kind });
  }

  function reset(message = "") {
    game.reset();
    formRef.current?.reset();
    setPasswordRevision((version) => version + 1);
    setShuffling(false);
    hide();
    setDialog(null);
    setNotice(message);
  }

  usePagePrivacy({
    onHide: () => {
      if (game.phase === "ready") hide();
      else {
        soundEffects.stop();
        setPasswordRevision((version) => version + 1);
      }
    },
    onEscape: () => {
      if (game.phase === "ready") hide();
    },
    onLeave: () => reset(),
    onDispose: () => {
      soundEffects.stop();
      game.reset();
    },
  });
  useEffect(() => {
    if (!shuffling) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finish = () => setShuffling(false);
    const timer = window.setTimeout(
      finish,
      motion.matches ? 500 : shuffleDuration,
    );
    const preferenceChanged = () => {
      if (motion.matches) {
        soundEffects.stop();
        finish();
      }
    };
    motion.addEventListener("change", preferenceChanged);
    return () => {
      window.clearTimeout(timer);
      motion.removeEventListener("change", preferenceChanged);
    };
  }, [shuffling]);

  async function join(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (game.phase !== "setup") return;
    const generation = game.generation;
    const form = event.currentTarget;
    const playJoined = soundEffects.prepare("joined");
    const values = new FormData(form);
    setError(null);
    setNotice("");
    const pending = game.join(
      String(values.get("participantName") ?? ""),
      String(values.get("password") ?? ""),
      String(values.get("confirm") ?? ""),
      String(values.get("giftHint") ?? ""),
    );
    // A validated protected entry has started preparing its key. Clear those fields now.
    if (game.getSnapshot().phase === "joining") setPasswordRevision((version) => version + 1);
    try {
      const name = await pending;
      if (generation !== game.generation || !name) return;
      const full = game.getSnapshot().roster.length >= maxParticipants;
      playJoined();
      flushSync(() => {
        form.reset();
        setNotice(
          <>
            You’re in, <bdi className="participant-name">{name}</bdi>.{" "}
            {full ? "The list is full. You can draw names now." : "Please pass the laptop."}
          </>,
        );
      });
      if (document.hasFocus() && !document.querySelector("dialog[open]")) {
        const next = full ? drawButton.current : form.querySelector<HTMLInputElement>("#name");
        next?.focus();
      }
    } catch (error) {
      if (generation === game.generation) {
        setError(error instanceof RegistrationError
          ? error : new RegistrationError("Couldn’t prepare your entry. Please try again."));
      }
    }
  }

  function removeParticipant(id: string) {
    const index = roster.findIndex((person) => person.id === id);
    const neighbor = roster[index + 1] ?? roster[index - 1];
    flushSync(() => {
      game.remove(id);
      setError(null);
      setNotice("Entry removed.");
      setDialog(null);
    });
    const focusId = neighbor ? `ornament-${neighbor.id}` : "roster-heading";
    document.getElementById(focusId)?.focus({ preventScroll: true });
  }

  function hasUnfinishedEntry() {
    return Array.from(formRef.current?.elements ?? []).some(
      field => field instanceof HTMLInputElement && field.value !== "",
    );
  }

  function returnToEntry() {
    flushSync(() => setDialog(null));
    const form = formRef.current;
    const field = form?.querySelector<HTMLInputElement>('input[aria-invalid="true"], input:invalid')
      ?? form?.querySelector<HTMLInputElement>("#name");
    field?.focus({ preventScroll: true });
    field?.scrollIntoView({ block: "center" });
  }

  async function draw() {
    if (game.phase !== "setup") return;
    if (dialog?.kind !== "unfinished" && hasUnfinishedEntry()) {
      setDialog({ kind: "unfinished" });
      return;
    }
    const generation = game.generation;
    setDialog(null);
    setNotice("");
    setError(null);
    setShuffling(true);
    soundEffects.play(window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "paper" : "shuffle");
    try {
      await game.draw();
    } catch {
      if (generation === game.generation) {
        soundEffects.stop();
        setShuffling(false);
        setError(new RegistrationError("Couldn’t prepare all the envelopes. Please draw again."));
      }
    }
  }

  return (
    <>
      <AppHeader openSettings={() => openHeaderDialog("settings")}>
        <button className="guide" aria-haspopup="dialog" onClick={() => openHeaderDialog("guide")}>
          <Icon name="book" size={17} /> How to play
        </button>
      </AppHeader>
      <main>
        <nav aria-label="Game progress" className="steps">
          {["Join the draw", "Draw names", "Scan your code"].map((label, i) => (
            <span
              key={label}
              className={i === activeStep ? "current" : ""}
              aria-current={i === activeStep ? "step" : undefined}
            >
              <b>{i < activeStep ? "✓" : i + 1}</b>
              {label}
            </span>
          ))}
        </nav>
        {registering ? (
          <>
            <RegistrationPanel
              requiresPasswords={requiresPasswords}
              busy={phase === "joining"}
              full={roster.length >= maxParticipants}
              passwordRevision={passwordRevision}
              error={error}
              clearError={() => setError(null)}
              notice={notice}
              clearNotice={() => setNotice("")}
              formRef={formRef}
              onSubmit={join}
            />
            <OrnamentRoster
              people={roster}
              drawButton={drawButton}
              busy={phase === "joining"}
              draw={() => setDialog({ kind: hasUnfinishedEntry() ? "unfinished" : "draw" })}
              requestRemove={(person) => setDialog({ kind: "remove", person })}
            />
          </>
        ) : phase === "drawing" ? (
          <section className="card center shuffle-card">
            <DrawShuffle roster={roster} />
          </section>
        ) : (
          <Handoff
            roster={roster}
            collectedCount={collectedCount}
            selected={roster.find((person) => person.id === turn)}
            envelope={(id) => game.envelope(id)}
            choose={id => {
              setTurn(id);
              soundEffects.play("paper");
            }}
            back={hide}
            collected={(id) => {
              game.markCollected(id);
              hide();
              soundEffects.play("collected");
            }}
            end={() => setDialog({ kind: "end" })}
          />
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
              {requiresPasswords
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
      {dialog && (
        <HostDialog
          dialog={dialog}
          close={() => setDialog(null)}
          requiresPasswords={requiresPasswords}
          canChangePasswords={canChangePasswords}
          count={roster.length}
          collectedCount={collectedCount}
          changePasswords={(enabled) => {
            game.setRequirePasswords(enabled);
            setError(null);
          }}
          draw={draw}
          returnToEntry={returnToEntry}
          remove={removeParticipant}
          end={() => {
            flushSync(() => reset("Session ended. You can start a fresh draw."));
            document.getElementById("join-heading")?.focus();
          }}
        />
      )}
    </>
  );
}
