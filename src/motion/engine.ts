import { gsap } from "gsap";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { MorphSVGPlugin } from "gsap/MorphSVGPlugin";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin, SplitText, ScrambleTextPlugin, DrawSVGPlugin, MorphSVGPlugin);

export { gsap, ScrollTrigger, SplitText };

export const prefersCalm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Height of the fixed header, which pinned and linked sections have to stay clear of. */
export const headerHeight = () => document.querySelector(".site-header")?.getBoundingClientRect().height ?? 0;

let travelling = false;

/** True while the page is moving because a link was used, not because the reader is scrolling. */
export const isTravelling = () => travelling;

/** Moves the page to a scroll position. The reader can take over at any time by scrolling. */
export function travelToPosition(y: number, onArrive?: () => void) {
  gsap.killTweensOf(window);
  if (prefersCalm()) {
    window.scrollTo(0, y);
    onArrive?.();
    return;
  }

  travelling = true;
  const finish = () => {
    // One more frame, so that the last scroll event still counts as part of the journey.
    requestAnimationFrame(() => {
      travelling = false;
    });
  };
  gsap.to(window, {
    scrollTo: { y, autoKill: true, onAutoKill: finish },
    duration: gsap.utils.clamp(0.55, 1.35, Math.abs(y - window.scrollY) / 3600),
    ease: "power3.inOut",
    onInterrupt: finish,
    onComplete: () => {
      finish();
      onArrive?.();
    }
  });
}

/** Moves the page, and keyboard focus, to a section. */
export function travelTo(id: string) {
  const section = document.getElementById(id);
  if (!section) return;

  const clearance = Number.parseFloat(getComputedStyle(section).scrollMarginTop) || 0;
  const top = id === "top" ? 0 : section.getBoundingClientRect().top + window.scrollY - clearance;
  travelToPosition(top, () => {
    section.tabIndex = -1;
    section.focus({ preventScroll: true });
  });
}
