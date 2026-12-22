/** Drawing helpers for the sketch intro: paths, ink strokes, paint strokes and tools. */

export interface Pt {
  x: number;
  y: number;
  /** Pen is lifted before this point. */
  move?: boolean;
}

export type Paint = string | CanvasGradient | CanvasPattern;

const SVG_NS = "http://www.w3.org/2000/svg";

/** Smooth, repeatable wobble in the range -1 to 1. */
const wobble = (t: number, seed: number) =>
  Math.sin(t * 1.7 + seed) * 0.6 + Math.sin(t * 4.3 + seed * 2.1) * 0.4;

/* ── Paths ─────────────────────────────────────────────── */

/** Samples an SVG shape at an even spacing, lifting the pen between sub-paths. */
function sampleShape(shape: SVGGeometryElement, spacing: number, map: (p: Pt) => Pt): Pt[] {
  const total = shape.getTotalLength();
  const count = Math.max(2, Math.ceil(total / spacing));
  const jump = (total / count) * 2.5;
  const pts: Pt[] = [];
  let last: DOMPoint | undefined;
  for (let i = 0; i <= count; i++) {
    const p = shape.getPointAtLength((total * i) / count);
    const lifted = !last || Math.hypot(p.x - last.x, p.y - last.y) > jump;
    pts.push({ ...map({ x: p.x, y: p.y }), move: lifted });
    last = p;
  }
  return pts;
}

/** Samples path data. Each sub-path is measured alone, so none are joined up. */
export function samplePath(d: string, spacing: number, map: (p: Pt) => Pt = p => p): Pt[] {
  return d
    .split(/(?=M)/)
    .filter(Boolean)
    .flatMap(part => {
      const path = document.createElementNS(SVG_NS, "path");
      path.setAttribute("d", part);
      return sampleShape(path, spacing, map);
    });
}

/** A smooth curve through a list of points. */
export function curve(knots: Pt[], spacing: number): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < knots.length - 1; i++) {
    const a = knots[Math.max(0, i - 1)];
    const b = knots[i];
    const c = knots[i + 1];
    const d = knots[Math.min(knots.length - 1, i + 2)];
    const steps = Math.max(1, Math.round(Math.hypot(c.x - b.x, c.y - b.y) / spacing));
    for (let s = i === 0 ? 0 : 1; s <= steps; s++) {
      const t = s / steps;
      const mix = (p0: number, p1: number, p2: number, p3: number) =>
        0.5 *
        (2 * p1 +
          (p2 - p0) * t +
          (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t +
          (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
      pts.push({ x: mix(a.x, b.x, c.x, d.x), y: mix(a.y, b.y, c.y, d.y), move: pts.length === 0 });
    }
  }
  return pts;
}

export function line(x1: number, y1: number, x2: number, y2: number, dash = 0): Pt[] {
  const count = Math.max(2, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 4));
  return Array.from({ length: count + 1 }, (_, i) => ({
    x: x1 + ((x2 - x1) * i) / count,
    y: y1 + ((y2 - y1) * i) / count,
    move: i === 0 || (dash > 0 && i % dash === 0),
  }));
}

export function ellipse(cx: number, cy: number, rx: number, ry: number, turns = 1.06): Pt[] {
  const count = Math.max(16, Math.ceil(((rx + ry) * Math.PI * turns) / 4));
  return Array.from({ length: count + 1 }, (_, i) => {
    const a = -Math.PI / 2 + (Math.PI * 2 * turns * i) / count;
    // Drifts outwards a touch, so the end misses the start like a drawn circle.
    const grow = 1 + (i / count) * 0.025;
    return {
      x: cx + Math.cos(a) * rx * grow,
      y: cy + Math.sin(a) * ry * grow,
      move: i === 0,
    };
  });
}

/** A tilted ellipse, clockwise from the far end of its long side. */
export function orbit(cx: number, cy: number, long: number, short: number, tilt: number): Pt[] {
  const count = Math.ceil(((long + short) * Math.PI) / 4);
  const cos = Math.cos(tilt);
  const sin = Math.sin(tilt);
  return Array.from({ length: count + 1 }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    const u = Math.cos(a) * long;
    const v = Math.sin(a) * short;
    return { x: cx + u * cos - v * sin, y: cy + u * sin + v * cos };
  });
}

