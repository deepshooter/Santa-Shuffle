import { useLayoutEffect, useRef, type ReactNode } from "react";
import type { Participant } from "../game/session";

export type DialogState =
  | { kind: "settings" | "guide" | "draw" | "end" }
  | { kind: "remove"; person: Participant };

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

function Confirmation({ title, label, children, close, confirm }: {
  title: string;
  label: string;
  children: ReactNode;
  close: () => void;
  confirm: () => void;
}) {
  return (
    <Modal title={title} close={close}>
      <p>{children}</p>
      <div className="actions">
        <button className="quiet" autoFocus onClick={close}>Cancel</button>
        <button className="primary" onClick={confirm}>{label}</button>
      </div>
    </Modal>
  );
}

type Props = {
  dialog: DialogState;
  requiresPasswords: boolean;
  canChangePasswords: boolean;
  count: number;
  close: () => void;
  changePasswords: (enabled: boolean) => void;
  draw: () => void;
  end: () => void;
  remove: (id: string) => void;
};

export function HostDialog({
  dialog, requiresPasswords, canChangePasswords, count, close, changePasswords, draw, end, remove,
}: Props) {
  if (dialog.kind === "settings") {
    return (
      <Modal title="Session settings" close={close}>
        <div className="session-passwords">
          <label>
            Require envelope passwords
            <input
              type="checkbox"
              role="switch"
              aria-describedby="session-password-help"
              checked={requiresPasswords}
              disabled={!canChangePasswords}
              onChange={(event) => changePasswords(event.currentTarget.checked)}
            />
          </label>
          <p id="session-password-help">
            {requiresPasswords
              ? "Each person sets their own password."
              : "Anyone with an envelope link can reveal its match."}{" "}
            {canChangePasswords
              ? "This setting locks when the first person joins."
              : "This setting is locked for this session."}
          </p>
        </div>
        <button className="primary" onClick={close}>
          Done
        </button>
      </Modal>
    );
  }
  if (dialog.kind === "guide") {
    return (
      <Modal title="How to play" close={close}>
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
        <button className="primary" onClick={close}>
          Got it
        </button>
      </Modal>
    );
  }
  if (dialog.kind === "remove") {
    return (
      <Confirmation
        title="Delete participant?"
        label="Delete participant"
        close={close}
        confirm={() => remove(dialog.person.id)}
      >
        Remove <bdi className="participant-name">{dialog.person.name}</bdi>{" "}
        from this draw? They can join again before names are drawn.
      </Confirmation>
    );
  }
  const ending = dialog.kind === "end";
  return (
    <Confirmation
      title={ending ? "End this session?" : "Draw names?"}
      label={ending ? "End session" : "Draw names"}
      close={close}
      confirm={ending ? end : draw}
    >
      {ending
        ? "This clears the roster and codes from the laptop. Saved codes and links will still work. Make sure everyone has theirs."
        : count + " participants have joined. Drawing locks the roster and prepares one private envelope for each person."}
    </Confirmation>
  );
}
