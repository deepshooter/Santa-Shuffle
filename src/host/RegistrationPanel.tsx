import { useLayoutEffect, useState, type ComponentProps, type FormEventHandler, type ReactNode, type RefObject } from "react";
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

function MaskedInput({ subject, visible, onToggle, ...input }: ComponentProps<"input"> & {
  subject: string;
  visible: boolean;
  onToggle: () => void;
}) {
  const action = `${visible ? "Hide" : "Show"} ${subject}`;
  return (
    <span className="input-wrap">
      <input
        {...input}
        type={visible ? "text" : "password"}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
      />
      <button
        className="eye"
        type="button"
        aria-label={action}
        aria-controls={input.id}
        title={action}
        disabled={input.disabled}
        onClick={onToggle}
      >
        <Icon name={visible ? "eyeOff" : "eye"} size={17} />
      </button>
    </span>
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
  const [visibleField, setVisibleField] = useState<"giftHint" | "password" | null>(null);
  useLayoutEffect(() => {
    setVisibleField(null);
  }, [passwordRevision, requiresPasswords]);
  useLayoutEffect(() => {
    if (!error) return;
    setVisibleField(null);
    if (!error.field || !document.hasFocus() || document.querySelector("dialog[open]")) return;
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
        <form
          ref={formRef}
          onSubmit={onSubmit}
          onReset={() => setVisibleField(null)}
          onInvalid={() => setVisibleField(null)}
          autoComplete="off"
          onChange={event => {
            if (!error || !(event.target instanceof HTMLInputElement)) return;
            const { name } = event.target;
            if (!error.field || name === error.field || (name === "password" && error.field === "confirm")) clearError();
          }}
        >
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
          <div className="field">
            <label htmlFor="gift-hint">Gift hint <span className="optional">(optional)</span></label>
            <MaskedInput
              id="gift-hint"
              name="giftHint"
              subject="gift hint"
              visible={visibleField === "giftHint"}
              onToggle={() => setVisibleField(visibleField === "giftHint" ? null : "giftHint")}
              disabled={busy}
              placeholder="A chessboard or a mystery novel"
              {...fieldAttributes(error, "giftHint", "gift-hint-help")}
            />
            <small id="gift-hint-help">
              Up to 100 characters for the person buying your gift.
            </small>
          </div>
          {feedback("giftHint")}
          {requiresPasswords && (
            <>
              <div className="field">
                <label htmlFor="password">Envelope password</label>
                <MaskedInput
                  key={passwordRevision}
                  id="password"
                  name="password"
                  subject="password"
                  visible={visibleField === "password"}
                  onToggle={() => setVisibleField(visibleField === "password" ? null : "password")}
                  required
                  disabled={busy}
                  placeholder="Enter your envelope password"
                  {...fieldAttributes(error, "password", "helper")}
                />
              </div>
              {feedback("password")}
              <label className="field" htmlFor="confirm">
                Confirm envelope password
                <input
                  key={passwordRevision}
                  id="confirm"
                  name="confirm"
                  type="password"
                  required
                  autoComplete="off"
                  disabled={busy}
                  placeholder="Enter it once more"
                  {...fieldAttributes(error, "confirm")}
                />
              </label>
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
