import type { ReactNode } from "react";
import { outline, type BlobForm } from "@/motion/blob";

/*
 * The soft shapes, one scene for each section, drawn here in their finished state.
 * src/motion/expressive.ts plays the scenes while the page is scrolled.
 */

function Scene({ name, className = "", children }: { name: string; className?: string; children: ReactNode }) {
  return (
    <svg className={`scene ${className}`} data-scene={name} viewBox="0 0 200 200" aria-hidden="true">
      {children}
    </svg>
  );
}

/** Public proof points: a plain disc that earns its seal and its tick. */
export const SealScene = () => (
  <Scene name="seal" className="section-scene">
    <path className="fill-green" d={outline("cookie12")} />
    <path className="scene-tick" d="M64,103L90,128L138,76" />
  </Scene>
);

/** The model on its way to the real world: a loose shape that is worn into the one it has to fit. */
export const FitScene = () => (
  <Scene name="fit" className="section-scene scene-fit">
    <path className="line-violet" d={outline("cookie9")} />
    <path className="fill-green" d={outline("cookie9", 86)} />
  </Scene>
);

/** A student of applied intelligence: knowledge that grows in rings. */
export const RingsScene = () => (
  <Scene name="rings" className="section-scene">
    <path className="fill-violet" d={outline("cookie12")} />
    <path className="fill-light" d={outline("flower", 66)} />
    <path className="fill-green" d={outline("cookie4", 38)} />
  </Scene>
);

/** Nine small systems, one foundation: nine different shapes that gather into a nine-sided one. */
export const GatherScene = () => (
  <Scene name="gather" className="section-scene">
    <path className="fill-green" d={outline("cookie9")} />
    <g className="scene-crowd" />
  </Scene>
);

/** One badge for the pinned projects. It takes a new form, colour and picture for each of them. */
export const ProjectScene = () => (
  <Scene name="projects" className="journey-scene">
    <path className="scene-badge fill-green" d={outline("cookie4")} />
    <rect className="scene-bar" x="62" y="104" width="20" height="40" rx="6" />
    <rect className="scene-bar" x="90" y="82" width="20" height="62" rx="6" />
    <rect className="scene-bar" x="118" y="58" width="20" height="86" rx="6" />
  </Scene>
);

/** The signals that ride the two arcs of the opening section. */
export const RiderScene = ({ tone }: { tone: "green" | "violet" }) => (
  <Scene name="rider" className="scene-rider">
    <path className={`fill-${tone}`} d={outline("sunny")} />
  </Scene>
);

/** A soft backing for a small picture: the report seal, the research icons and the contact logo. */
export const BackingScene = ({ name, form = "cookie9", className = "" }: { name: string; form?: BlobForm; className?: string }) => (
  <Scene name={name} className={`scene-backing ${className}`}>
    <path d={outline(form)} />
  </Scene>
);
