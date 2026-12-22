import { gsap } from "./engine";

/**
 * Soft shapes that spring from one form into another.
 *
 * A form is a rule for how far the edge is from the middle in every direction. All forms are
 * measured in the same directions, so any one of them can turn into any other without twisting,
 * and a spring can carry the edge past its goal and back.
 */
type Edge = (angle: number) => number;

const DIRECTIONS = 180;

/** Waves around a circle. A low `bite` gives round lobes with narrow gaps, a high one gives spikes. */
const lobes =
  (count: number, depth: number, bite: number): Edge =>
  angle =>
    1 - depth * (1 - ((1 + Math.cos(count * angle)) / 2) ** bite);

/** A polygon with softened corners. A higher `crisp` gives sharper ones. */
const corners =
  (count: number, crisp: number, turn = 0): Edge =>
  angle => {
    let sum = 0;
    for (let i = 0; i < count; i++) {
      sum += Math.max(0, Math.cos(angle - turn - ((i + 0.5) / count) * Math.PI * 2)) ** crisp;
    }
    // Brings the corners, where two sides meet, to a distance of one.
    return Math.cos(Math.PI / count) * (2 / sum) ** (1 / crisp);
  };

/** Overlapping circles set around the middle. */
const petals =
  (count: number, spread: number): Edge =>
  angle => {
    const r = 1 - spread;
    let edge = 0;
    for (let i = 0; i < count; i++) {
      const away = angle - (i / count) * Math.PI * 2;
      const inside = r * r - (spread * Math.sin(away)) ** 2;
      if (inside >= 0) edge = Math.max(edge, spread * Math.cos(away) + Math.sqrt(inside));
    }
    return edge;
  };

const block =
  (width: number, height: number, crisp: number): Edge =>
  angle =>
    (Math.abs(Math.cos(angle) / width) ** crisp + Math.abs(Math.sin(angle) / height) ** crisp) ** (-1 / crisp);

const bubble = block(1, 0.76, 5);
const arch = block(0.8, 0.94, 7);

// Angles start at the right and run clockwise, so a quarter turn is straight down.
const FORMS = {
  circle: () => 0.9,
  cookie4: lobes(4, 0.2, 0.75),
  cookie7: lobes(7, 0.15, 0.7),
  cookie9: lobes(9, 0.13, 0.65),
  cookie12: lobes(12, 0.11, 0.6),
  sunny: lobes(8, 0.24, 1),
  burst: lobes(14, 0.26, 1.7),
  clover: petals(4, 0.47),
  flower: petals(8, 0.56),
  triangle: corners(3, 9, Math.PI / 6),
  pentagon: corners(5, 16, -Math.PI / 2 + Math.PI / 5),
  square: block(0.82, 0.82, 5),
  pill: block(1, 0.5, 4),
  arch: angle => (Math.sin(angle) > 0 ? arch(angle) : block(0.8, 0.94, 2)(angle)),
  bubble: angle => bubble(angle) + 0.5 * Math.exp(-(((angle - Math.PI * 0.7) / 0.13) ** 2))
} satisfies Record<string, Edge>;

export type BlobForm = keyof typeof FORMS;

const SIDES = Array.from({ length: DIRECTIONS }, (_, i) => {
  const angle = (i / DIRECTIONS) * Math.PI * 2;
  return { angle, x: Math.cos(angle), y: Math.sin(angle) };
});

const measured = new Map<BlobForm, number[]>();

const measure = (form: BlobForm) => {
  if (!measured.has(form)) measured.set(form, SIDES.map(({ angle }) => FORMS[form](angle)));
  return measured.get(form)!;
};

interface Pose {
  /** Distance from the middle of the 200 by 200 box. */
  x: number;
  y: number;
  scale: number;
  /** Degrees. `turn` belongs to the springs and `roll` to the scrolling, and they add up. */
  turn: number;
  roll: number;
}

const AT_REST: Pose = { x: 0, y: 0, scale: 1, turn: 0, roll: 0 };

const trace = (edge: number[], size: number, { x, y, scale, turn, roll }: Pose) => {
  const angle = ((turn + roll) * Math.PI) / 180;
  const cos = Math.cos(angle) * size * scale;
  const sin = Math.sin(angle) * size * scale;
  // This runs for every moving shape on every frame. Rounding is many times faster than toFixed.
  let d = "";
  for (let i = 0; i < DIRECTIONS; i++) {
    const across = SIDES[i].x * edge[i];
    const down = SIDES[i].y * edge[i];
    const px = Math.round((100 + x + across * cos - down * sin) * 10) / 10;
    const py = Math.round((100 + y + across * sin + down * cos) * 10) / 10;
    d += `${i ? "L" : "M"}${px},${py}`;
  }
  return `${d}Z`;
};

/** The outline of a form, in a box of 200 by 200. `size` is its radius. */
export const outline = (form: BlobForm, size = 94) => trace(measure(form), size, AT_REST);

export const SPRING = "elastic.out(1, 0.55)";

// However many tweens move a blob, it is drawn once per frame.
const waiting = new Set<Blob>();
gsap.ticker.add(() => {
  waiting.forEach(blob => blob.draw());
  waiting.clear();
});

export class Blob implements Pose {
  x = 0;
  y = 0;
  scale = 1;
  turn = 0;
  roll = 0;
  private edge: number[];
  private goal = 0;
  private change?: gsap.core.Tween;
  private drawn = "";

  constructor(
    readonly path: SVGPathElement,
    form: BlobForm,
    private size = 94,
    pose: Partial<Pose> = {}
  ) {
    this.edge = measure(form);
    Object.assign(this, pose);
    this.draw();
  }

  draw() {
    const d = trace(this.edge, this.size, this);
    // The end of a spring moves less than can be seen, and an equal outline needs no new layout.
    if (d === this.drawn) return;
    this.drawn = d;
    this.path.setAttribute("d", d);
  }

  /** Springs into another form, with a turn. A newer change picks up from wherever this one has got to. */
  become(form: BlobForm, { turn = 0, duration = 1.2 } = {}) {
    const from = this.edge;
    const to = measure(form);
    const spring = { reach: 0 };
    this.change?.kill();
    this.change = gsap.to(spring, {
      reach: 1,
      duration,
      ease: SPRING,
      onUpdate: () => {
        this.edge = from.map((start, i) => start + (to[i] - start) * spring.reach);
        waiting.add(this);
      }
    });
    this.goal += turn;
    this.move({ turn: this.goal, duration });
  }

  /** Moves the blob to another pose. It springs there unless told otherwise. */
  move(vars: gsap.TweenVars) {
    return gsap.to(this, { duration: 1, ease: SPRING, overwrite: "auto", ...vars, onUpdate: () => waiting.add(this) });
  }

  /** Rolls the blob while `trigger` passes through the window. */
  rollWith(scrollTrigger: ScrollTrigger.Vars, from: number, to: number) {
    this.roll = from;
    gsap.to(this, { roll: to, ease: "none", scrollTrigger: { ...scrollTrigger, scrub: 0.3 }, onUpdate: () => waiting.add(this) });
  }
}
