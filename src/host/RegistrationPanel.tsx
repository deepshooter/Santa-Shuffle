import { useLayoutEffect, useState, type FormEventHandler, type ReactNode, type RefObject } from "react";
import type { RegistrationError, RegistrationField } from "../game/session";
import { Icon } from "../shared/Icon";
import ornaments from "../assets/ornaments.svg?inline";
import robin from "../assets/post-robin.svg?inline";
import winter from "../assets/winter.svg?inline";
import gifts from "../assets/gifts.svg?inline";

function fieldAttributes(error: RegistrationError | null, field: RegistrationField, help?: string) {
  const invalid = error?.field === field;
  return {
    "aria-invalid": invalid || undefined,
    "aria-describedby": invalid ? [help, "join-error"].filter(Boolean).join(" ") : help,
  };
}

function Password({
  label,
  id,
  hint,
  show,
  disabled,
  error,
}: {
  label: string;
  id: "password" | "confirm";
  hint?: string;
  show?: boolean;
  disabled?: boolean;
  error: RegistrationError | null;
}) {
  const [visible, setVisible] = useState(false);
  useLayoutEffect(() => {
    if (error) setVisible(false);
  }, [error]);
  return (
    <label className="field" htmlFor={id}>
      {label}
      <span className="input-wrap">
        <input
          required
          id={id}
          name={id}
          type={visible ? "text" : "password"}
          autoComplete="off"
          disabled={disabled}
          {...fieldAttributes(error, id, hint)}
          placeholder={
            id === "confirm"
              ? "Enter it once more"
              : "Enter your envelope password"
          }
        />
        {show && (
          <button
            className="eye"
            type="button"
            aria-label={visible ? "Mask password" : "Show password"}
            aria-pressed={visible}
            onClick={() => setVisible(!visible)}
          >
            <Icon name="eye" size={17} />
          </button>
        )}
      </span>
    </label>
  );
}

type Props = {
  requiresPasswords: boolean;
  busy: boolean;
  full: boolean;
  passwordRevision: number;
  error: RegistrationError | null;
  clearError: () => void;
  notice: ReactNode;
  formRef: RefObject<HTMLFormElement | null>;
  onSubmit: FormEventHandler<HTMLFormElement>;
};

export function RegistrationPanel({
  requiresPasswords, busy, full, passwordRevision, error, clearError, notice, formRef, onSubmit,
}: Props) {
  useLayoutEffect(() => {
    if (!error?.field || !document.hasFocus() || document.querySelector("dialog[open]")) return;
    const field = formRef.current?.elements.namedItem(error.field);
    if (field instanceof HTMLInputElement) field.focus();
  }, [error, formRef]);
  function feedback(field: RegistrationField) {
    if (error?.field === field)
      return <p className="error join-field-error" id="join-error" role="alert">{error.message}</p>;
  }
  return (
    <div className="columns">
      <section className="hero">
        <img className="ornaments" src={ornaments} alt="" />
        <div className="hero-copy">
          <div className="postline">
            <span>✦</span> THE SECRET SANTA DRAW <span>✦</span>
          </div>
          <h1>
            A little mystery.
            <br />
            <em>A lot of joy.</em>
          </h1>
          <p>
            Gather around, join one at a time, and keep your Christmas
            match a surprise.
          </p>
        </div>
        <div className="landscape" aria-hidden="true">
          <img className="winter" src={winter} alt="" />
          <div className="parcel-illustration">
            <img className="gifts" src={gifts} alt="" />
            <img className="hero-robin" src={robin} alt="" />
          </div>
        </div>
      </section>
      <section className="card register">
        <span className="postage" aria-hidden="true">
          <Icon name="tree" size={28} />
        </span>
        <h2>Join the draw</h2>
        <form ref={formRef} onSubmit={onSubmit} autoComplete="off" onChange={event => {
          if (!error || !(event.target instanceof HTMLInputElement)) return;
          const { name } = event.target;
          if (!error.field || name === error.field || (name === "password" && error.field === "confirm")) clearError();
        }}>
          <label className="field" htmlFor="name">
            Your name
            <input
              id="name"
              name="participantName"
              required
              disabled={busy}
              placeholder="Enter your name"
              autoComplete="off"
              {...fieldAttributes(error, "participantName")}
            />
          </label>
          {feedback("participantName")}
          <label className="field" htmlFor="gift-hint">
            Gift hint <span className="optional">(optional)</span>
            <input
              id="gift-hint"
              name="giftHint"
              autoComplete="off"
              disabled={busy}
              placeholder="A chessboard or a mystery novel"
              {...fieldAttributes(error, "giftHint", "gift-hint-help")}
            />
            <small id="gift-hint-help">
              Up to 100 characters for the person buying your gift.
            </small>
          </label>
          {feedback("giftHint")}
          {requiresPasswords && (
            <>
              <Password
                key={"p" + passwordRevision}
                label="Envelope password"
                id="password"
                hint="helper"
                show
                disabled={busy}
                error={error}
              />
              {feedback("password")}
              <Password
                key={"c" + passwordRevision}
                label="Confirm envelope password"
                id="confirm"
                disabled={busy}
                error={error}
              />
              {feedback("confirm")}
              <p className="helper" id="helper">
                <Icon name="lock" size={15} />
                <span>
                  Use 5–128 characters. Choose a memorable phrase just for
                  this game. You’ll need it to open your envelope on your
                  phone. There’s no password recovery.
                </span>
              </p>
            </>
          )}
          {error && !error.field && (
            <p role="alert" className="error">
              {error.message}
            </p>
          )}
          <button className="primary" disabled={busy || full}>
            {busy ? "Preparing your entry…" : "Join the draw"}
            <Icon name="arrow" size={18} />
          </button>
        </form>
        {notice && (
          <p role="status" className="notice">
            {notice}
          </p>
        )}
      </section>
    </div>
  );
}
