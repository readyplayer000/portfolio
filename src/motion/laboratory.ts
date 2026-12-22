import { gsap } from "./engine";
import { LAB } from "./forms";

/**
 * The method, told by its shapes: a block turns into the question, a capsule into the data path
 * and a square into the finished box. One dot of signal passes through all three.
 */
export function runLaboratory() {
  const orbit = ".shape-orbit";
  const block = ".shape-diamond";
  const pipe = ".shape-capsule";
  const frame = ".shape-prism";
  const core = ".shape-core";

  const vw = (share: number) => () => (window.innerWidth * share) / 100;
  const vh = (share: number) => () => (window.innerHeight * share) / 100;
  const width = (selector: string) => document.querySelector<HTMLElement>(selector)!.offsetWidth;

  // The dot of the question mark, and the two ends of the data path, measured from the middle of each shape.
  const BLOCK_SCALE = 1.35;
  const PIPE_SCALE = 1.3;
  const PIPE_TILT = -38;
  const dotDrop = () => width(block) * BLOCK_SCALE * 0.36;
  const reach = (side: number, axis: "cos" | "sin") =>
    side * width(pipe) * PIPE_SCALE * 0.375 * Math[axis]((PIPE_TILT * Math.PI) / 180);
  const alongPipe = (side: number) => ({
    x: () => vw(-5)() + reach(side, "cos"),
    y: () => vh(18)() + reach(side, "sin")
  });

  gsap.set([orbit, block, pipe, frame, core], { xPercent: -50, yPercent: -50, x: 0, y: 0 });
  gsap.set(block, { rotation: 45 });
  gsap.set(pipe, { rotation: -14 });
  gsap.set(frame, { rotation: 31 });
  gsap.set(".lab-edge", { drawSVG: "0%" });
  gsap.set(".lab-dial-fill", { drawSVG: "0%" });

  return (
    gsap
      .timeline({
        defaults: { ease: "power1.inOut" },
        scrollTrigger: {
          trigger: ".method-sequence",
          start: "top top",
          end: "bottom bottom",
          scrub: 0.25,
          invalidateOnRefresh: true
        }
      })
      .to(".lab-copy", { y: vh(-112), duration: 0.4, ease: "none" }, 0.08)
      .to(".lab-topline", { y: -72, duration: 0.16, ease: "none" }, 0.08)
      .to(".lab-progress > i", { scaleX: 1, transformOrigin: "left", ease: "none", stagger: 0.09, duration: 0.09 }, 0.08)
      .fromTo(".lab-script-wrap", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.06 }, 0.16)
      .to(orbit, { scale: 1.18, rotation: 185, x: vw(-19), y: vh(-7), duration: 0.28 }, 0.08)
      .to(".lab-dial-fill", { drawSVG: "100%", duration: 0.82, ease: "none" }, 0.08)
      .to(".lab-ticks", { rotation: -240, svgOrigin: "100 100", duration: 0.82, ease: "none" }, 0.08)

      // 01 / Define: the block becomes the question, and the signal becomes its dot.
      .to(block, { rotation: 360, x: vw(18), y: vh(-18), scale: BLOCK_SCALE, duration: 0.22 }, 0.1)
      .to(".lab-block, .lab-echo", { morphSVG: LAB.question, duration: 0.15, stagger: 0.012 }, 0.17)
      .to(".lab-block", { fill: "#0ae448", duration: 0.1 }, 0.22)
      .to(core, { x: vw(18), y: () => vh(-18)() + dotDrop(), scale: 2.7, duration: 0.18 }, 0.14)
      .fromTo(".lab-note-a", { autoAlpha: 0, x: 40 }, { autoAlpha: 1, x: 0, duration: 0.08 }, 0.26)
      .to(".lab-echo", { scale: index => 1.22 + index * 0.24, opacity: 0, svgOrigin: "100 100", duration: 0.14, stagger: 0.02, ease: "power1.out" }, 0.32)

      // 02 / Design: the capsule becomes a chain of nodes, and the signal runs through it.
      .to(pipe, { x: vw(-5), y: vh(18), rotation: PIPE_TILT, scale: PIPE_SCALE, duration: 0.2 }, 0.2)
      .to(".lab-pipe", { morphSVG: LAB.nodes, duration: 0.12 }, 0.3)
      .to(".lab-pipe", { fill: "#f4f2eb", stroke: "#f4f2eb", duration: 0.08 }, 0.36)
      .to(".lab-note-b", { autoAlpha: 1, x: 0, duration: 0.08 }, 0.36)
      .to(".lab-script", { yPercent: -33.333, duration: 0.06 }, 0.36)
      .to(core, { ...alongPipe(1), backgroundColor: "#0ae448", duration: 0.08 }, 0.4)
      .to(".lab-block", { morphSVG: LAB.hexagon, duration: 0.12 }, 0.4)
      .to(core, { ...alongPipe(-1), duration: 0.08 }, 0.48)

      // 03 / Ship: the square folds into a box, and the signal lands inside.
      .to(frame, { x: vw(19), y: vh(19), scale: 1.15, rotation: 360, duration: 0.2 }, 0.3)
      .to(".lab-frame", { morphSVG: LAB.hexagon, duration: 0.12 }, 0.42)
      .to(".lab-edge", { drawSVG: "100%", duration: 0.08, stagger: 0.015 }, 0.48)
      .to(".lab-note-c", { autoAlpha: 1, x: 0, duration: 0.08 }, 0.48)
      .to(".lab-script", { yPercent: -66.666, duration: 0.06 }, 0.48)
      .to(core, { x: vw(19), y: vh(19), duration: 0.07, ease: "power1.in" }, 0.56)
      .to(core, { scale: 0, duration: 0.03 }, 0.62)
      .to(".lab-lid", { opacity: 1, duration: 0.03 }, 0.62)

      // The explanation arrives over the lower half, so everything there hands over to it.
      .to(".lab-note, .lab-script-wrap", { autoAlpha: 0, duration: 0.05, stagger: 0.006 }, 0.63)
      .to(frame, { x: vw(13), y: vh(-25), rotation: 420, duration: 0.24 }, 0.65)
      .to(".lab-pipe", { morphSVG: LAB.pill, fill: "#0ae448", stroke: "#0ae448", duration: 0.16 }, 0.65)
      .to(pipe, { scale: 0.64, x: vw(-30), y: vh(-27), rotation: 24, duration: 0.26 }, 0.65)
      .to(orbit, { scale: 0.75, x: vw(-30), y: vh(-27), rotation: 320, duration: 0.28 }, 0.66)
      .to(block, { scale: 0.6, x: vw(31), y: vh(-27), rotation: 630, duration: 0.28 }, 0.66)
      .to(".lab-block", { fill: "#2a2928", duration: 0.2 }, 0.72)
  );
}
