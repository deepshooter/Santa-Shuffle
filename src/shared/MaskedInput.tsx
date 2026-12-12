import type { ComponentProps } from "react";
import { Icon } from "./Icon";

type Props = ComponentProps<"input"> & {
  id: string;
  subject: string;
  visible: boolean;
  onVisibilityChange: (visible: boolean) => void;
};

export function MaskedInput({ id, subject, visible, onVisibilityChange, onChange, ...input }: Props) {
  const action = `${visible ? "Hide" : "Show"} ${subject}`;
  return (
    <span
      className="input-wrap"
      onBlur={event => {
        if (visible && (event.target instanceof HTMLInputElement || !event.currentTarget.contains(event.relatedTarget))) {
          onVisibilityChange(false);
        }
      }}
      onKeyDown={event => {
        if (visible && event.key === "Escape") onVisibilityChange(false);
      }}
    >
      <input
        {...input}
        id={id}
        type={visible ? "text" : "password"}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        onChange={event => {
          if (visible && event.currentTarget.value === "") onVisibilityChange(false);
          onChange?.(event);
        }}
      />
      <button
        className="eye"
        type="button"
        aria-label={action}
        aria-controls={id}
        title={action}
        disabled={input.disabled}
        onMouseDown={event => {
          if (event.button !== 0) return;
          // Keep the caret in the field when checking a value with the pointer.
          event.preventDefault();
          document.getElementById(id)?.focus({ preventScroll: true });
        }}
        onClick={() => onVisibilityChange(!visible)}
      >
        <Icon name={visible ? "eyeOff" : "eye"} size={17} />
      </button>
    </span>
  );
}