/** Box around each printed line of text inside an element, ignoring padding and icons. */
export function textLines(el: Element): DOMRect[] {
  const range = document.createRange();
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const lines: DOMRect[] = [];
  while (walker.nextNode()) {
    range.selectNodeContents(walker.currentNode);
    for (const r of Array.from(range.getClientRects())) {
      if (r.width < 1) continue;
      const prev = lines[lines.length - 1];
      const shared = prev ? Math.min(prev.bottom, r.bottom) - Math.max(prev.top, r.top) : 0;
      if (prev && shared > Math.min(prev.height, r.height) / 2) {
        const left = Math.min(prev.left, r.left);
        const top = Math.min(prev.top, r.top);
        lines[lines.length - 1] = new DOMRect(
          left,
          top,
          Math.max(prev.right, r.right) - left,
          Math.max(prev.bottom, r.bottom) - top
        );
      } else {
        lines.push(r);
      }
    }
  }
  return lines;
}

/* ── Marks ─────────────────────────────────────────────── */

/** Pencil line: one firm pass and one faint, slightly different pass. */
export function inkStroke(
  ctx: CanvasRenderingContext2D,
  pts: Pt[],
  from: number,
  to: number,
  color: string,
  width: number,
  seed: number
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const pass of [0, 1]) {
    const amount = pass ? 1.2 : 0.5;
    const at = (i: number) => ({
      x: pts[i].x + wobble(i * 0.11, seed + pass * 9) * amount,
      y: pts[i].y + wobble(i * 0.13, seed + pass * 9 + 4) * amount,
    });
    ctx.globalAlpha = pass ? 0.4 : 0.95;
    ctx.lineWidth = pass ? width * 0.7 : width;
    ctx.beginPath();
    const start = at(from);
    ctx.moveTo(start.x, start.y);
    for (let i = from + 1; i <= to; i++) {
      const p = at(i);
      if (pts[i].move) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

export interface Coat {
  paint: Paint;
  width: number;
  seed: number;
  /** Keeps the paint inside a shape. */
  clip?: Path2D;
  /** How much some bristles are lighter or darker than others, from 0 to 1. */
  streaks?: number;
}

/**
 * Paint: a row of bristles that run dry at different points, so both ends of the stroke
 * are ragged. With `clip` the start is square, because the shape gives it its edge.
 */
export function paintStroke(
  ctx: CanvasRenderingContext2D,
  pts: Pt[],
  from: number,
  to: number,
  { paint, width, seed, clip, streaks = 0 }: Coat
) {
  const bristles = clip ? 20 : 34;
  const end = pts.length - 1;
  const gap = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
  const normal = (i: number) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(end, i + 1)];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: -(b.y - a.y) / len, y: (b.x - a.x) / len };
  };
  ctx.save();
  if (clip) ctx.clip(clip);
  ctx.lineJoin = "round";
  for (let b = 0; b < bristles; b++) {
    const side = (b / (bristles - 1)) * 2 - 1;
    const own = seed * 13 + b * 2.7;
    // Bristles near the edge trail behind the middle ones, and each a little differently.
    const lag = ((side * side * 0.3 + (wobble(b * 1.3, seed) + 1) * 0.13) * width) / gap;
    const first = clip ? 0 : Math.round(((wobble(b * 2.1, own) + 1) * 0.16 * width) / gap);
    const start = Math.max(first, Math.round(from - lag));
    const stop = to === end ? end : Math.round(to - lag);
    const skipAbove = 1.05 - Math.max(0, Math.abs(side) - 0.7) * 2.2;
    const at = (i: number) => {
      const n = normal(i);
      const offset = (side * width) / 2 + wobble(i * 0.045, own) * width * 0.012;
      return { x: pts[i].x + n.x * offset, y: pts[i].y + n.y * offset };
    };
    ctx.beginPath();
    for (let i = start + 1; i <= stop; i++) {
      if (wobble(i * 0.09, own) > skipAbove) continue;
      const p = at(i - 1);
      const q = at(i);
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
    }
    ctx.lineCap = "round";
    ctx.lineWidth = (width / bristles) * 1.6;
    ctx.strokeStyle = paint;
    ctx.stroke();
    if (!streaks) continue;
    // Square ends, so that the see-through streaks do not double up where pieces join.
    ctx.lineCap = "butt";
    const shade = wobble(b * 1.9, seed) * streaks;
    ctx.strokeStyle = shade > 0 ? `rgba(255,255,255,${shade})` : `rgba(4,20,12,${-shade * 1.4})`;
    ctx.stroke();
  }
  ctx.restore();
}

