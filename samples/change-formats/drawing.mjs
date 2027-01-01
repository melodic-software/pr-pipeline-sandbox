const WIDTH = 640;
const HEIGHT = 400;
const ROW = 60;
const LIST_WIDTH = 560;
const ROW_TOP = { apples: 68, bread: 128, cheese: 188, milk: 248, tea: 308 };
const ASKED = 1;
const CONFIRMED = 2.6;
const SLID = 3;
const CLOSED = 3.3;
const EASE = [0.42, 0, 0.58, 1];

const NOTES = {
  css: "CSS animation moves it. Under prefers-reduced-motion it shows the still end state.",
  smil: "SMIL moves it. SMIL cannot read prefers-reduced-motion, so a CSS rule in this file holds the still end state.",
};

const PARTS = {
  button: { hiddenAfter: ASKED },
  question: { shownAfter: ASKED },
  five: { hiddenAfter: CLOSED },
  four: { shownAfter: CLOSED },
  entry: { moveTo: [LIST_WIDTH, 0], start: CONFIRMED, end: SLID },
  below: { moveTo: [0, -ROW], start: SLID, end: CLOSED },
};

function endState({ hiddenAfter, moveTo }) {
  if (moveTo) return { property: "transform", value: `translate(${moveTo.join("px, ")}px)` };
  return { property: "opacity", value: hiddenAfter ? 0 : 1 };
}

const seconds = (value) => `${Number(value.toFixed(3))}s`;

function cssRule([name, part]) {
  const { property, value } = endState(part);
  const animation = part.moveTo
    ? `stay ${seconds(part.end - part.start)} cubic-bezier(${EASE}) ${seconds(part.start)} backwards`
    : `${part.hiddenAfter ? "shown" : "hidden"} ${seconds(part.hiddenAfter ?? part.shownAfter)} step-end`;
  return `.${name} { ${property}: ${value}; animation: ${animation}; }`;
}

const STYLES = {
  css: () => `
    ${Object.entries(PARTS).map(cssRule).join("\n    ")}
    @keyframes stay { from { transform: translate(0, 0); } }
    @keyframes shown { from { opacity: 1; } }
    @keyframes hidden { from { opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { * { animation: none !important; } }`,
  smil: () => `
    @media (prefers-reduced-motion: reduce) {
      ${Object.entries(PARTS)
        .map(([name, part]) => {
          const { property, value } = endState(part);
          return `.${name} { ${property}: ${value} !important; }`;
        })
        .join("\n      ")}
    }`,
};

function smilPart(part) {
  if (!part.moveTo) {
    const { value } = endState(part);
    return {
      attributes: ` opacity="${value}"`,
      motion: `<set attributeName="opacity" to="${1 - value}" dur="${seconds(part.hiddenAfter ?? part.shownAfter)}"/>`,
    };
  }
  const end = part.moveTo.join(" ");
  const keyTime = Number((part.start / part.end).toFixed(4));
  return {
    attributes: ` transform="translate(${end})"`,
    motion: `<animateTransform attributeName="transform" type="translate" values="0 0;0 0;${end}" keyTimes="0;${keyTime};1" calcMode="spline" keySplines="0 0 1 1;${EASE.join(" ")}" dur="${seconds(part.end)}"/>`,
  };
}

function control(x, top, width, label, kind = "plain") {
  return `<rect class="${kind}" x="${x}" y="${top + 11.5}" width="${width}" height="37" rx="6"/><text class="label ${kind}-label" x="${x + width / 2}" y="${top + 36}">${label}</text>`;
}

function row(name, top) {
  return `<text x="57" y="${top + 36}">${name}</text>${control(494.5, top, 88, "Delete")}`;
}

export function drawChange(technique) {
  const part = (name, content) => {
    const { attributes, motion } =
      technique === "smil" ? smilPart(PARTS[name]) : { attributes: "", motion: "" };
    return `<g class="${name}"${attributes}>${motion}${content}</g>`;
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-labelledby="title desc">
  <title id="title">Delete now asks first (drawn, not captured)</title>
  <desc id="desc">A drawing, not a capture of the page. A list of five entries. The Delete button of Cheese turns into the question "Delete? Yes No". Then Cheese slides out to the right, and four entries stay. ${NOTES[technique]}</desc>
  <style>
    text { fill: #1f2328; font: 18px system-ui, sans-serif; }
    .heading { font-size: 26px; font-weight: bold; }
    .drawn { fill: #59636e; font-style: italic; text-anchor: end; }
    .label { text-anchor: middle; }
    .sheet { fill: #fff; stroke: #d1d9e0; }
    .plain { fill: #f6f8fa; stroke: #d1d9e0; }
    .yes { fill: #cf222e; }
    .yes-label { fill: #fff; }${STYLES[technique]()}
  </style>
  <clipPath id="row"><rect x="41" y="${ROW_TOP.cheese}" width="558" height="${ROW}"/></clipPath>
  <rect width="${WIDTH}" height="${HEIGHT}" fill="#f6f8fa"/>
  <text class="heading" x="40" y="45">Shopping list</text>
  ${part("five", '<text x="250" y="45">5 entries</text>')}
  ${part("four", '<text x="250" y="45">4 entries</text>')}
  <text class="drawn" x="600" y="45">Drawn, not captured</text>
  <path class="sheet" d="M40.5 188.5V76.5a8 8 0 0 1 8-8h543a8 8 0 0 1 8 8v112zm0-60h559"/>
  ${row("Apples", ROW_TOP.apples)}
  ${row("Bread", ROW_TOP.bread)}
  <path class="sheet" d="M40.5 188.5h559v60h-559z"/>
  <g clip-path="url(#row)">
    ${part(
      "entry",
      `<text x="57" y="${ROW_TOP.cheese + 36}">Cheese</text>${part("button", control(494.5, ROW_TOP.cheese, 88, "Delete"))}${part(
        "question",
        `<text class="label" x="404" y="${ROW_TOP.cheese + 36}">Delete?</text>${control(447.5, ROW_TOP.cheese, 63, "Yes", "yes")}${control(519.5, ROW_TOP.cheese, 63, "No")}`,
      )}`,
    )}
  </g>
  ${part(
    "below",
    `<path class="sheet" d="M40.5 248.5h559v112a8 8 0 0 1-8 8h-543a8 8 0 0 1-8-8zm0 60h559"/>${row("Milk", ROW_TOP.milk)}${row("Tea", ROW_TOP.tea)}`,
  )}
</svg>
`;
}
