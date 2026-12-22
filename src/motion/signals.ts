import { gsap, prefersCalm, ScrollTrigger, SplitText } from "./engine";

const HEADINGS = [
  ".proof-index-head h2",
  ".lab-title",
  ".method-heading h2",
  ".journey-head h2",
  ".research-copy h2",
  ".profile-title h2",
  ".credential-proof-heading h3",
  ".mini-projects-head h2",
  ".contact-copy h2"
].join(", ");

/** Groups that arrive one after another. They are wiped in, because their cards already use transform on hover. */
const GROUPS = [".proof-index-item", ".research-item", ".credential-proof-item", ".credential-card", ".mini-project"];

const all = (selector: string, root: ParentNode) => gsap.utils.toArray<HTMLElement>(root.querySelectorAll(selector));

/** Stops looping CSS animations in sections that are off screen, so they cost nothing while scrolling. */
export function restOffscreenLoops(root: HTMLElement) {
  const observer = new IntersectionObserver(
    entries => entries.forEach(({ target, isIntersecting }) => target.classList.toggle("is-resting", !isIntersecting)),
    { rootMargin: "120px 0px" }
  );
  all("main section", root).forEach(section => observer.observe(section));
  return () => observer.disconnect();
}

/** Writes the current section into the header and marks its link. */
export function followSections(root: HTMLElement) {
  const readout = root.querySelector<HTMLElement>(".brand-name i");
  const home = readout?.textContent ?? "";
  const links = all("[data-nav]", root);
  let shown = home;

  const show = (text: string, nav?: string) => {
    links.forEach(link => {
      if (link.dataset.nav === nav) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
    if (!readout || text === shown) return;
    shown = text;
    if (prefersCalm()) readout.textContent = text;
    else gsap.to(readout, { duration: 0.6, ease: "none", overwrite: true, scrambleText: { text, chars: "01/—", speed: 0.6 } });
  };

  all(".hero, [data-section]", root).forEach(section => {
    const { section: label, group } = section.dataset;
    ScrollTrigger.create({
      trigger: section,
      start: "top 45%",
      end: "bottom 45%",
      onToggle: ({ isActive }) => isActive && show(label || home, group)
    });
  });

  return () => {
    if (readout) readout.textContent = home;
  };
}

/** Everything below the hero that moves with the page. Call it inside a gsap.context. */
export function sendSignals(root: HTMLElement) {
  gsap.fromTo(
    ".header-trace",
    { scaleX: 0 },
    { scaleX: 1, ease: "none", scrollTrigger: { start: 0, end: "max", scrub: true } }
  );

  // Section headings rise out of their own lines, the way the name does in the hero.
  all(HEADINGS, root).forEach(heading => {
    SplitText.create(heading, {
      type: "lines",
      mask: "lines",
      linesClass: "signal-line",
      autoSplit: true,
      onSplit: ({ lines }) =>
        gsap.from(lines, {
          yPercent: 118,
          rotate: 3,
          duration: 1.05,
          stagger: 0.09,
          ease: "power4.out",
          scrollTrigger: { trigger: heading, start: "top 86%", once: true }
        })
    });
  });

  // The opening statement lights up word by word, at the pace it is read.
  all(".opening-title", root).forEach(title => {
    SplitText.create(title, {
      type: "words",
      autoSplit: true,
      onSplit: ({ words }) =>
        gsap.fromTo(
          words,
          { opacity: 0.16 },
          {
            opacity: 1,
            stagger: 0.1,
            ease: "none",
            scrollTrigger: { trigger: title, start: "top 80%", end: "bottom 62%", scrub: 0.2 }
          }
        )
    });
  });

  // Labels decode like an incoming signal.
  all(".section-label", root)
    .filter(label => !label.closest(".project-detail"))
    .forEach(label => {
      gsap.to(label, {
        duration: 0.9,
        ease: "none",
        scrambleText: { text: label.textContent ?? "", chars: "01/[]—·", speed: 0.5 },
        scrollTrigger: { trigger: label, start: "top 90%", once: true }
      });
      gsap.from(label, { autoAlpha: 0, duration: 0.3, scrollTrigger: { trigger: label, start: "top 90%", once: true } });
    });

  // Two signals ride their arcs across the opening section. The green one keeps to the stretch between
  // the label and the heading, the violet one goes round behind the text.
  const acrossOpening = { trigger: ".opening-section", start: "top bottom", end: "bottom top", scrub: 0.3, invalidateOnRefresh: true };
  const onPhone = () => window.innerWidth <= 620;
  gsap.fromTo(
    ".orbit-a",
    { rotation: () => (onPhone() ? 22 : -14) },
    { rotation: () => (onPhone() ? 60 : 99), ease: "none", scrollTrigger: acrossOpening }
  );
  gsap.fromTo(".orbit-b", { rotation: 62 }, { rotation: -230, ease: "none", scrollTrigger: { ...acrossOpening } });

  all(".signal-stats b", root).forEach((figure, i) => {
    const count = { value: 0 };
    const total = Number(figure.textContent);
    const write = () => (figure.textContent = String(Math.round(count.value)).padStart(2, "0"));
    gsap.to(count, {
      value: total,
      duration: 0.9,
      delay: i * 0.12,
      ease: "power2.out",
      onUpdate: write,
      scrollTrigger: { trigger: figure, start: "top 92%", once: true, onEnter: write }
    });
  });

  // The rail beside each section fills as the section is read.
  all(".section-rail i", root).forEach(line => {
    gsap.fromTo(
      line,
      { scaleY: 0 },
      { scaleY: 1, transformOrigin: "50% 0", ease: "none", scrollTrigger: { trigger: line.closest("section"), start: "top 70%", end: "bottom 60%", scrub: true } }
    );
  });

  // The method marquee travels sideways, and leans into fast scrolling.
  all(".method-marquee", root).forEach(marquee => {
    const lean = gsap.quickTo(marquee, "skewX", { duration: 0.35, ease: "power2.out" });
    gsap.fromTo(
      marquee,
      { xPercent: 6 },
      {
        xPercent: -30,
        ease: "none",
        scrollTrigger: {
          trigger: ".method-notes",
          start: "top bottom",
          end: "bottom top",
          scrub: true,
          onUpdate: self => lean(gsap.utils.clamp(-9, 9, self.getVelocity() / -260)),
          onScrubComplete: () => lean(0)
        }
      }
    );
    ScrollTrigger.addEventListener("scrollEnd", () => lean(0));
  });

  GROUPS.forEach(selector => {
    const items = all(selector, root);
    gsap.set(items, { clipPath: "inset(0% 0% 100% 0%)", opacity: 0 });
    ScrollTrigger.batch(items, {
      start: "top 90%",
      once: true,
      interval: 0.08,
      onEnter: batch =>
        gsap.to(batch, {
          clipPath: "inset(0% 0% 0% 0%)",
          opacity: 1,
          duration: 0.8,
          stagger: 0.09,
          ease: "power3.out",
          clearProps: "clipPath,opacity"
        })
    });
  });

  // Rows of skills draw their own rule before the words settle.
  all(".skill-row", root).forEach(row => {
    gsap
      .timeline({ scrollTrigger: { trigger: row, start: "top 90%", once: true } })
      .fromTo(row, { "--rule": 0 }, { "--rule": 1, duration: 0.9, ease: "power3.inOut" })
      .from(row.children, { y: 26, autoAlpha: 0, duration: 0.6, stagger: 0.07, ease: "power3.out" }, 0.18);
  });

  // The light and green sections slide open over the dark page.
  all(".project-detail, .contact-section", root).forEach(section => {
    gsap.fromTo(
      section,
      { clipPath: "inset(0% 5% 0% 5%)" },
      { clipPath: "inset(0% 0% 0% 0%)", ease: "none", scrollTrigger: { trigger: section, start: "top bottom", end: "top 45%", scrub: true } }
    );
  });

  gsap.fromTo(
    ".contact-symbol",
    { yPercent: -26, rotation: -10 },
    { yPercent: 10, rotation: 0, ease: "none", scrollTrigger: { trigger: ".contact-section", start: "top bottom", end: "bottom bottom", scrub: 0.3 } }
  );
}

/** Lets an arrow lean towards the pointer while its link is hovered. */
export function followPointer(root: HTMLElement) {
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return () => {};
  const stop = new AbortController();
  all("[data-magnet]", root).forEach(link => {
    const arrow = link.querySelector("svg");
    if (!arrow) return;
    const x = gsap.quickTo(arrow, "x", { duration: 0.35, ease: "power3.out" });
    const y = gsap.quickTo(arrow, "y", { duration: 0.35, ease: "power3.out" });
    link.addEventListener(
      "pointermove",
      event => {
        const box = arrow.getBoundingClientRect();
        const pull = (distance: number, limit: number) => gsap.utils.clamp(-limit, limit, distance * 0.18);
        x(pull(event.clientX - box.left, 26));
        y(pull(event.clientY - box.top, 12));
      },
      { signal: stop.signal }
    );
    link.addEventListener("pointerleave", () => (x(0), y(0)), { signal: stop.signal });
  });
  return () => stop.abort();
}
