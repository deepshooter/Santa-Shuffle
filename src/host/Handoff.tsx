import { useLayoutEffect, useRef, useState } from "react";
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

const searchKey = (text: string) => text.normalize("NFKC").trim().replace(/\s+/gu, " ").toLowerCase();

type Props = {
  roster: readonly Participant[];
  collectedCount: number;
  selected?: Participant;
  envelope: (id: string) => string;
  choose: (id: string) => void;
  back: () => void;
  collected: (id: string) => void;
  end: () => void;
};

export function Handoff({ roster, collectedCount, selected, envelope, choose, back, collected, end }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  const returnTo = useRef<string | null>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const selectedId = selected?.id;
  useLayoutEffect(() => {
    const previous = returnTo.current && document.getElementById(returnTo.current);
    // A header dialog can dismiss a QR card in the same render. Let the dialog own focus.
    if (!document.querySelector("dialog")) (previous || heading.current)?.focus();
    returnTo.current = null;
  }, [selectedId]);
  if (selected) {
    return (
      <section className="card center scan-card">
        <ScanCard
          owner={selected.name}
          fragment={envelope(selected.id)}
          heading={heading}
          back={() => {
            returnTo.current = `choice-${selected.id}`;
            back();
          }}
          done={() => collected(selected.id)}
        />
      </section>
    );
  }
  const complete = collectedCount === roster.length;
  const needle = searchKey(query);
  const choices = roster.map((person, index) => ({ person, index }))
    .filter(({ person }) => !needle || searchKey(person.name).includes(needle));
  return (
    <section className="card center handoff-card">
      <div className="courier-vignette" aria-hidden="true">
        <img src={robin} alt="" />
      </div>
      <h1 ref={heading} tabIndex={-1}>
        {complete ? "All envelopes collected" : "Choose your name"}
      </h1>
      <p>
        {complete
          ? "Saved links are ready to use. You can end the session or choose your name to scan again."
          : "Choose your envelope, then scan its QR code with your phone."}
      </p>
      <div className="collection-progress">
        <span>{collectedCount} of {roster.length} collected</span>
        <progress aria-hidden="true" value={collectedCount} max={roster.length} />
      </div>
      {complete && (
        <button className="primary finish-session" onClick={end}><Icon name="check" size={17} /> End session</button>
      )}
      {roster.length >= 12 && (
        <div className="name-search">
          <Icon name="search" size={17} />
          <input type="search" aria-label="Find your name" placeholder="Find your name"
            aria-controls="envelope-choices" autoComplete="off" ref={searchInput}
            value={query} onChange={event => setQuery(event.currentTarget.value)} />
          {query && <button onClick={() => {
            setQuery("");
            searchInput.current?.focus();
          }} aria-label="Clear name search">Clear</button>}
        </div>
      )}
      {needle && (
        <p className="search-summary" role="status">
          {choices.length === 0 ? "No names match your search." : choices.length === 1 ? "1 name found" : `${choices.length} names found`}
        </p>
      )}
      <div className="choices" id="envelope-choices">
        {choices.map(({ person: p, index }) => (
          <button key={p.id} id={`choice-${p.id}`} onClick={() => {
            setQuery("");
            choose(p.id);
          }}>
            <i className={"badge b" + (index % 5)} aria-hidden="true">{initials(p.name)}</i>
            <span className="choice-label">
              <strong className="participant-name" dir="auto">{p.name}</strong>
              {p.collected && <small><Icon name="check" size={13} /> Collected</small>}
            </span>
            <Icon name="arrow" size={16} />
          </button>
        ))}
      </div>
      {!complete && <button className="quiet" onClick={end}>End session</button>}
    </section>
  );
}
