import qrcode from "qrcode-generator";

// Wrap at spaces when possible. Long, unspaced names can span several lines.
function nameLines(ctx: CanvasRenderingContext2D, name: string, maxWidth: number) {
  const letters = typeof Intl.Segmenter === "function"
    ? Array.from(new Intl.Segmenter().segment(name), part => part.segment)
    : Array.from(name);
  const lines: string[] = [];
  let line = "";
  for (const letter of letters) {
    const next = line + letter;
    if (!line || ctx.measureText(next).width <= maxWidth) {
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

export function envelopeQrImage(owner: string, url: string) {
  const code = qrcode(0, "M");
  code.addData(url, "Byte");
  code.make();
  const quietZone = 4;
  const modules = code.getModuleCount() + 2 * quietZone;
  const displaySize = modules * 5;
  const cell = Math.ceil(720 / modules);
  const width = modules * cell;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return { src: code.createDataURL(5, 20), displaySize };

  const nameFont = "46px Georgia, serif";
  const nameWidth = width - 80;
  ctx.font = nameFont;
  const lines = nameLines(ctx, owner, nameWidth);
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
  return { src: canvas.toDataURL("image/png"), displaySize };
}
