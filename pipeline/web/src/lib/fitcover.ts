// Grid-safe cover fit, in the browser (same look as pipeline/local/fit_cover.py "gridsafe"): Instagram's profile grid shows
// only the middle 1080x1440 of the 1080x1920 reel cover, so the picture keeps its full width, its top sits at the top of
// that band, and the strips above and below are filled with a soft, darkened mirror of its own edges. Output: JPEG, 1080x1920,
// under YouTube's 2 MB thumbnail limit. Runs on the phone/laptop before upload, so nothing is processed in the cloud.
const W = 1080, H = 1920, BAND = 240, BG = "4,6,14";

function canvas(w: number, h: number) {
  return typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(w, h) : Object.assign(document.createElement("canvas"), { width: w, height: h });
}
type Ctx = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;
const ctxOf = (c: OffscreenCanvas | HTMLCanvasElement) => c.getContext("2d") as Ctx;
const toBlob = (c: OffscreenCanvas | HTMLCanvasElement, q: number): Promise<Blob> =>
  typeof OffscreenCanvas !== "undefined" && c instanceof OffscreenCanvas ? c.convertToBlob({ type: "image/jpeg", quality: q }) : new Promise((res, rej) => (c as HTMLCanvasElement).toBlob((b) => (b ? res(b) : rej(new Error("encode failed"))), "image/jpeg", q));

export async function fitCover(file: Blob, limit = 2_000_000): Promise<Blob> {
  const img = await createImageBitmap(file);
  let pw = W, ph = Math.round((img.height * W) / img.width);
  if (ph > H) { pw = Math.round((img.width * H) / img.height); ph = H; } // taller than 9:16: fit the height
  const y0 = Math.max(0, Math.min(ph > 1440 ? BAND - Math.round(0.01 * ph) : BAND + Math.floor((1440 - ph) / 2), H - ph));
  const x0 = Math.floor((W - pw) / 2);

  // the picture, resized once
  const pic = canvas(pw, ph), pg = ctxOf(pic);
  pg.imageSmoothingQuality = "high";
  pg.drawImage(img, 0, 0, pw, ph);

  // background: mirrored strips of its own edges, blurred, darkened away from the picture
  const bg = canvas(W, H), g = ctxOf(bg);
  g.fillStyle = `rgb(${BG})`; g.fillRect(0, 0, W, H);
  const mirror = (sy: number, sh: number, dy: number) => {
    if (sh <= 0) return;
    g.save(); g.translate(x0, dy + sh); g.scale(1, -1); g.drawImage(pic, 0, sy, pw, sh, 0, 0, pw, sh); g.restore();
  };
  mirror(0, Math.min(y0, ph), y0 - Math.min(y0, ph)); // above: the top edge flipped upwards
  const below = H - (y0 + ph);
  mirror(ph - Math.min(below, ph), Math.min(below, ph), y0 + ph); // below: the bottom edge flipped downwards
  const blurred = canvas(W, H), b = ctxOf(blurred);
  if ("filter" in b) { (b as CanvasRenderingContext2D).filter = "blur(28px)"; }
  b.drawImage(bg, 0, 0);
  if (y0 > 0) { const gr = b.createLinearGradient(0, y0, 0, 0); gr.addColorStop(0, `rgba(${BG},${90 / 255})`); gr.addColorStop(1, `rgba(${BG},${Math.min(1, (90 + (165 * y0) / BAND) / 255)})`); (b as CanvasRenderingContext2D).filter = "none"; b.fillStyle = gr; b.fillRect(0, 0, W, y0); }
  if (below > 0) { const gr = b.createLinearGradient(0, y0 + ph, 0, H); gr.addColorStop(0, `rgba(${BG},${90 / 255})`); gr.addColorStop(1, `rgba(${BG},${Math.min(1, (90 + (165 * below) / BAND) / 255)})`); (b as CanvasRenderingContext2D).filter = "none"; b.fillStyle = gr; b.fillRect(0, y0 + ph, W, below); }

  // the picture on top, with a soft 28 px seam where it meets a filled strip
  const f = 28, soft = canvas(pw, ph), s = ctxOf(soft);
  s.drawImage(pic, 0, 0);
  s.globalCompositeOperation = "destination-in";
  const m = s.createLinearGradient(0, 0, 0, ph);
  m.addColorStop(0, y0 > 0 ? "rgba(0,0,0,0)" : "rgba(0,0,0,1)"); m.addColorStop(f / ph, "rgba(0,0,0,1)");
  m.addColorStop(1 - f / ph, "rgba(0,0,0,1)"); m.addColorStop(1, below > 0 ? "rgba(0,0,0,0)" : "rgba(0,0,0,1)");
  s.fillStyle = m; s.fillRect(0, 0, pw, ph);
  b.drawImage(soft, x0, y0);

  for (const q of [0.95, 0.92, 0.9, 0.88, 0.85, 0.82, 0.8]) {
    const out = await toBlob(blurred, q);
    if (out.size <= limit || q === 0.8) return out;
  }
  throw new Error("cover too large");
}