/* ── Tools ─────────────────────────────────────────────── */

const SPRITE_W = 80;
const SPRITE_H = 20;
const SPRITE_SCALE = 3;

export interface Sprite {
  sharp: HTMLCanvasElement;
  /** Same tool out of focus, for when it moves fast. */
  soft: HTMLCanvasElement;
}

/**
 * A small wooden paint pencil lying along +x with its tip at the left: a pointed
 * tip loaded with colour, a pale collar, a bare wood handle and a dark end.
 */
export function toolSprite(color: string): Sprite {
  const canvas = () => {
    const c = document.createElement("canvas");
    c.width = SPRITE_W * SPRITE_SCALE;
    c.height = SPRITE_H * SPRITE_SCALE;
    return c;
  };
  const sharp = canvas();
  const c = sharp.getContext("2d")!;
  c.scale(SPRITE_SCALE, SPRITE_SCALE);
  c.translate(4, SPRITE_H / 2);

  const across = (stops: [number, string][]) => {
    const g = c.createLinearGradient(0, -5, 0, 5);
    stops.forEach(([at, tone]) => g.addColorStop(at, tone));
    return g;
  };
  const shape = (fill: string | CanvasGradient, draw: () => void) => {
    c.fillStyle = fill;
    c.beginPath();
    draw();
    c.closePath();
    c.fill();
  };

  // Handle: bare wood, narrowing all the way down
  shape(
    across([
      [0, "#c9a277"],
      [0.3, "#fbe9cf"],
      [0.6, "#e6c39a"],
      [1, "#9c7047"],
    ]),
    () => {
      c.moveTo(33, -4.3);
      c.lineTo(63.5, -2.7);
      c.lineTo(63.5, 2.7);
      c.lineTo(33, 4.3);
    }
  );
  // Dark end
  shape(
    across([
      [0, "#6b3436"],
      [0.35, "#7a4344"],
      [1, "#230c0e"],
    ]),
    () => {
      c.moveTo(63, -2.8);
      c.lineTo(69.5, -2.4);
      c.quadraticCurveTo(72, 0, 69.5, 2.4);
      c.lineTo(63, 2.8);
    }
  );
  // Collar: pale, long, and melting into the wood
  const collar = c.createLinearGradient(14, 0, 41, 0);
  collar.addColorStop(0, "#f7efee");
  collar.addColorStop(0.55, "#f3e4e0");
  collar.addColorStop(1, "rgba(243,222,205,0)");
  const collarShape = () => {
    c.moveTo(14, -5);
    c.lineTo(41, -3.9);
    c.lineTo(41, 3.9);
    c.lineTo(14, 5);
  };
  shape(collar, collarShape);
  shape(
    across([
      [0, "rgba(120,92,90,0.42)"],
      [0.3, "rgba(255,255,255,0.5)"],
      [0.62, "rgba(150,120,116,0.1)"],
      [1, "rgba(88,58,58,0.55)"],
    ]),
    collarShape
  );
  // Loaded tip, a little wider than the collar like an arrowhead
  shape(color, () => {
    c.moveTo(0, 0);
    c.bezierCurveTo(4.5, -1.3, 10, -6.6, 17.5, -5.7);
    c.quadraticCurveTo(15.4, 0, 17.5, 5.7);
    c.bezierCurveTo(10, 6.6, 4.5, 1.3, 0, 0);
  });
  shape("rgba(0,0,0,0.26)", () => {
    c.moveTo(1, 0.2);
    c.bezierCurveTo(5.5, 1.6, 10, 6.4, 17.5, 5.7);
    c.quadraticCurveTo(16.7, 3.6, 16.5, 1.4);
    c.quadraticCurveTo(9, 2.2, 1, 0.2);
  });
  c.strokeStyle = "rgba(40,20,22,0.4)";
  c.lineWidth = 0.7;
  c.beginPath();
  c.moveTo(17.5, -5.6);
  c.quadraticCurveTo(15.4, 0, 17.5, 5.6);
  c.stroke();

  const soft = canvas();
  const s = soft.getContext("2d")!;
  s.filter = `blur(${SPRITE_SCALE * 1.5}px)`;
  s.drawImage(sharp, 0, 0);
  return { sharp, soft };
}

