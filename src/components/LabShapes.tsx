import { CUBE, LAB } from "@/motion/forms";

/**
 * The shapes of the scroll laboratory. Small screens and reduced motion use the plain
 * boxes drawn by index.css. Larger screens hide those and morph the drawings inside them.
 */
export default function LabShapes() {
  return (
    <div className="shape-field" aria-hidden="true">
      <span className="shape-orbit">
        <svg className="lab-art" viewBox="0 0 200 200">
          <circle className="lab-ticks" cx="100" cy="100" r="93" pathLength="120" />
          <circle className="lab-dial" cx="100" cy="100" r="99" />
          <circle className="lab-dial-fill" cx="100" cy="100" r="99" transform="rotate(-90 100 100)" />
        </svg>
      </span>
      <span className="shape-diamond">
        <svg className="lab-art" viewBox="0 0 200 200">
          <path className="lab-echo" d={LAB.square} />
          <path className="lab-echo" d={LAB.square} />
          <path className="lab-block" d={LAB.square} />
        </svg>
      </span>
      <span className="shape-capsule">
        <svg className="lab-art" viewBox="0 0 400 100" preserveAspectRatio="none">
          <path className="lab-pipe" d={LAB.pill} />
        </svg>
      </span>
      <span className="shape-prism">
        <svg className="lab-art" viewBox="0 0 200 200">
          <path className="lab-lid" d={CUBE.lid} />
          <path className="lab-frame" d={LAB.square} />
          {CUBE.edges.map(edge => (
            <path className="lab-edge" d={edge} key={edge} />
          ))}
        </svg>
      </span>
      <span className="shape-core" />
    </div>
  );
}
