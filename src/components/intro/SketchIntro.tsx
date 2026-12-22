/**
 * Drawing intro for the home page.
 *
 * A blank gradient comes up first, then a crowd of small paint pencils draws the page
 * that is already there: outlines, then colour, then the real elements take over in the
 * same place. The page itself is not changed: CAST lists which elements get drawn.
 *
 * <html data-intro="playing"> is set while it runs.
 */
import * as React from "react";
import { BLOBS, playIntro } from "./playIntro";
import "./intro.css";

/** Selector for each part of the page, by the way it is brought in. */
const CAST = {
  logo: ".brand-mark",
  write: ".brand-name, .site-nav > *, .nav-contact, .hero-kicker, .hero-coordinate",
  scroll: ".hero-scroll",
  intro: ".hero-intro p",
  button: ".round-button",
  glyph: ".hero-signal-glyph",
  word: ".hero-clip:not(.hero-outline) .hero-word",
  outline: ".hero-outline .hero-word",
  ribbon: ".hero-skill-ribbon",
  rings: ".hero-kinetic-field",
  art: ".hero-art",
  fade: ".menu-toggle, .hero-grid, .hero ~ section, .hero ~ div",
};

/** Skipped for links to a section, a page restored part-way down, and reduced motion. */
const shouldPlay = () =>
  !window.location.hash &&
  window.scrollY < 40 &&
  !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function useSketchIntro() {
  const [playing, setPlaying] = React.useState(shouldPlay);
  const wash = React.useRef<HTMLDivElement>(null);
  const art = React.useRef<HTMLCanvasElement>(null);
  const glow = React.useRef<HTMLCanvasElement>(null);
  const ink = React.useRef<HTMLCanvasElement>(null);
  const tools = React.useRef<HTMLCanvasElement>(null);
  const pill = React.useRef<HTMLDivElement>(null);
  const skip = React.useRef<() => void>(() => {});

  // Before first paint: tag what will be drawn, so intro.css hides it.
  React.useLayoutEffect(() => {
    if (!playing) return;
    document.documentElement.dataset.intro = "playing";
    const cast = Object.entries(CAST).flatMap(([part, selector]) =>
      Array.from(document.querySelectorAll<HTMLElement>(selector)).map(el => {
        el.dataset.sk = part;
        return el;
      })
    );
    return () => {
      delete document.documentElement.dataset.intro;
      cast.forEach(el => {
        delete el.dataset.sk;
        delete el.dataset.skIn;
      });
    };
  }, [playing]);

  React.useEffect(() => {
    if (!playing) return;
    const intro = playIntro({
      wash: wash.current!,
      art: art.current!,
      glow: glow.current!,
      ink: ink.current!,
      tools: tools.current!,
      pill: pill.current!,
      onDone: () => setPlaying(false),
    });
    skip.current = intro.skip;
    return intro.destroy;
  }, [playing]);

  return { playing, wash, art, glow, ink, tools, pill, skip };
}

type Intro = ReturnType<typeof useSketchIntro>;

/** The sheet being drawn on. Goes inside the hero, behind its content. */
export function SketchPaper({ intro }: { intro: Intro }) {
  if (!intro.playing) return null;
  return (
    <>
      <div ref={intro.wash} className="sk-layer sk-wash" style={{ opacity: 0 }} aria-hidden="true">
        {BLOBS.map(({ color, x, y, alpha }) => (
          <div
            key={color}
            className="sk-blob"
            style={{
              left: `${x}%`,
              top: `${y}%`,
              opacity: alpha,
              background: `radial-gradient(closest-side, ${color}, ${color}a6 28%, ${color}4d 56%, ${color}14 80%, transparent)`,
            }}
          />
        ))}
      </div>
      <canvas ref={intro.art} className="sk-layer sk-art" aria-hidden="true" />
      <canvas ref={intro.glow} className="sk-layer sk-art" aria-hidden="true" />
      <canvas ref={intro.ink} className="sk-layer sk-ink" aria-hidden="true" />
    </>
  );
}

/** The pencils and the progress pill. Goes first on the page, above everything. */
export function SketchTools({ intro }: { intro: Intro }) {
  if (!intro.playing) return null;
  return (
    <>
      <canvas ref={intro.tools} className="sk-layer sk-tools" aria-hidden="true" />
      <div ref={intro.pill} className="sk-pill" style={{ opacity: 0 }}>
        <svg viewBox="0 0 30 20" aria-hidden="true">
          {["#f4f2eb", "#0ae448", "#c5dc4e", "#f4f2eb", "#0ae448"].map((tip, i) => (
            <g key={i} transform={`translate(${2 + i * 6} 1)`}>
              <path d="M1.5 0 3 4H0Z" fill={tip} />
              <path d="M0 4h3v3H0Z" fill="#f3ebe8" />
              <path d="M.2 7h2.6l-.4 9H.6Z" fill="#e2bd87" />
              <path d="M.6 16h1.8v2H.6Z" fill="#6d3a37" />
            </g>
          ))}
        </svg>
        <span aria-hidden="true">
          <b data-crew /> pencils drawing
        </span>
        <span className="sk-bar" aria-hidden="true">
          <i data-bar />
        </span>
        <button type="button" onClick={() => intro.skip.current()} aria-label="Skip intro">
          SKIP
        </button>
      </div>
    </>
  );
}
