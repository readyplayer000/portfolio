/** Runs the drawing intro: measures the page, splits it into strokes and shares them out. */
import { gsap } from "gsap";
import artwork from "./artwork.json";
import { ASCENT, GLYPHS, PEN_WIDTH, UNITS_PER_EM } from "./glyphs";
import {
  curve,
  drawTool,
  ellipse,
  inkStroke,
  line,
  orbit,
  paintStroke,
  REST_ANGLE,
  samplePath,
  textLines,
  toolSprite,
  type Paint,
  type Pt,
  type Sprite,
  type Tool,
} from "./sketch";

const CREAM = "#f4f2eb";
const GREEN = "#0ae448";
const LIME = "#c5dc4e";
const VIOLET = "#b9a3e3";
const NIGHT = "#080908";
/** Pencil line that gets painted over. */
const GUIDE = "#8a8982";

/**
 * Faint glows on the blank page, in the hero picture's colours. They are gone by the time the
 * painting starts, so all of it lands on the page's own black. x and y are percentages.
 */
export const BLOBS = [
  { color: "#a3b842", x: 82, y: 24, alpha: 0.085 },
  { color: "#7d68c4", x: 58, y: 96, alpha: 0.06 },
  { color: "#0ae448", x: 4, y: 0, alpha: 0.035 },
];

/** Pencil colours for the outlines of the picture, by what they outline. */
const PENCIL = { lime: "#8c9c3e", stone: "#6f716a", glass: "#8b7bb0" };

/** How long the page stays empty before the pencils come in, in seconds. */
const BLANK_FOR = 1.2;
/** How long fresh paint stays bright, in seconds. */
const GLOW_FOR = 0.5;
/** How bright fresh paint is, from 0 to 1. */
const FRESH = 0.9;
/** How long the pencils take to gather in a ring before they burst out and draw. */
const GATHER_FOR = 0.85;
/** Speeds up or slows down all the drawing. */
const PACE = 1.08;
/** Longest wait for the fonts and the hero picture before drawing starts anyway. */
const LOAD_WAIT_MS = 1800;
/** If something stalls, show the page after this long. */
const STALL_MS = 14000;

/** artwork.json is traced from the hero picture, in the pixels of its 1920 x 1080 original. */
const ART_W = 1920;
const ART_H = 1080;
/** The glass balls in that picture: centre x, centre y, radius. */
const ART_BALLS = [
  [1364, 681, 51],
  [826, 893, 46],
  [1774, 264, 22],
  [1744, 492, 18],
];
/**
 * Everything in it turns around one tilted ellipse, so the paint goes on that way too.
 * Centre x, centre y, half the short side, brush width.
 */
const ART_ORBITS = [
  [1518, 478, 237, 120],
  [1531, 583, 240, 150],
  [1531, 583, 150, 140],
  [1531, 583, 330, 150],
  [1531, 583, 70, 130],
  [1531, 583, 430, 160],
];
const ORBIT_STRETCH = 2.36;
const ORBIT_TILT = -0.64;

interface Stage {
  wash: HTMLElement;
  art: HTMLCanvasElement;
  glow: HTMLCanvasElement;
  ink: HTMLCanvasElement;
  tools: HTMLCanvasElement;
  pill: HTMLElement;
  onDone: () => void;
}

/** One pencil of the crew. */
interface Pencil extends Tool {
  tint: string;
}

/** One action by one pencil. `step` gets progress from 0 to 1 and returns where the tip is. */
interface Task {
  start: Pt;
  end: Pt;
  duration: number;
  tint: string;
  step: (progress: number) => Pt;
  /** Earliest start, in seconds. */
  ready: number;
  /** Tasks that must be finished first. */
  needs?: Task[];
  before?: () => void;
  after?: () => void;
}

