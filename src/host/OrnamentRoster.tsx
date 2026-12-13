import type { RefObject } from "react";
import { maxParticipants, minParticipants, type Participant } from "../game/session";
import { Icon } from "../shared/Icon";
import { soundEffects } from "../sound/effects";

type Props = {
  people: readonly Participant[];
  drawButton: RefObject<HTMLButtonElement | null>;
  busy: boolean;
  draw: () => void;
  requestRemove: (person: Participant) => void;
};

function checkLabel(button: HTMLButtonElement) {
  const label = button.querySelector("bdi")!;
  // Rounded font metrics can add a pixel even to an unclipped line.
  button.toggleAttribute("data-clipped", label.scrollHeight > label.clientHeight + 1);
}

function nudge(target: HTMLElement, clientX?: number) {
  const hanger = target.closest<HTMLElement>(".bauble-hanger");
  if (!hanger || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // A moving name can pass under the pointer again during the same swing.
  if (hanger.getAnimations().some((animation) => animation.playState === "running")) return;
  const bounds = hanger.getBoundingClientRect();
  const direction = clientX !== undefined && clientX < bounds.left + bounds.width / 2 ? -1 : 1;
  const swing = [0, 8, -5.1, 2.9, -1.35, .45, 0];
  const timing = { duration: 1140 };
  const rotation = (angle: number) => ({ transform: `rotate(${angle}deg)`, easing: "ease-in-out" });
  hanger.animate(swing.map((angle) => rotation(direction * angle)), timing);
  hanger.querySelector(".bauble-reflection")?.animate(
    swing.map((angle) => rotation(-23 - direction * angle * 1.45)), timing,
  );
}

export function OrnamentRoster({ people, drawButton, busy, draw, requestRemove }: Props) {
  const needed = Math.max(0, minParticipants - people.length);
  let drawHelp = "Ready when everyone has joined.";
  if (needed > 0) drawHelp = `Add ${needed} more ${needed === 1 ? "person" : "people"} to draw names.`;
  if (people.length === 0) drawHelp = `Gather at least ${minParticipants} people to draw names.`;
  if (people.length === maxParticipants) drawHelp = `All ${maxParticipants} places are filled. Ready to draw!`;
  return (
    <section className="roster" aria-labelledby="roster-heading">
      <div className="roster-head">
        <h2 id="roster-heading" tabIndex={-1}>Participant list</h2>
        <span className="count">{people.length} joined</span>
      </div>
      <div className="roster-controls">
        <p id="draw-help">{drawHelp}</p>
        <button
          className="draw"
          ref={drawButton}
          aria-describedby="draw-help"
          disabled={people.length < minParticipants || busy}
          onClick={draw}
        >
          <Icon name="gift" size={17} /> Draw names
        </button>
      </div>
      {people.length > 0 && (
        <ul className="ornament-rail">
          {people.map((p) => (
            <li key={p.id} className="ornament-slot">
              <div
                className="bauble-hanger"
                onPointerEnter={(event) => {
                  if (event.pointerType === "mouse") nudge(event.currentTarget, event.clientX);
                }}
              >
                <div className="bauble-face">
                  <span className="bauble-reflection" aria-hidden="true" />
                  <button
                    type="button"
                    className="bauble-name"
                    id={`ornament-${p.id}`}
                    aria-label={"Swing ornament for " + p.name}
                    data-name={p.name}
                    onFocus={event => checkLabel(event.currentTarget)}
                    onPointerEnter={event => checkLabel(event.currentTarget)}
                    onClick={(event) => {
                      event.currentTarget.focus({ preventScroll: true });
                      nudge(event.currentTarget, event.detail ? event.clientX : undefined);
                      soundEffects.play("ornament");
                    }}
                  >
                    <bdi>{p.name}</bdi>
                  </button>
                  <button
                    type="button"
                    className="bauble-delete"
                    disabled={busy}
                    aria-label={"Delete " + p.name}
                    onClick={(event) => {
                      event.currentTarget.focus({ preventScroll: true });
                      requestRemove(p);
                    }}
                  >
                    <Icon name="trash" size={16} />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
