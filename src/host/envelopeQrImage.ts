import qrcode from "qrcode-generator";

// Wrap at spaces when possible. Long, unspaced names can span several lines.
function nameLines(name: string, fits: (line: string) => boolean) {
  const letters = typeof Intl.Segmenter === "function"
    ? Array.from(new Intl.Segmenter().segment(name), part => part.segment)
    : Array.from(name);
  const lines: string[] = [];
  let line = "";
  for (const letter of letters) {
    const next = line + letter;
    if (!line || fits(next)) {
      line = next;
      continue;
    }
    const space = next.lastIndexOf(" ");
    lines.push(space < 0 ? line : next.slice(0, space));
    line = space < 0 ? letter : next.slice(space + 1);
  }
  if (line) lines.push(line);
  return lines;
}

const quietZone = 4;
type Code = ReturnType<typeof qrcode>;

function pngCard(code: Code, owner: string, width: number, cell: number) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const nameFont = "46px Georgia, serif";
  const nameWidth = width - 80;
  ctx.font = nameFont;
  const lines = nameLines(owner, line => ctx.measureText(line).width <= nameWidth);
  const headerHeight = 142 + lines.length * 58;
  canvas.width = width;
  canvas.height = headerHeight + width;

  ctx.fillStyle = "#234c3b";
  ctx.fillRect(0, 0, width, 68);
  ctx.fillStyle = "#d4b77c";
  ctx.fillRect(0, 0, width, 4);
  ctx.textAlign = "center";
  ctx.font = "bold 29px Georgia, serif";
  ctx.fillStyle = "#fff5df";
  ctx.fillText("Santa Shuffle", width / 2, 46);
  ctx.font = "20px Georgia, serif";
  ctx.fillStyle = "#e0c28b";
  ctx.fillText("✦", width / 2 - 116, 43);
  ctx.fillText("✦", width / 2 + 116, 43);

  ctx.fillStyle = "#fbf5e8";
  ctx.fillRect(0, 68, width, headerHeight - 68);
  ctx.fillStyle = "#526658";
  ctx.font = "bold 18px system-ui, sans-serif";
  ctx.fillText("SECRET SANTA ENVELOPE FOR", width / 2, 112);
  ctx.font = nameFont;
  ctx.fillStyle = "#793e49";
  lines.forEach((line, i) => ctx.fillText(line, width / 2, 169 + i * 58, nameWidth));
  ctx.fillStyle = "#c9ac75";
  ctx.fillRect(0, headerHeight - 2, width, 2);

  // The bottom square is also the in-game image. Keep its quiet zone pure white.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, headerHeight, width, width);
  ctx.translate(quietZone * cell, headerHeight + quietZone * cell);
  code.renderTo2dContext(ctx, cell);
  const src = canvas.toDataURL("image/png");
  return src.startsWith("data:image/png;") ? src : null;
}

// This card also works in browsers that restrict canvas reading or export.
function svgCard(code: Code, owner: string, width: number, cell: number) {
  const lines = nameLines(owner, line => Array.from(line).length <= 16);
  const headerHeight = 142 + lines.length * 58;
  const labels = lines.map((line, i) => {
    const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
    text.setAttribute("x", "50%");
    text.setAttribute("y", String(169 + i * 58));
    text.textContent = line;
    return new XMLSerializer().serializeToString(text);
  });
  const artwork = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${headerHeight + width}">
    <rect width="100%" height="100%" fill="#fbf5e8"/>
    <rect width="100%" height="68" fill="#234c3b"/>
    <g text-anchor="middle" font-family="Georgia,serif">
      <text x="50%" y="46" font-size="29" font-weight="bold" fill="#fff5df">Santa Shuffle</text>
      <text x="50%" y="112" font-family="sans-serif" font-size="18" fill="#526658">SECRET SANTA ENVELOPE FOR</text>
      <g font-size="42" fill="#793e49">${labels.join("")}</g>
    </g>
    <g transform="translate(0 ${headerHeight})">${code.createSvgTag(cell, quietZone * cell)}</g>
  </svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(artwork);
}

export function envelopeQrImage(owner: string, url: string) {
  const code = qrcode(0, "M");
  code.addData(url, "Byte");
  try {
    code.make();
  } catch {
    // The envelope link still works when its full address exceeds QR capacity.
    return null;
  }
  const modules = code.getModuleCount() + 2 * quietZone;
  const cell = Math.ceil(720 / modules);
  const width = modules * cell;
  let src: string | null = null;
  try {
    src = pngCard(code, owner, width, cell);
  } catch {
    // Some privacy settings throw on canvas export.
  }
  return { src: src ?? svgCard(code, owner, width, cell), displaySize: modules * 5 };
}
