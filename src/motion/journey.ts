import { gsap, headerHeight, isTravelling, ScrollTrigger } from "./engine";
import { projectBadge, type ProjectLook } from "./expressive";

/** How far past one project the reader has to scroll before the page carries on to the next. */
const COMMIT = 0.22;

interface JourneyOptions {
  /** How the badge looks for each project, in order. */
  looks: ProjectLook[];
  onProject: (index: number) => void;
  /** Runs when the reader scrolls through the projects, but not when a link moves the page. */
  onReaderScroll: () => void;
}

/** Pins the project viewport and turns vertical scrolling into one full project per step. */
export function pinJourney(viewport: HTMLElement, { looks, onProject, onReaderScroll }: JourneyOptions) {
  const track = viewport.querySelector<HTMLElement>(".project-track")!;
  const cards = gsap.utils.toArray<HTMLElement>(".journey-card", track);
  const steps = cards.length - 1;
  const segments = gsap.utils.toArray<HTMLElement>(".journey-progress i", viewport);
  const fills = segments.map(segment => gsap.quickSetter(segment, "scaleX"));

  viewport.classList.add("is-pinned");
  viewport.scrollLeft = 0;
  // Pictures that are ready beforehand do not hold up the first pass through the projects.
  track.querySelectorAll("img").forEach(image => image.decode().catch(() => {}));

  const showBadge = projectBadge(viewport.querySelector<SVGSVGElement>(".journey-scene")!, looks);
  ScrollTrigger.create({
    trigger: viewport,
    start: "top 45%",
    onEnter: () => showBadge(0),
    onLeaveBack: () => showBadge(-1)
  });

  const slide = gsap.to(track, {
    // Card widths are fractions of a pixel, so clientWidth would leave a sliver of the next card in view.
    x: () => -cards[0].getBoundingClientRect().width * steps,
    ease: "none",
    scrollTrigger: {
      trigger: viewport,
      start: () => `top top+=${headerHeight()}`,
      end: () => `+=${window.innerHeight * 0.8 * steps}`,
      pin: true,
      scrub: 0.18,
      anticipatePin: 1,
      // The pin makes the page longer, so everything below has to be measured after it.
      refreshPriority: 1,
      invalidateOnRefresh: true,
      snap: {
        snapTo: (progress, trigger) => {
          const position = progress * steps;
          const target =
            (trigger?.direction ?? 1) > 0 ? Math.floor(position + 1 - COMMIT) : Math.ceil(position - 1 + COMMIT);
          return gsap.utils.clamp(0, 1, target / steps);
        },
        directional: false,
        inertia: false,
        delay: 0.06,
        duration: { min: 0.18, max: 0.42 },
        ease: "power2.out"
      },
      onUpdate: self => {
        const position = self.progress * steps;
        fills.forEach((fill, i) => fill(gsap.utils.clamp(0, 1, position - i + 1)));
        onProject(Math.round(position));
        if (self.isActive) showBadge(Math.round(position));
        if (!isTravelling()) onReaderScroll();
      }
    }
  });

  // Each picture drifts against the direction of travel, and its words arrive a beat later.
  cards.forEach((card, i) => {
    const passing = { trigger: card, containerAnimation: slide, start: "left right", end: "right left", scrub: true };
    gsap.fromTo(card.querySelector("img"), { xPercent: -6, scale: 1.14 }, { xPercent: 6, scale: 1.14, ease: "none", scrollTrigger: passing });
    gsap.fromTo(card.querySelector(".image-crosshair"), { rotation: -120 }, { rotation: 120, ease: "none", scrollTrigger: passing });
    if (i === 0) return;
    gsap.fromTo(
      card.querySelectorAll(".journey-copy > *"),
      { x: index => 90 + index * 34, opacity: 0 },
      {
        x: 0,
        opacity: 1,
        stagger: 0.06,
        ease: "power2.out",
        scrollTrigger: { trigger: card, containerAnimation: slide, start: "left 78%", end: "left 12%", scrub: true }
      }
    );
  });

  const trigger = slide.scrollTrigger as ScrollTrigger;

  // Tabbing to a project makes the browser slide the track by itself. Scroll the page there instead.
  const showFocused = (event: FocusEvent) => {
    const card = (event.target as HTMLElement).closest<HTMLElement>(".journey-card");
    viewport.scrollLeft = 0;
    if (!card?.matches(":focus-visible")) return;
    window.scrollTo(0, trigger.start + ((trigger.end - trigger.start) * cards.indexOf(card)) / steps);
  };
  viewport.addEventListener("focusin", showFocused);

  return () => {
    viewport.removeEventListener("focusin", showFocused);
    viewport.classList.remove("is-pinned");
  };
}
