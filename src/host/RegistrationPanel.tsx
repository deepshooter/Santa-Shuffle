import { useLayoutEffect, useState, type FormEventHandler, type ReactNode, type RefObject } from "react";
import type { RegistrationError, RegistrationField } from "../game/session";
import { Icon } from "../shared/Icon";
import { MaskedInput } from "../shared/MaskedInput";
import { HangingOrnaments } from "./HangingOrnaments";
import robin from "../assets/post-robin.svg?inline";
import winter from "../assets/winter.svg?inline";
import gifts from "../assets/gifts.svg?inline";

const giftHintPeekMs = 500;

function fieldAttributes(error: RegistrationError | null, field: RegistrationField, help?: string) {
  const invalid = error?.field === field;
  return {
    "aria-invalid": invalid || undefined,
    "aria-describedby": invalid ? [help, "join-error"].filter(Boolean).join(" ") : help,
  };
}

type Props = {
  requiresPasswords: boolean;
  busy: boolean;
  full: boolean;
  passwordRevision: number;
  error: RegistrationError | null;
  clearError: () => void;
  notice: ReactNode;
  clearNotice: () => void;
  formRef: RefObject<HTMLFormElement | null>;
  onSubmit: FormEventHandler<HTMLFormElement>;
};

export function RegistrationPanel({
  requiresPasswords, busy, full, passwordRevision, error, clearError, notice, clearNotice, formRef, onSubmit,
}: Props) {
  const [visibleField, setVisibleField] = useState<"giftHint" | "password" | null>(null);
  const disabled = busy || full;
  useLayoutEffect(() => {
    if (visibleField !== "giftHint") return;
    const timeout = window.setTimeout(() => setVisibleField(null), giftHintPeekMs);
    return () => window.clearTimeout(timeout);
  }, [visibleField]);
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
        <HangingOrnaments />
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
          <span className="village-snow" />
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
        <h2 id="join-heading" tabIndex={-1}>Join the draw</h2>
        <form
          ref={formRef}
          onSubmit={onSubmit}
          onReset={() => setVisibleField(null)}
          onInvalid={() => setVisibleField(null)}
          autoComplete="off"
          onChange={event => {
            if (notice) clearNotice();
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
              disabled={disabled}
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
              onVisibilityChange={show => setVisibleField(show ? "giftHint" : null)}
              disabled={disabled}
              placeholder="A chessboard or a mystery novel"
              {...fieldAttributes(error, "giftHint", "gift-hint-help")}
            />
            <small id="gift-hint-help">
              {visibleField === "giftHint"
                ? "Your hint will hide again in half a second."
                : "Up to 100 characters for the person buying your gift."}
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
                  onVisibilityChange={show => setVisibleField(show ? "password" : null)}
                  required
                  disabled={disabled}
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
                  disabled={disabled}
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
          <button className="primary" disabled={disabled}>
            {full ? "All places filled" : busy ? "Preparing your entry…" : "Join the draw"}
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
