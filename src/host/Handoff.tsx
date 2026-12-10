import { useLayoutEffect, useRef } from "react";
import type { Participant } from "../game/session";
import robin from "../assets/post-robin.svg?inline";
import { Icon } from "../shared/Icon";
import { ScanCard } from "./ScanCard";

const initials = (name: string) =>
  name
    .split(" ")
    .filter((_, i, a) => i === 0 || i === a.length - 1)
    .map((s) => [...s][0])
    .join("")
    .toUpperCase();

type Props = {
  roster: readonly Participant[];
  selected?: Participant;
  envelope: (id: string) => string;
  choose: (id: string) => void;
  collected: (id: string) => void;
  end: () => void;
};

export function Handoff({ roster, selected, envelope, choose, collected, end }: Props) {
  const neutral = useRef<HTMLHeadingElement>(null);
  const pass = useRef<HTMLButtonElement>(null);
  const selectedId = selected?.id;
  useLayoutEffect(() => {
    if (selectedId) pass.current?.focus();
    else neutral.current?.focus();
  }, [selectedId]);
  if (selected) {
    return (
      <section className="card center scan-card">
        <ScanCard
          owner={selected.name}
          fragment={envelope(selected.id)}
          pass={pass}
          done={() => collected(selected.id)}
        />
      </section>
    );
  }
  return (
    <section className="card center">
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
          <button key={p.id} onClick={() => choose(p.id)}>
            <i className={"badge b" + (i % 5)}>{initials(p.name)}</i>
            <strong className="participant-name" dir="auto">
              {p.name}
            </strong>
            {p.collected && <small>Collected</small>}
            <Icon name="arrow" size={16} />
          </button>
        ))}
      </div>
      <button className="quiet" onClick={end}>
        End session
      </button>
    </section>
  );
}
