/**
 * Space Grotesk Bold letter shapes for the sketch intro, in font units (y up).
 *
 * `outline` is the letter's real contour, `strokes` are the brush paths down the
 * middle of each limb in painting order. Only the letters of the hero name are
 * here: any other letter simply fades in, so add an entry if the name changes.
 */
export interface Glyph {
  outline: string;
  strokes: string[];
}

export const UNITS_PER_EM = 1000;
export const ASCENT = 984;
/** Wide enough to cover a limb (about 132 units) with some overspill. */
export const PEN_WIDTH = 178;

export const GLYPHS: Record<string, Glyph> = {
  A: {
    outline: "M18 0 202 700H432L616 0H480L442 154H192L154 0ZM223 276H411L326 617H308Z",
    strokes: ["M276 720L82 -20", "M358 720L552 -20", "M170 215H464"],
  },
  M: {
    outline: "M66 0V700H311L432 90H450L571 700H816V0H688V603H670L550 0H332L212 603H194V0Z",
    strokes: ["M130 720V-20", "M246 720L396 -20", "M636 720L486 -20", "M752 720V-20"],
  },
  U: {
    outline:
      "M336 -14Q250 -14 188 18Q127 49 94 108Q62 166 62 246V700H194V242Q194 178 230 141Q267 104 336 104Q405 104 442 141Q478 178 478 242V700H610V246Q610 166 578 108Q545 49 484 18Q422 -14 336 -14Z",
    strokes: ["M128 720V243Q128 45 336 45Q544 45 544 243V720"],
  },
  R: {
    outline:
      "M66 0V700H370Q436 700 485 677Q534 654 561 612Q588 570 588 513V501Q588 438 558 399Q528 360 484 342V324Q524 322 546 296Q568 271 568 229V0H436V210Q436 234 424 249Q411 264 382 264H198V0ZM198 384H356Q403 384 430 410Q456 435 456 477V487Q456 529 430 554Q404 580 356 580H198Z",
    strokes: [
      "M132 720V-20",
      "M100 640H365Q522 640 522 482Q522 324 365 324H100",
      "M370 324Q502 324 502 200V-20",
    ],
  },
  I: {
    outline: "M66 0V700H198V0Z",
    strokes: ["M132 720V-20"],
  },
  O: {
    outline:
      "M338 -14Q206 -14 128 58Q50 131 50 266V434Q50 569 128 642Q206 714 338 714Q470 714 548 642Q626 569 626 434V266Q626 131 548 58Q470 -14 338 -14ZM338 104Q412 104 453 147Q494 190 494 262V438Q494 510 453 553Q412 596 338 596Q265 596 224 553Q182 510 182 438V262Q182 190 224 147Q265 104 338 104Z",
    strokes: ["M338 655Q116 655 116 434V266Q116 45 338 45Q560 45 560 266V434Q560 655 338 655H320"],
  },
  H: {
    outline: "M66 0V700H198V411H458V700H590V0H458V291H198V0Z",
    strokes: ["M132 720V-20", "M524 720V-20", "M110 351H546"],
  },
  T: {
    outline: "M228 0V580H24V700H564V580H360V0Z",
    strokes: ["M4 640H584", "M294 660V-20"],
  },
};
