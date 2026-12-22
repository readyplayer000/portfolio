import { Blob, SPRING, type BlobForm } from "./blob";
import { gsap, prefersCalm, ScrollTrigger } from "./engine";

const scenes = (root: ParentNode, name: string) => Array.from(root.querySelectorAll<SVGSVGElement>(`[data-scene=${name}]`));
const paths = (scene: ParentNode, selector = "path") => Array.from(scene.querySelectorAll<SVGPathElement>(selector));

/** The stretch of scrolling in which a scene plays: from its first appearance until it reaches the header. */
const passing = (trigger: Element) => ({ trigger, start: "top 90%", end: "bottom 12%" });

/** Calls `onStep` each time the reader scrolls into another part of the scene. Step 0 is the resting state. */
function inSteps(trigger: Element, starts: number[], onStep: (step: number) => void) {
  let current = 0;
  const update = ({ progress }: ScrollTrigger) => {
    const step = starts.filter(start => progress >= start).length;
    if (step === current) return;
    current = step;
    onStep(step);
  };
  ScrollTrigger.create({ ...passing(trigger), onUpdate: update, onRefresh: update });
}

function playSeal(scene: SVGSVGElement) {
  const disc = new Blob(paths(scene)[0], "circle", 94, { scale: 0.3 });
  const tick = scene.querySelector(".scene-tick");
  disc.rollWith(passing(scene), -60, 90);
  gsap.set(tick, { drawSVG: "0%" });

  const forms: BlobForm[] = ["circle", "cookie4", "sunny", "cookie12"];
  inSteps(scene, [0.1, 0.24, 0.38], step => {
    const sealed = step === 3;
    disc.become(forms[step], { turn: 30 });
    disc.move({ scale: [0.3, 0.6, 0.82, 1][step] });
    gsap.to(tick, { drawSVG: sealed ? "100%" : "0%", duration: sealed ? 0.5 : 0.15, delay: sealed ? 0.18 : 0, ease: "power3.out", overwrite: true });
  });
}

function playFit(scene: SVGSVGElement) {
  const place = new Blob(paths(scene)[0], "cookie9");
  place.rollWith(passing(scene), 0, 80);

  // Every form brings the model closer in size and position, until only the right one fits.
  const stages: { form: BlobForm; x: number; y: number; scale: number }[] = [
    { form: "burst", x: -120, y: 90, scale: 0.3 },
    { form: "triangle", x: -84, y: 62, scale: 0.44 },
    { form: "clover", x: -48, y: 34, scale: 0.6 },
    { form: "pentagon", x: -20, y: 14, scale: 0.78 },
    { form: "cookie9", x: 0, y: 0, scale: 1 }
  ];
  const { form, ...start } = stages[0];
  const model = new Blob(paths(scene)[1], form, 86, start);
  // The last turn is a whole number of lobes, so that the two edges run side by side.
  model.rollWith(passing(scene), 0, 80);
  inSteps(scene, [0.14, 0.26, 0.38, 0.5], step => {
    const { form, ...pose } = stages[step];
    model.become(form, { turn: 40 });
    model.move({ ...pose, duration: 1.1, ease: "back.out(1.6)" });
    gsap.to(place.path, { stroke: step === 4 ? "#0ae448" : "#9588ff", duration: 0.4 });
  });
}

function playRings(scene: SVGSVGElement) {
  const rings = paths(scene).map((path, i) => {
    const ring = new Blob(path, "circle", [94, 66, 38][i], { scale: 0 });
    ring.rollWith(passing(scene), 0, [70, -90, 140][i]);
    return ring;
  });

  // The innermost ring comes first, and each new one makes the others change.
  const grown: BlobForm[][] = [
    ["circle", "circle", "circle"],
    ["circle", "circle", "clover"],
    ["circle", "pentagon", "sunny"],
    ["cookie12", "flower", "cookie4"]
  ];
  inSteps(scene, [0.08, 0.24, 0.4], step => {
    rings.forEach((ring, i) => {
      const present = step >= 3 - i;
      ring.become(grown[step][i], { turn: 24 });
      ring.move(present ? { scale: 1 } : { scale: 0, duration: 0.3, ease: "power2.in" });
    });
  });
}

function playGather(scene: SVGSVGElement) {
  const whole = new Blob(paths(scene)[0], "cookie9", 94, { scale: 0 });
  const crowd = scene.querySelector(".scene-crowd")!;
  const forms: BlobForm[] = ["cookie4", "circle", "sunny", "triangle", "clover", "pill", "pentagon", "flower", "square"];
  const tones = ["fill-green", "fill-light", "fill-violet"];
  const spot = (i: number) => ({ x: ((i % 3) - 1) * 68, y: (Math.floor(i / 3) - 1) * 68 });
  const small = forms.map((form, i) => {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("class", tones[(i + Math.floor(i / 3)) % 3]);
    crowd.append(path);
    return new Blob(path, form, 30, { ...spot(i), scale: 0 });
  });

  const together = small.length + 1;
  let last = 0;
  inSteps(scene, [...small.map((_, i) => 0.06 + i * 0.026), 0.42], step => {
    const joined = step === together;
    small.forEach((blob, i) => {
      if (joined) {
        blob.move({ x: 0, y: 0, scale: 0.3, duration: 0.4, delay: i * 0.012, ease: "power2.in" });
        blob.move({ scale: 0, duration: 0.05, delay: 0.46, overwrite: false });
        return;
      }
      blob.move({ ...spot(i), scale: i < step ? 1 : 0, duration: 0.9 });
      // The newest ones shift again whenever somebody else arrives.
      if (i < step && i >= step - 3) blob.become(forms[(i + step) % forms.length], { turn: 30 });
    });
    if (joined) {
      whole.become("cookie9", { turn: 80 });
      whole.move({ scale: 1, delay: 0.36, duration: 1.2 });
    } else if (last === together) {
      whole.move({ scale: 0, duration: 0.25, ease: "power2.in" });
    }
    last = step;
  });

  return () => crowd.replaceChildren();
}

