import { minParticipants, type Participant } from "../game/session";
import { Icon } from "../shared/Icon";

type Props = {
  people: readonly Participant[];
  busy: boolean;
  draw: () => void;
  requestRemove: (person: Participant) => void;
};

function nudge(hanger: HTMLElement) {
  hanger.getAnimations().forEach((animation) => animation.cancel());
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const frames = reduced
    ? [
        { filter: "brightness(1)" },
        { filter: "brightness(1.12) saturate(1.4)" },
        { filter: "brightness(1)" },
      ]
    : [0, -6, 4, -2, 0].map((angle) => ({ transform: `rotate(${angle}deg)` }));
  hanger.animate(frames, {
    duration: reduced ? 350 : 680,
    easing: "ease-in-out",
  });
}

export function OrnamentRoster({ people, busy, draw, requestRemove }: Props) {
  return (
    <section className="roster" aria-labelledby="roster-heading">
      <div className="roster-head">
        <h2 id="roster-heading" tabIndex={-1}>Participant list</h2>
        <span className="count">{people.length} joined</span>
      </div>
      {people.length > 0 && (
        <ul className="ornament-rail">
          {people.map((p) => (
            <li key={p.id} className="ornament-slot">
              <div
                className="bauble-hanger"
                onPointerEnter={(event) => {
                  if (event.pointerType === "mouse") nudge(event.currentTarget);
                }}
              >
                <div className="bauble-face">
                  <button
                    type="button"
                    className="bauble-name"
                    id={`ornament-${p.id}`}
                    aria-label={"Swing ornament for " + p.name}
                    onClick={(event) =>
                      nudge(
                        event.currentTarget.closest<HTMLElement>(
                          ".bauble-hanger",
                        )!,
                      )
                    }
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
      <div className="roster-controls">
        <p>
          {people.length < minParticipants
            ? "Gather at least 3 people to draw names."
            : "Ready when everyone has joined."}
        </p>
        <button
          className="draw"
          disabled={people.length < minParticipants || busy}
          onClick={draw}
        >
          <Icon name="gift" size={17} /> Draw names
        </button>
      </div>
    </section>
  );
}
