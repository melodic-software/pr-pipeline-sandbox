const META = {
  tavern: [
    "Draft A — Warm Candlelight Menu",
    "Warm amber RPG styling completely isolated inside the sandboxed iframe.",
  ],
  slate: [
    "Draft B — Slate Tactical HUD",
    "High-contrast cool slate palette—switch themes live without touching Console chrome.",
  ],
  emerald: [
    "Draft C — Emerald Minimalist",
    "Compact emerald variant proving dynamic per-prototype styling works out of the box.",
  ],
};
let n = 0;
const title = document.getElementById("draft-title");
const desc = document.getElementById("draft-desc");
const clicks = document.getElementById("clicks");
for (const btn of document.querySelectorAll(".tabs button")) {
  btn.addEventListener("click", () => {
    const v = btn.dataset.v;
    document.body.dataset.v = v;
    for (const b of document.querySelectorAll(".tabs button")) {
      b.setAttribute("aria-pressed", String(b === btn));
    }
    title.textContent = META[v][0];
    desc.textContent = META[v][1];
  });
}
for (const act of document.querySelectorAll(".act")) {
  act.addEventListener("click", () => {
    n += 1;
    clicks.textContent = `Interactive inside iframe: ${n} click(s) — last: ${act.textContent}`;
  });
}