export function playIntro({
  wash,
  art: artCanvas,
  glow: glowCanvas,
  ink: inkCanvas,
  tools: toolCanvas,
  pill,
  onDone,
}: Stage) {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const small = W < 768;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const art = prepare(artCanvas, W, H, ratio);
  const glow = prepare(glowCanvas, W, H, 1);
  const ink = prepare(inkCanvas, W, H, ratio);
  const air = prepare(toolCanvas, W, H, ratio);

  const all = Array.from(document.querySelectorAll<HTMLElement>("[data-sk]"));
  const parts = (name: string) =>
    all.filter(el => {
      const r = el.getBoundingClientRect();
      return el.dataset.sk === name && r.width > 0 && r.top < H;
    });
  const reveal = (el: HTMLElement, how: "fade" | "now" = "fade") => {
    el.dataset.skIn ??= how;
  };

  /* ── Pencils ─────────────────────────────────────────── */

  const sprites = new Map<string, Sprite>();
  const spriteFor = (tint: string) => {
    let sprite = sprites.get(tint);
    if (!sprite) sprites.set(tint, (sprite = toolSprite(tint)));
    return sprite;
  };
  const toolScale = gsap.utils.clamp(0.4, 0.58, W / 2880);

  const crew: Pencil[] = Array.from({ length: small ? 14 : 24 }, (_, i) => {
    const tint = [CREAM, GREEN, LIME, CREAM, VIOLET, GREEN][i % 6];
    return {
      tint,
      sprite: spriteFor(tint),
      x: -999,
      y: -999,
      lastX: -999,
      lastY: -999,
      lift: 1,
      turn: 0,
      lean: 0,
      blur: 0,
      seed: i * 1.7,
    };
  });

  /** The ring the pencils gather in, tips to the middle. It starts wider than the screen. */
  const ring = { on: true, radius: Math.hypot(W, H) * 0.62, angle: 0 };
  const ringSize = gsap.utils.clamp(46, 96, Math.min(W, H) * 0.12);
  const moveRing = () =>
    crew.forEach((tool, i) => {
      const a = (i / crew.length) * Math.PI * 2 + ring.angle;
      tool.x = W / 2 + Math.cos(a) * ring.radius;
      tool.y = H * 0.47 + Math.sin(a) * ring.radius;
      tool.turn = gsap.utils.wrap(-Math.PI, Math.PI, a - REST_ANGLE);
    });
  /** The wave that spreads out when they burst from it. */
  const wave = { size: 0, alpha: 0 };

  /* ── Kinds of task ───────────────────────────────────── */

  /**
   * Moves along a path and draws as it goes. `swing` waves the tip from side to side, for
   * strokes that are wider than the pencil: how far, and the distance per wave.
   */
  const follow = (
    pts: Pt[],
    duration: number,
    tint: string,
    ready: number,
    draw: (from: number, to: number) => void,
    swing?: { size: number; every: number }
  ): Task => {
    const last = pts.length - 1;
    const at = (i: number): Pt => {
      if (!swing) return pts[i];
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(last, i + 1)];
      const gap = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const side = Math.sin((i * gap * Math.PI) / swing.every) * swing.size;
      return { x: pts[i].x - ((b.y - a.y) / gap) * side, y: pts[i].y + ((b.x - a.x) / gap) * side };
    };
    let done = 0;
    return {
      start: at(0),
      end: at(last),
      duration,
      tint,
      ready,
      step: progress => {
        const to = Math.max(done, Math.round(progress * last));
        if (to > done) draw(done, to);
        done = to;
        return at(to);
      },
    };
  };

  const sketch = (
    ctx: CanvasRenderingContext2D,
    pts: Pt[],
    tint: string,
    width: number,
    duration: number,
    ready: number
  ) => {
    const seed = pts[0].x + pts[0].y;
    return follow(pts, duration, tint, ready, (from, to) =>
      inkStroke(ctx, pts, from, to, tint, width, seed)
    );
  };

  /** Uncovers real text line by line, with the pencil at the edge as if writing it. */
  const write = (el: HTMLElement, tint: string, ready: number, wholeBox = false): Task => {
    const box = el.getBoundingClientRect();
    const lines = wholeBox ? [box] : textLines(el);
    const total = lines.reduce((sum, l) => sum + l.width, 0);
    const pen = (l: DOMRect, x: number): Pt => ({
      x,
      y: l.top + l.height * (0.55 + Math.sin(x * 0.2) * 0.25),
    });
    const last = lines[lines.length - 1];
    // Undo any scale on the element, because clip-path works in its own pixels.
    const unit = el.offsetWidth / box.width || 1;
    return {
      start: pen(lines[0], lines[0].left),
      end: pen(last, last.right),
      duration: gsap.utils.clamp(0.28, 0.95, total / 720),
      tint,
      ready,
      before: () => {
        el.style.clipPath = "inset(0 100% 0 0)";
        reveal(el, "now");
      },
      step: progress => {
        let left = progress * total;
        let i = 0;
        while (i < lines.length - 1 && left > lines[i].width) left -= lines[i++].width;
        const x = lines[i].left + left;
        const edge = (x - box.left) * unit;
        const right = box.width * unit + 4;
        const top = i === 0 ? -6 : (lines[i].top - box.top) * unit;
        const bottom = (i === lines.length - 1 ? box.height + 6 : lines[i].bottom - box.top) * unit;
        el.style.clipPath = `polygon(-14px -6px, ${right}px -6px, ${right}px ${top}px, ${edge}px ${top}px, ${edge}px ${bottom}px, -14px ${bottom}px)`;
        return pen(lines[i], x);
      },
      after: () => {
        el.style.clipPath = "";
      },
    };
  };

  /** Uncovers a small mark with the pencil going around it. */
  const sweep = (el: HTMLElement, tint: string, ready: number): Task => {
    const r = el.getBoundingClientRect();
    const at = (progress: number): Pt => {
      const a = progress * Math.PI * 2 - Math.PI / 2;
      return {
        x: r.left + r.width / 2 + Math.cos(a) * r.width * 0.36,
        y: r.top + r.height / 2 + Math.sin(a) * r.height * 0.36,
      };
    };
    return {
      start: at(0),
      end: at(1),
      duration: 0.5,
      tint,
      ready,
      before: () => {
        el.style.maskImage = "linear-gradient(transparent, transparent)";
        reveal(el, "now");
      },
      step: progress => {
        el.style.maskImage = `conic-gradient(#000 ${progress * 360}deg, transparent ${progress * 360 + 14}deg)`;
        return at(progress);
      },
      after: () => {
        el.style.maskImage = "";
      },
    };
  };

  /* ── The drawing ─────────────────────────────────────── */

  const build = (fontReady: boolean) => {
    const tasks: Task[] = [];
    const add = <T extends Task | Task[]>(made: T): T => {
      tasks.push(...(Array.isArray(made) ? made : [made]));
      return made;
    };
    /** Things to do once a group of tasks is finished. */
    const finales: { group: Task[]; delay: number; run: () => void }[] = [];
    const once = (group: Task[], run: () => void, delay = 0) => finales.push({ group, run, delay });

    /* The picture: outlines in pencil, then paint along its curves. */
    const [artBox] = parts("art");
    const picture = artBox?.querySelector("img");
    if (artBox && picture) {
      const { x, y, scale } = coverFit(picture);
      const place = (px: number, py: number): Pt => ({ x: x + px * scale, y: y + py * scale });

      const outlines = (Object.keys(PENCIL) as (keyof typeof PENCIL)[]).flatMap(kind =>
        artwork[kind].map(flat => {
          const knots: Pt[] = [];
          for (let i = 0; i < flat.length; i += 2) knots.push(place(flat[i], flat[i + 1]));
          return { tint: PENCIL[kind], pts: curve(knots, 4) };
        })
      );
      ART_BALLS.forEach(([cx, cy, r]) => {
        const c = place(cx, cy);
        outlines.push({ tint: PENCIL.glass, pts: ellipse(c.x, c.y, r * scale, r * scale) });
      });
      const seen = outlines.flatMap(({ tint, pts }) =>
        onScreen(pts, W, H, 10).map(run => ({ tint, pts: run }))
      );
      const lines = add(
        seen.map(({ tint, pts }, i) => {
          const duration = gsap.utils.clamp(0.16, 0.85, (pts.length * 4) / 900);
          return sketch(art, pts, tint, 1.2, duration, (i / seen.length) * 1.1);
        })
      );

      const paintFrom = (canvas: HTMLCanvasElement, density: number) => {
        const pattern = art.createPattern(canvas, "no-repeat")!;
        pattern.setTransform(new DOMMatrix().scale(1 / density));
        return pattern;
      };
      const paint = paintFrom(paintedPage(picture, W, H, ratio, false), ratio);
      const fresh = paintFrom(paintedPage(picture, W, H, 1, true), 1);
      const passes = ART_ORBITS.flatMap(([cx, cy, short, brush], ring) => {
        const c = place(cx, cy);
        const width = brush * scale;
        const path = orbit(c.x, c.y, short * ORBIT_STRETCH * scale, short * scale, ORBIT_TILT);
        return onScreen(path, W, H, width / 2).flatMap(run => {
          // Several pencils share each ring, one behind the other.
          const count = Math.max(1, Math.round(run.length / (small ? 70 : 105)));
          return Array.from({ length: count }, (_, i) => {
            const from = Math.floor((run.length * i) / count);
            const to = Math.floor((run.length * (i + 1)) / count) + 14;
            const pts = run.slice(Math.max(0, from - 6), to);
            const seed = ring * 7 + i * 3;
            return follow(
              pts,
              gsap.utils.clamp(0.45, 1.1, (pts.length * 4) / 560),
              ring === 0 ? LIME : [CREAM, VIOLET, LIME][(ring + i) % 3],
              1.55 + ring * 0.16 + i * 0.05,
              (f, t) => {
                paintStroke(art, pts, f, t, { paint, width, seed });
                paintStroke(glow, pts, f, t, { paint: fresh, width: width * 0.96, seed });
              },
              { size: width * 0.2, every: 180 }
            );
          });
        });
      });
      add(passes);
      once(
        [...lines, ...passes],
        () => {
          art.save();
          // The same black goes underneath first: fading in on see-through pixels shifts the colour.
          art.globalCompositeOperation = "destination-over";
          art.fillStyle = NIGHT;
          art.fillRect(0, 0, W, H);
          art.globalCompositeOperation = "source-over";
          art.fillStyle = paint;
          gsap.to(
            {},
            {
              duration: 0.4,
              onUpdate: () => {
                art.globalAlpha = 0.14;
                art.fillRect(0, 0, W, H);
              },
              onComplete: () => {
                art.globalAlpha = 1;
                art.fillRect(0, 0, W, H);
                art.restore();
                parts("art").forEach(el => reveal(el));
                parts("fade").forEach(el => reveal(el));
              },
            }
          );
        },
        0.1
      );
    }

    /* The name. */
    const named: Task[] = [];
    const [solid] = parts("word");
    const [hollow] = parts("outline");
    if (!fontReady) {
      // The letter shapes would not line up with another font, so write the name instead.
      [solid, hollow].forEach((el, i) => el && add(write(el, CREAM, 0.2 + i * 0.3)));
    } else {
      if (solid) {
        const word = measureWord(solid);
        const painted = word.letters.flatMap((letter, i) => {
          const outline = add(
            sketch(ink, letter.outline, GUIDE, 1, letter.outline.length / 300, i * 0.07)
          );
          const strokes = letter.strokes.map(pts =>
            follow(
              pts,
              gsap.utils.clamp(0.22, 0.7, pts.length / 125),
              CREAM,
              0,
              (f, t) =>
                paintStroke(ink, pts, f, t, {
                  paint: CREAM,
                  width: word.penWidth,
                  seed: pts[0].x,
                  clip: letter.shape,
                  streaks: 0.1,
                }),
              { size: word.penWidth * 0.32, every: word.penWidth * 0.95 }
            )
          );
          strokes.forEach(stroke => (stroke.needs = [outline]));
          once(add(strokes), () => settleLetter(ink, letter.shape, CREAM));
          return strokes;
        });
        named.push(...painted);
        once(
          painted,
          () => {
            reveal(solid);
            word.letters.forEach(({ shape }) => rubOut(ink, shape));
          },
          0.4
        );
      }
      if (hollow) {
        const word = measureWord(hollow);
        const width = parseFloat(getComputedStyle(hollow).webkitTextStrokeWidth) || 1.5;
        const drawn = add(
          word.letters.map((letter, i) =>
            sketch(ink, letter.outline, CREAM, width, letter.outline.length / 260, 0.3 + i * 0.1)
          )
        );
        once(drawn, () => {
          reveal(hollow);
          word.letters.forEach(({ shape }) => rubOut(ink, shape));
        });
      }
    }

    /* The rings. */
    const [rings] = parts("rings");
    if (rings) {
      const circles = Array.from(rings.querySelectorAll<HTMLElement>(".kinetic-arc")).map(arc => {
        const r = arc.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        return {
          pts: ellipse(cx, cy, arc.offsetWidth / 2, arc.offsetHeight / 2),
          tint: getComputedStyle(arc).borderTopColor,
        };
      });
      const drawn = add(
        circles.map(({ pts, tint }, i) =>
          sketch(ink, pts, tint, 1.3, 1.1 - i * 0.25, 0.2 + i * 0.2)
        )
      );
      // Not before the name is real, because on phones the rings cross it.
      once(
        [...drawn, ...named],
        () => {
          reveal(rings);
          circles.forEach(({ pts }) => rubOut(ink, trace(pts)));
        },
        0.8
      );
    }

    /* Everything small. */
    parts("logo").forEach(el => add(sweep(el, LIME, 0.1)));
    parts("write").forEach((el, i) => add(write(el, i % 3 === 1 ? GREEN : CREAM, 0.15 + i * 0.1)));
    parts("glyph").forEach(el => add(sweep(el, LIME, 0.8)));
    parts("ribbon").forEach(el => add(write(el, GREEN, 1.2, true)));
    parts("intro").forEach(el => add(write(el, CREAM, 1.1)));
    parts("scroll").forEach(el => add(write(el, GREEN, 1.4, true)));
    parts("button").forEach(el => {
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const outline = add(
        sketch(ink, ellipse(cx, cy, r.width / 2, r.height / 2), GREEN, 1.6, 0.4, 1.2)
      );
      const disc = new Path2D();
      disc.arc(cx, cy, r.width / 2, 0, Math.PI * 2);
      const rows = [0.2, 0.5, 0.8].flatMap((t, i) => {
        const y = r.top + r.height * t;
        return i % 2 ? line(r.right, y, r.left, y) : line(r.left, y, r.right, y);
      });
      const fill = add(
        follow(rows, 0.45, GREEN, 0, (f, t) =>
          paintStroke(ink, rows, f, t, {
            paint: GREEN,
            width: r.height * 0.42,
            seed: 5,
            clip: disc,
            streaks: 0.1,
          })
        )
      );
      fill.needs = [outline];
      fill.after = () => reveal(el);
    });

    /* Share the tasks out: each goes to whichever pencil can get there first. */
    const tl = gsap.timeline({ onComplete: () => settle(false) });
    const ends = new Map<Task, number>();
    const free = crew.map(tool => ({ tool, at: 0, x: tool.x, y: tool.y }));
    const waiting = [...tasks];
    const readyAt = (t: Task) => Math.max(t.ready, ...(t.needs ?? []).map(n => ends.get(n)!));
    while (waiting.length) {
      const open = waiting.filter(t => (t.needs ?? []).every(n => ends.has(n)));
      const task = open.reduce((best, t) => (readyAt(t) < readyAt(best) ? t : best));
      waiting.splice(waiting.indexOf(task), 1);

      const offers = free.map(slot => {
        const gap = Math.hypot(task.start.x - slot.x, task.start.y - slot.y);
        const hop = gsap.utils.clamp(0.07, 0.5, gap / 1500);
        const begin = Math.max(slot.at + hop, readyAt(task));
        const recolour = slot.tool.tint === task.tint ? 0 : 0.04;
        return { slot, gap, hop, begin, cost: begin + hop * 0.35 + recolour };
      });
      const { slot, gap, hop, begin } = offers.reduce((best, o) => (o.cost < best.cost ? o : best));
      const end = begin + task.duration;
      perform(tl, slot.tool, task, slot.at, begin, gap, hop);
      ends.set(task, end);
      Object.assign(slot, { at: end, x: task.end.x, y: task.end.y });
      slot.tool.tint = task.tint;
    }
    finales.forEach(({ group, delay, run }) =>
      tl.call(run, undefined, Math.max(0, ...group.map(t => ends.get(t)!)) + delay)
    );
    // Once a pencil has nothing left it hovers, or carries on out if it ended at the side.
    free.forEach(({ tool, at, x, y }) => {
      const out = x < 60 ? -0.12 * W : x > W - 60 ? 1.06 * W : x + W * 0.025;
      tl.to(tool, { x: out, y: y + H * 0.05, lift: 1, duration: 0.35, ease: "power2.out" }, at);
    });

    const bar = pill.querySelector<HTMLElement>("[data-bar]")!;
    tl.eventCallback("onUpdate", () => {
      bar.style.transform = `scaleX(${tl.progress()})`;
    });
    return tl.timeScale(PACE);
  };

  /**
   * Adds one task to the timeline. The pencil sets off as soon as it is free, waits above
   * the start of the stroke if it is early, then draws.
   */
  const perform = (
    tl: gsap.core.Timeline,
    tool: Pencil,
    task: Task,
    leave: number,
    begin: number,
    gap: number,
    hop: number
  ) => {
    const move = { t: 0 };
    const from = { x: 0, y: 0, turn: 0 };
    tl.to(
      move,
      {
        t: 1,
        duration: Math.min(begin - leave, hop * 1.5),
        ease: "power2.inOut",
        onStart: () => {
          from.x = tool.x;
          from.y = tool.y;
          from.turn = tool.turn;
        },
        onUpdate: () => {
          const arc = Math.sin(move.t * Math.PI);
          tool.x = from.x + (task.start.x - from.x) * move.t;
          tool.y = from.y + (task.start.y - from.y) * move.t - arc * Math.min(40, gap * 0.14);
          tool.turn = from.turn * (1 - move.t);
          tool.lift = Math.max(
            tool.lift * (1 - move.t),
            Math.min(1, gap / 120) * (arc * 0.5 + 0.5)
          );
          if (move.t > 0.5) tool.sprite = spriteFor(task.tint);
        },
      },
      leave
    );
    const run = { p: 0 };
    tl.to(
      run,
      {
        p: 1,
        duration: task.duration,
        ease: "sine.inOut",
        onStart: task.before,
        onUpdate: () => {
          const p = task.step(run.p);
          tool.x = p.x;
          tool.y = p.y;
          tool.lift = Math.max(0, tool.lift - 0.2);
        },
        onComplete: task.after,
      },
      begin
    );
  };

  /* ── Ending ──────────────────────────────────────────── */

  let main: gsap.core.Timeline | undefined;
  let settling = false;
  let destroyed = false;

  /** Shows whatever is left and clears the drawing away. */
  const settle = (quick: boolean) => {
    if (settling || destroyed) return;
    settling = true;
    ring.on = false;
    stopListening();
    main?.kill();
    all.forEach(el => {
      el.style.clipPath = "";
      el.style.maskImage = "";
      reveal(el);
    });
    const time = quick ? 0.5 : 0.8;
    gsap.killTweensOf(crew);
    gsap
      .timeline({ onComplete: onDone })
      .to([wash, artCanvas, glowCanvas], { opacity: 0, duration: time, ease: "power2.inOut" }, 0)
      .to(inkCanvas, { opacity: 0, duration: time * 0.8, ease: "power1.inOut" }, 0)
      .to(pill, { opacity: 0, y: 14, duration: 0.3 }, 0)
      .to(
        crew,
        {
          // Each leaves by the side it is nearest to.
          x: (i: number) => (crew[i].x < W / 2 ? -0.15 : 1.12) * W,
          y: (i: number) => crew[i].y + gsap.utils.random(-0.35, 0.2) * H,
          lift: 1,
          duration: time * 0.75,
          ease: "power2.in",
          stagger: { amount: time * 0.22, from: "random" },
        },
        0
      );
  };
  const skip = () => settle(true);

  /* ── Start ───────────────────────────────────────────── */

  const onScroll = () => window.scrollY > 40 && skip();
  const onKey = (e: KeyboardEvent) => {
    // Tab reaches the skip button, and Enter or Space there presses it.
    const onButton = e.target instanceof HTMLButtonElement;
    if (!onButton && !["Tab", "Shift", "Control", "Alt", "Meta"].includes(e.key)) skip();
  };
  const onResize = () => window.innerWidth !== W && skip();
  const stopListening = () => {
    window.removeEventListener("wheel", skip);
    window.removeEventListener("touchmove", skip);
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("resize", onResize);
    window.clearTimeout(stallTimer);
  };
  window.addEventListener("wheel", skip, { passive: true });
  window.addEventListener("touchmove", skip, { passive: true });
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("keydown", onKey);
  window.addEventListener("resize", onResize);

  // A background tab pauses the animation, so only count time while it is seen.
  let stallTimer = 0;
  const watchForStall = () => {
    stallTimer = window.setTimeout(() => {
      if (document.hidden) watchForStall();
      else skip();
    }, STALL_MS);
  };
  watchForStall();

  let cooledAt = 0;
  const drawTools = (time: number) => {
    // Fresh paint cools down. Every other frame, because tiny steps get rounded away.
    if (time - cooledAt > 0.03) {
      glow.save();
      glow.globalCompositeOperation = "destination-out";
      glow.globalAlpha = 1 - Math.exp((cooledAt - time) / GLOW_FOR);
      glow.fillRect(0, 0, W, H);
      glow.restore();
      cooledAt = time;
    }
    air.clearRect(0, 0, W, H);
    if (ring.on) moveRing();
    if (wave.alpha > 0.01) {
      air.beginPath();
      air.arc(W / 2, H * 0.47, wave.size, 0, Math.PI * 2);
      air.strokeStyle = `rgba(10, 228, 72, ${wave.alpha})`;
      air.lineWidth = 1.5;
      air.stroke();
    }
    crew.forEach(tool => drawTool(air, tool, time, toolScale));
  };

  pill.querySelector("[data-crew]")!.textContent = String(crew.length);
  const context = gsap.context(() => {
    gsap.ticker.add(drawTools);
    gsap.to(wash, { opacity: 1, duration: 0.5, ease: "power1.out" });
    gsap.fromTo(
      wash.children,
      { scale: 0.5 },
      { scale: 1, duration: 1.8, ease: "power3.out", stagger: 0.05 }
    );
    gsap.to(wash.children, {
      xPercent: "random(-16, 16)",
      yPercent: "random(-14, 14)",
      duration: "random(2.6, 4)",
      ease: "sine.inOut",
      repeat: -1,
      yoyo: true,
    });
    gsap.to(pill, { opacity: 1, duration: 0.5, delay: BLANK_FOR });
    gsap.to(ring, { radius: ringSize, duration: GATHER_FOR, delay: BLANK_FOR, ease: "power3.out" });
    // It keeps turning for as long as the page still has to load.
    gsap.to(ring, { angle: "+=1000", duration: 400, delay: BLANK_FOR, ease: "none" });
  });

  const font = document.fonts
    .load('700 100px "Space Grotesk"')
    .then(faces => faces.length > 0)
    .catch(() => false);
  const picture = document.querySelector<HTMLImageElement>('[data-sk="art"] img');
  const loaded = Promise.all([font, picture?.decode().catch(() => {})]).then(([ok]) => ok);
  const timeout = new Promise<boolean>(done => setTimeout(() => done(false), LOAD_WAIT_MS));
  const gathered = new Promise<void>(done => gsap.delayedCall(BLANK_FOR + GATHER_FOR, done));
  Promise.all([Promise.race([loaded, timeout]), gathered]).then(async ([ready]) => {
    if (destroyed || settling) return;
    // A slow picture should not cost the lettering, so ask about the font again.
    const fontReady = ready || (await Promise.race([font, Promise.resolve(false)]));
    try {
      context.add(() => {
        moveRing();
        ring.on = false;
        main = build(fontReady);
        gsap.to(wash.children, { opacity: 0, duration: 1.5, ease: "sine.inOut" });
        gsap.fromTo(
          wave,
          { size: ringSize, alpha: 0.4 },
          { size: Math.hypot(W, H) * 0.6, alpha: 0, duration: 1.2, ease: "power2.out" }
        );
      });
    } catch (error) {
      console.error("[Drawing intro] could not draw the page", error);
      skip();
    }
  });

  return {
    skip,
    destroy: () => {
      destroyed = true;
      stopListening();
      gsap.ticker.remove(drawTools);
      // Not revert(): that would replay each task's first frame and hide its element again.
      context.kill();
    },
  };
}

