import { useId, useSyncExternalStore, type ReactNode } from "react";
import { soundEffects } from "../sound/effects";
import { Modal } from "./Modal";
import { AppearancePicker } from "./Appearance";

export function SettingSwitch({ label, checked, disabled, change, children }: {
  label: string;
  checked: boolean;
  disabled?: boolean;
  change: (enabled: boolean) => void;
  children: ReactNode;
}) {
  const description = useId();
  return (
    <div className="setting-row">
      <label>
        {label}
        <input type="checkbox" role="switch" aria-describedby={description}
          checked={checked} disabled={disabled} onChange={e => change(e.currentTarget.checked)} />
      </label>
      <p id={description}>{children}</p>
    </div>
  );
}

export function SettingsDialog({ children, close }: { children?: ReactNode; close: () => void }) {
  const enabled = useSyncExternalStore(soundEffects.subscribe, soundEffects.isEnabled);
  return (
    <Modal title={children ? "Session settings" : "Envelope settings"} close={close}>
      {children}
      <SettingSwitch label="Sound effects" checked={enabled} change={soundEffects.setEnabled}>
        {children ? "Play paper shuffles and soft chimes in this tab." : "Play a soft chime when you open your envelope."}
      </SettingSwitch>
      <AppearancePicker />
      <button className="primary" onClick={close}>Done</button>
    </Modal>
  );
}
