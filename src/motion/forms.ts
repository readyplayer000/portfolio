/** Outlines for the scroll laboratory, where each step of the method gets its own shape. */

const box = (x: number, y: number, w: number, h: number, r = 0) =>
  `M${x + r},${y}h${w - 2 * r}a${r},${r} 0 0 1 ${r},${r}v${h - 2 * r}a${r},${r} 0 0 1 ${-r},${r}` +
  `h${2 * r - w}a${r},${r} 0 0 1 ${-r},${-r}v${2 * r - h}a${r},${r} 0 0 1 ${r},${-r}Z`;

export const LAB = {
  square: box(1, 1, 198, 198),
  /** Without its dot, which is the travelling signal. */
  question: "M48,72A52,52 0 1 1 122,119Q113,124 113,134V146H87V128Q87,104 107,97A26,26 0 1 0 74,72Z",
  hexagon: "M100,1L185.7,50.5V149.5L100,199L14.3,149.5V50.5Z",
  pill: box(2, 2, 396, 96, 48),
  nodes:
    "M89.2,42H160.8A40,40 0 0 1 239.2,42H310.8A40,40 0 1 1 310.8,58H239.2A40,40 0 0 1 160.8,58H89.2A40,40 0 1 1 89.2,42Z"
};

/** What the hexagon needs to be read as a box. */
export const CUBE = {
  lid: "M100,1L185.7,50.5L100,100L14.3,50.5Z",
  edges: ["M100,100L14.3,50.5", "M100,100L185.7,50.5", "M100,100V199"]
};