/* ── Helpers ───────────────────────────────────────────── */

/** Sizes a full-screen canvas for the display, in CSS pixel units. */
function prepare(canvas: HTMLCanvasElement, width: number, height: number, ratio: number) {
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(ratio, ratio);
  return ctx;
}

/** Where `object-fit: cover` puts a picture, using its own object-position. */
function coverFit(picture: HTMLImageElement) {
  const box = picture.getBoundingClientRect();
  const scale = Math.max(box.width / ART_W, box.height / ART_H);
  const [px, py] = getComputedStyle(picture)
    .objectPosition.split(" ")
    .map(v => parseFloat(v) / 100);
  return {
    box,
    scale,
    x: box.left + (box.width - ART_W * scale) * px,
    y: box.top + (box.height - ART_H * scale) * py,
  };
}

/**
 * The background on its own canvas, to use as paint: the hero picture with the same dimming
 * and shading that .hero-art gives it in the stylesheets. Fresh paint is the same picture on
 * the same black, only less dimmed.
 */
function paintedPage(
  picture: HTMLImageElement,
  W: number,
  H: number,
  ratio: number,
  fresh: boolean
) {
  const canvas = document.createElement("canvas");
  const ctx = prepare(canvas, W, H, ratio);
  ctx.fillStyle = NIGHT;
  ctx.fillRect(0, 0, W, H);
  if (!picture.complete || !picture.naturalWidth) return canvas;

  const { box, scale, x, y } = coverFit(picture);
  const style = getComputedStyle(picture);
  ctx.beginPath();
  ctx.rect(box.left, box.top, box.width, box.height);
  ctx.clip();
  if (fresh) {
    ctx.globalAlpha = FRESH;
    ctx.globalCompositeOperation = "lighter";
  } else {
    ctx.globalAlpha = Number(style.opacity);
    ctx.filter = style.filter;
  }
  ctx.drawImage(picture, x, y, ART_W * scale, ART_H * scale);
  ctx.globalCompositeOperation = "source-over";
  ctx.filter = "none";

  const down = ctx.createLinearGradient(0, box.top, 0, box.bottom);
  down.addColorStop(0.42, "rgba(8,9,8,0)");
  down.addColorStop(0.98, NIGHT);
  const across = ctx.createLinearGradient(box.left, 0, box.right, 0);
  across.addColorStop(0.03, NIGHT);
  across.addColorStop(0.34, "#080908c9");
  across.addColorStop(0.76, "#0809081a");
  across.addColorStop(1, NIGHT);
  for (const shade of [down, across]) {
    ctx.globalAlpha = fresh && shade === across ? 0.55 : 1;
    ctx.fillStyle = shade;
    ctx.fillRect(box.left, box.top, box.width, box.height);
  }
  return canvas;
}