function playRider(scene: SVGSVGElement) {
  const rider = new Blob(paths(scene)[0], "circle");
  const forms: BlobForm[] = ["circle", "clover", "sunny", "pentagon", "cookie4", "circle"];
  const section = scene.closest("section")!;
  inSteps(section, [0.18, 0.34, 0.5, 0.66, 0.82], step => rider.become(forms[step], { turn: 50 }));
}

/** The icons of the research cards change form when they arrive and when their card is pointed at. */
function playIcon(scene: SVGSVGElement, i: number) {
  const card = scene.closest(".research-item")!;
  const rest = (["cookie7", "flower", "pill"] as const)[i % 3];
  const lively = (["sunny", "clover", "cookie4"] as const)[i % 3];
  const backing = new Blob(paths(scene)[0], "circle");
  const change = (form: BlobForm) => () => backing.become(form, { turn: 180 });
  const stop = new AbortController();
  ScrollTrigger.create({ trigger: scene, start: "top 86%", once: true, onEnter: () => gsap.delayedCall(0.35 + (i % 3) * 0.12, change(rest)) });
  card.addEventListener("pointerenter", change(lively), { signal: stop.signal });
  card.addEventListener("pointerleave", change(rest), { signal: stop.signal });
  return () => stop.abort();
}

/** The logo gets ready to talk. When a message is sent, it celebrates. */
function playContact(scene: SVGSVGElement) {
  const backing = new Blob(paths(scene)[0], "burst", 94, { scale: 0.7 });
  const forms: BlobForm[] = ["burst", "cookie9", "clover", "bubble"];
  let step = 0;
  inSteps(scene, [0.1, 0.24, 0.38], next => {
    step = next;
    backing.become(forms[next]);
    backing.move({ scale: [0.7, 0.8, 0.9, 1][next] });
  });
  // One whole turn, so that the bubble comes back the right way up.
  const celebrate = () => {
    backing.become("burst", { turn: 360, duration: 1.6 });
    gsap.delayedCall(1.8, () => backing.become(forms[step]));
  };
  document.addEventListener("message-sent", celebrate);
  return () => document.removeEventListener("message-sent", celebrate);
}

/** Every scene below the hero except the projects. Call it inside a gsap.context. */
export function playScenes(root: HTMLElement) {
  const cleanups: (void | (() => void))[] = [
    ...scenes(root, "seal").map(playSeal),
    ...scenes(root, "rider").map(playRider),
    ...scenes(root, "fit").map(playFit),
    ...scenes(root, "icon").map(playIcon),
    ...scenes(root, "rings").map(playRings),
    ...scenes(root, "gather").map(playGather),
    ...scenes(root, "contact").map(playContact)
  ];
  return () => cleanups.forEach(cleanup => cleanup?.());
}

export interface ProjectLook {
  form: BlobForm;
  tone: string;
  /** Three rounded bars, each as x, y, width, height. Together they are a small picture of the project. */
  bars: [number, number, number, number][];
}

/** The badge of the pinned projects. The function it returns shows one of the looks, or hides the badge at -1. */
export function projectBadge(scene: SVGSVGElement, looks: ProjectLook[]) {
  const badge = new Blob(scene.querySelector<SVGPathElement>(".scene-badge")!, "circle");
  const bars = scene.querySelectorAll(".scene-bar");
  let shown = -1;
  gsap.set(scene, { scale: 0 });
  gsap.set(bars, { attr: { x: 94, y: 94, width: 12, height: 12 } });

  return (index: number) => {
    if (index === shown) return;
    const direction = index > shown ? 1 : -1;
    shown = index;
    gsap.to(scene, { scale: index < 0 ? 0 : 1, duration: index < 0 ? 0.3 : 1, ease: index < 0 ? "power3.in" : SPRING, overwrite: "auto" });
    if (index < 0) return;
    const { form, tone, bars: places } = looks[index];
    badge.become(form, { turn: 90 * direction });
    gsap.to(badge.path, { fill: tone, duration: 0.45, overwrite: "auto" });
    bars.forEach((bar, i) => {
      const [x, y, width, height] = places[i];
      gsap.to(bar, { attr: { x, y, width, height }, duration: 1.05, delay: i * 0.05, ease: "elastic.out(1, 0.65)", overwrite: "auto" });
    });
  };
}

/** The seal of the case study takes a new form each time another report is opened. */
export function reportSeal(scene: SVGSVGElement) {
  const seal = new Blob(paths(scene)[0], "cookie9");
  const forms: BlobForm[] = ["cookie9", "clover", "sunny", "pentagon"];
  return (index: number) => {
    if (!prefersCalm()) seal.become(forms[index % forms.length], { turn: 90 });
  };
}
