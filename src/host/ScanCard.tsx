import { useMemo, type RefObject } from "react";
import robin from "../assets/post-robin.svg?inline";
import { needsEnvelopePassword } from "../envelopes/crypto";
import { envelopeUrl } from "../envelopes/links";
import { Icon } from "../shared/Icon";
import { envelopeQrImage } from "./envelopeQrImage";

export function ScanCard({
  owner,
  fragment,
  done,
  back,
  heading,
}: {
  owner: string;
  fragment: string;
  done: () => void;
  back: () => void;
  heading: RefObject<HTMLHeadingElement | null>;
}) {
  const url = envelopeUrl(fragment);
  const image = useMemo(() => envelopeQrImage(owner, url), [owner, url]);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  const protectedEnvelope = needsEnvelopePassword(fragment);
  return (
    <>
      <div className="scan-copy">
        <button className="scan-back" onClick={back}>
          <Icon name="arrow" size={16} /> Back to names
        </button>
        <div className="courier-vignette" aria-hidden="true">
          <img src={robin} alt="" />
        </div>
        <h1 ref={heading} tabIndex={-1}>
          <bdi className="participant-name">{owner}</bdi>, this is your {image ? "QR code" : "envelope link"}.
        </h1>
        {image ? (
          <p>
            {protectedEnvelope
              ? "Scan with your phone camera and enter your envelope password."
              : "Scan with your phone camera and tap Reveal my match. Anyone with this code can open your envelope."}{" "}
            Save the link or a photo of this code for later.
          </p>
        ) : (
          <>
            <p>
              Your envelope is ready. This address is too long for the scanner, so copy the link to your phone.{" "}
              {protectedEnvelope ? "You’ll need your envelope password to reveal your match."
                : "Keep it private. Anyone with the link can reveal your match."}
            </p>
            <a className="envelope-link" href={url} target="_blank" rel="noopener noreferrer">
              Open my envelope in a new tab
            </a>
          </>
        )}
        {local && (
          <p className="helper">
            Local preview · This address opens on this laptop. Phones need the
            site at a reachable HTTPS address.
          </p>
        )}
        <button className="primary" onClick={done}>
          Done &amp; pass the laptop <Icon name="arrow" />
        </button>
      </div>
      {image && <div className="qr-frame">
        <img
          className="match-qr"
          src={image.src}
          width={image.displaySize}
          height={image.displaySize}
          alt={`Private envelope QR code for ${owner}. Scan with your phone camera.`}
        />
      </div>}
    </>
  );
}
