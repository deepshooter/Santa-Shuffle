import type { ReactNode } from "react";
import type { Participant } from "../game/session";
import { Modal } from "../shared/Modal";
import { SettingsDialog, SettingSwitch } from "../shared/SettingsDialog";

export type DialogState =
  | { kind: "settings" | "guide" | "draw" | "end" }
  | { kind: "remove"; person: Participant };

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
  collectedCount: number;
  close: () => void;
  changePasswords: (enabled: boolean) => void;
  draw: () => void;
  end: () => void;
  remove: (id: string) => void;
};

export function HostDialog({
  dialog, requiresPasswords, canChangePasswords, count, collectedCount, close, changePasswords, draw, end, remove,
}: Props) {
  if (dialog.kind === "settings") {
    return (
      <SettingsDialog close={close}>
        <SettingSwitch label="Require envelope passwords" checked={requiresPasswords}
          disabled={!canChangePasswords} change={changePasswords}>
          {requiresPasswords
            ? "Each person sets their own password."
            : "Anyone with an envelope link can reveal its match."}{" "}
          {canChangePasswords
            ? "This setting locks when the first person joins."
            : "This setting is locked for this session."}
        </SettingSwitch>
      </SettingsDialog>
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
  const remaining = count - collectedCount;
  return (
    <Confirmation
      title={ending ? "End this session?" : "Draw names?"}
      label={ending ? "End session" : "Draw names"}
      close={close}
      confirm={ending ? end : draw}
    >
      {ending
        ? <>
            <strong>{remaining === 0 ? "Everyone has marked their envelope collected."
              : remaining === 1 ? "1 envelope is still marked uncollected."
              : `${remaining} envelopes are still marked uncollected.`}</strong>{" "}
            Ending clears the roster and QR codes from this laptop. Saved links and photos of codes still work.
          </>
        : count + " participants have joined. Drawing locks the roster and prepares one private envelope for each person."}
    </Confirmation>
  );
}
