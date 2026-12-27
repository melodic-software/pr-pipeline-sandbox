const META = {
  tavern: [
    "Draft A — Warm Candlelight Menu",
    "Warm amber RPG look—compare all three drafts on phone or desktop, then tap Feedback (U) to draw or drop pins.",
  ],
  slate: [
    "Draft B — Slate Tactical HUD",
    "High-contrast cool slate variant—clean scannability in bright rooms or on mobile screens.",
  ],
  emerald: [
    "Draft C — Emerald Minimalist",
    "Calm deep-green layout—tap Feedback (U) to pick your favorite draft and leave notes.",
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
    clicks.textContent = `Interactive click #${n}: ${act.textContent}`;
  });
}
