import type { ReactNode } from "react";
import { maxParticipants, minParticipants, type Participant } from "../game/session";
import { Modal } from "../shared/Modal";
import { SettingsDialog, SettingSwitch } from "../shared/SettingsDialog";

export type DialogState =
  | { kind: "settings" | "guide" | "draw" | "unfinished" | "end" }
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
  returnToEntry: () => void;
  end: () => void;
  remove: (id: string) => void;
};

export function HostDialog({
  dialog, requiresPasswords, canChangePasswords, count, collectedCount, close, changePasswords, draw, returnToEntry, end, remove,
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
      <Modal title="How to play" close={close} focusTitle>
        <p className="play-intro">
          Gather {minParticipants}–{maxParticipants} people around one laptop. Everyone gives one gift
          and receives one. Nobody draws their own name.
        </p>
        <ol className="play-steps">
          <li>
            <h3>Join on the laptop</h3>
            {canChangePasswords && !requiresPasswords && (
              <p>Want passwords? Turn them on in <strong>Settings</strong> before anyone joins.</p>
            )}
            <p>Enter your name and, if you like, a hint about a gift you’d enjoy.
              {requiresPasswords && " Choose your own envelope password."} Select <strong>Join the draw</strong> and pass the laptop.</p>
          </li>
          <li>
            <h3>Draw once for the group</h3>
            <p>Check that everyone is listed. One person selects <strong>Draw names</strong> and
              confirms. This locks the list and makes the matches.</p>
          </li>
          <li>
            <h3>Collect your own QR code</h3>
            <p>Choose your name on the laptop. Scan your code with your phone camera and bookmark the
              link, or photograph the code. Select <strong>Done &amp; pass the laptop</strong>.</p>
          </li>
          <li>
            <h3>Open your envelope on your phone</h3>
            <p>{requiresPasswords ? "Open your link and enter the password you chose. " : "Open your link. "}
              Tap <strong>Reveal my match</strong> to see who you’re buying for and any hint they left.
              {!requiresPasswords && " Anyone with this link can reveal your match, so keep it private."}</p>
          </li>
        </ol>
        <p className="play-reminder"><strong>Keep the laptop tab open</strong> until everyone has saved
          their link or QR code. Refreshing clears the draw. Saved links still work after the session ends.</p>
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
  if (dialog.kind === "unfinished") {
    return (
      <Modal title="One entry is unfinished" close={returnToEntry}>
        <p>
          Only the {count} people on the list will take part. Go back to finish joining,
          or discard this entry and draw names. Drawing locks the list.
        </p>
        <button className="primary" autoFocus onClick={returnToEntry}>Back to form</button>
        <button className="quiet skip-entry" onClick={draw}>Discard entry and draw names</button>
      </Modal>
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