export interface Tool {
  sprite: Sprite;
  x: number;
  y: number;
  /** 0 when touching the page, 1 when in the air. */
  lift: number;
  /** Turn away from the usual writing angle. */
  turn: number;
  lean: number;
  blur: number;
  lastX: number;
  lastY: number;
  seed: number;
}

/** Angle of a tool while it writes: tip up and left, handle down and right. */
export const REST_ANGLE = 0.78;

/** Draws a held tool with a soft shadow that spreads as it lifts. */
export function drawTool(ctx: CanvasRenderingContext2D, tool: Tool, time: number, scale: number) {
  const dx = tool.x - tool.lastX;
  const dy = tool.y - tool.lastY;
  tool.lastX = tool.x;
  tool.lastY = tool.y;
  tool.lean += (Math.max(-0.4, Math.min(0.4, dx * 0.02)) - tool.lean) * 0.16;
  // Only a fast move through the air goes out of focus. Working tools stay crisp.
  const haste = Math.min(1, Math.hypot(dx, dy) / 34) * Math.min(1, tool.lift * 1.6);
  tool.blur += (haste - tool.blur) * 0.35;

  const bob = tool.lift * 7 * scale;
  const x = tool.x + Math.sin(time * 1.9 + tool.seed) * bob;
  const y = tool.y + Math.cos(time * 1.5 + tool.seed * 2) * bob;
  const angle = REST_ANGLE + tool.turn + tool.lean + Math.sin(time * 1.3 + tool.seed) * 0.07;
  const size = scale * (1 + tool.lift * 0.1);

  const place = (offsetX: number, offsetY: number, alpha: number, draw: () => void) => {
    if (alpha < 0.02) return;
    ctx.save();
    ctx.translate(x + offsetX, y + offsetY);
    ctx.rotate(angle);
    ctx.scale(size, size);
    ctx.globalAlpha = alpha;
    draw();
    ctx.restore();
  };
  const drop = 3 + tool.lift * 10;
  place(drop * scale, drop * scale * 1.2, 0.4 - tool.lift * 0.2, () => {
    ctx.fillStyle = "#010302";
    ctx.beginPath();
    ctx.ellipse(37, 0, 35, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.imageSmoothingQuality = "high";
  const image = (sprite: HTMLCanvasElement) => () =>
    ctx.drawImage(sprite, -4, -SPRITE_H / 2, SPRITE_W, SPRITE_H);
  place(0, 0, 1 - tool.blur * 0.85, image(tool.sprite.sharp));
  place(0, 0, tool.blur, image(tool.sprite.soft));
}