/** The parts of a path that are on the screen, or no further than `margin` outside it. */
function onScreen(pts: Pt[], W: number, H: number, margin: number) {
  const runs: Pt[][] = [];
  let run: Pt[] | undefined;
  for (const p of pts) {
    if (p.x > -margin && p.x < W + margin && p.y > -margin && p.y < H + margin) {
      if (!run) runs.push((run = []));
      run.push(p);
    } else {
      run = undefined;
    }
  }
  return runs.filter(({ length }) => length > 8);
}

function trace(pts: Pt[]) {
  const path = new Path2D();
  pts.forEach((p, i) => (i ? path.lineTo(p.x, p.y) : path.moveTo(p.x, p.y)));
  return path;
}

/** Rubs out a drawn line once the real thing is showing in its place. */
function rubOut(ctx: CanvasRenderingContext2D, shape: Path2D) {
  const rub = (alpha: number) => {
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 9;
    ctx.stroke(shape);
    ctx.restore();
  };
  gsap.to({}, { duration: 0.4, delay: 0.25, onUpdate: () => rub(0.15), onComplete: () => rub(1) });
}

/** The ragged paint in a letter fills out to its clean edge. */
function settleLetter(ctx: CanvasRenderingContext2D, shape: Path2D, paint: Paint) {
  const fill = (alpha: number) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = paint;
    ctx.fill(shape);
    ctx.restore();
  };
  gsap.to({}, { duration: 0.35, onUpdate: () => fill(0.15), onComplete: () => fill(1) });
}

/** Works out where each letter of a heading sits, and its shape in pixels. */
function measureWord(el: HTMLElement) {
  const scale = parseFloat(getComputedStyle(el).fontSize) / UNITS_PER_EM;
  const text = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode() as Text | null;
  const range = document.createRange();
  const letters = Array.from(text?.data ?? "").flatMap((char, i) => {
    const glyph = GLYPHS[char];
    if (!glyph || !text) return [];
    range.setStart(text, i);
    range.setEnd(text, i + 1);
    const cell = range.getBoundingClientRect();
    const baseline = cell.top + ASCENT * scale;
    const place = (p: Pt): Pt => ({ x: cell.left + p.x * scale, y: baseline - p.y * scale });
    const shape = new Path2D();
    shape.addPath(
      new Path2D(glyph.outline),
      new DOMMatrix([scale, 0, 0, -scale, cell.left, baseline])
    );
    return [
      {
        shape,
        outline: samplePath(glyph.outline, 3 / scale, place),
        strokes: glyph.strokes.map(d => samplePath(d, 4 / scale, place)),
      },
    ];
  });
  return { letters, penWidth: PEN_WIDTH * scale };
}
