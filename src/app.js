import { BARRIERS, BOARD_ASSETS, HABITS, LABELS, LOOKS } from "./data.js";
import { buildShareText, calculateProfile } from "./scoring.js";

const STORAGE_KEY = "style-compass-v1";
const app = document.querySelector("#app");

const defaultState = () => ({ step: "intro", index: 0, answers: {}, habits: {} });
let state = loadState();

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return saved && typeof saved === "object" ? { ...defaultState(), ...saved } : defaultState();
  } catch {
    return defaultState();
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]);
}

function shell(content) {
  app.innerHTML = `<div class="shell"><header class="brand"><span class="brand-mark">Style Compass</span><span class="eyebrow">Private by design</span></header>${content}</div>`;
}

function renderIntro() {
  const completed = Object.values(state.answers).filter((a) => a.appeal && a.wear).length;
  shell(`
    <section class="hero">
      <div class="eyebrow">Not another style personality quiz</div>
      <h1>What catches your eye isn’t always what belongs in your closet.</h1>
      <p class="lede">This separates the clothes you admire from the clothes you would actually wear—and records what makes the difference without telling you to “dress for your body type.”</p>
      <div class="method-grid">
        <div class="method-item"><span class="method-num">1</span><span><strong>Visual pull</strong><span>Do you like the look itself?</span></span></div>
        <div class="method-item"><span class="method-num">2</span><span><strong>Real wear</strong><span>Would you put it on and leave home?</span></span></div>
        <div class="method-item"><span class="method-num">3</span><span><strong>Closet reality</strong><span>What do you already reach for?</span></span></div>
      </div>
      <button class="primary" data-action="start">${completed ? `Continue at look ${completed + 1}` : "Start the 8–10 minute edit"}</button>
      ${completed ? '<button class="secondary" style="margin-left:8px" data-action="restart">Start over</button>' : ""}
      <div class="privacy"><span>●</span><span>Your answers stay in this browser until you choose to share the summary. The outfit images are AI-generated comparison tools, not products for sale.</span></div>
    </section>
  `);
}

function optionButtons(group, options, selected) {
  return options.map(([value, label]) => `<button type="button" class="choice ${selected === value ? "selected" : ""}" data-answer="${group}" data-value="${value}" aria-pressed="${selected === value}">${label}</button>`).join("");
}

function renderLook() {
  const item = LOOKS[state.index];
  if (!item) {
    state.step = "habits";
    saveState();
    render();
    return;
  }
  const answer = state.answers[item.id] ?? { appeal: null, wear: null, barriers: [] };
  const showBarriers = answer.wear === "change" || answer.wear === "no";
  const pct = ((state.index + 1) / LOOKS.length) * 100;
  const section = item.board === "spectrum" ? "Aesthetic" : item.board === "fit" ? "Fit & coverage" : "Day to night";

  shell(`
    <div class="progress-wrap">
      <div class="progress-copy"><span>${section}</span><span>${state.index + 1} of ${LOOKS.length}</span></div>
      <div class="progress" role="progressbar" aria-valuemin="1" aria-valuemax="${LOOKS.length}" aria-valuenow="${state.index + 1}"><span style="width:${pct}%"></span></div>
    </div>
    <article class="look-card">
      <div class="look-image" role="img" aria-label="${escapeHtml(item.title)} outfit" style="--row:${item.row};--col:${item.col};background-image:url('${BOARD_ASSETS[item.board]}')"></div>
      <div class="look-body">
        <div class="look-label"><h2>${escapeHtml(item.title)}</h2><span>Answer separately</span></div>
        <fieldset class="question">
          <legend>Do you like looking at this outfit?</legend>
          <div class="choices">${optionButtons("appeal", [["like", "Yes"], ["maybe", "Maybe"], ["no", "No"]], answer.appeal)}</div>
        </fieldset>
        <fieldset class="question">
          <legend>Would you realistically wear it?</legend>
          <div class="choices">${optionButtons("wear", [["yes", "Yes"], ["change", "With changes"], ["no", "No"]], answer.wear)}</div>
        </fieldset>
        ${showBarriers ? `<div class="barrier-box"><p>What gets in the way? Choose any.</p><div class="chips">${BARRIERS.map(([value, label]) => `<button type="button" class="chip ${answer.barriers.includes(value) ? "selected" : ""}" data-barrier="${value}" aria-pressed="${answer.barriers.includes(value)}">${label}</button>`).join("")}</div></div>` : ""}
        <div class="card-actions">
          <button class="secondary" data-action="back" ${state.index === 0 ? "disabled" : ""}>Back</button>
          <button class="primary" data-action="next" ${answer.appeal && answer.wear ? "" : "disabled"}>${state.index === LOOKS.length - 1 ? "Closet reality" : "Next look"}</button>
        </div>
      </div>
    </article>
  `);
}

function renderHabits() {
  const complete = HABITS.every(([key]) => state.habits[key] !== undefined);
  shell(`
    <section class="panel">
      <div class="eyebrow">Closet reality</div>
      <h2>What did you actually wear in the past month?</h2>
      <p class="lede">Not what you own or wish you wore. Estimate how often each category made it out of the house.</p>
      <div class="habit-list">
        ${HABITS.map(([key, label]) => `<div class="habit-row"><span class="habit-name">${label}</span><div class="frequency">${[[0, "Never"], [1, "Once or twice"], [2, "Weekly+"]].map(([value, text]) => `<button class="choice ${Number(state.habits[key]) === value ? "selected" : ""}" data-habit="${key}" data-value="${value}" aria-pressed="${Number(state.habits[key]) === value}">${text}</button>`).join("")}</div></div>`).join("")}
      </div>
      <div class="card-actions"><button class="secondary" data-action="back-to-looks">Back</button><button class="primary" data-action="results" ${complete ? "" : "disabled"}>See my patterns</button></div>
    </section>
  `);
}

function renderRank(entries, group, limit = 5) {
  return `<ol class="rank-list">${entries.slice(0, limit).map(({ key, score }) => `<li class="rank-row"><b>${escapeHtml(LABELS[group]?.[key] ?? key)}</b><span>${Math.round((score / 2) * 100)}%</span><div class="meter"><span style="width:${Math.round((score / 2) * 100)}%"></span></div></li>`).join("")}</ol>`;
}

function renderResults() {
  const profile = calculateProfile(LOOKS, state.answers, state.habits);
  const shareText = buildShareText(profile, LABELS, LOOKS.length);
  const habits = profile.actualHabits.filter(({ score }) => score > 0).slice(0, 6);
  const gaps = profile.aspirationGaps.slice(0, 4);
  const barriers = profile.barriers.slice(0, 6);

  shell(`
    <section>
      <div class="eyebrow">Your first read</div>
      <h1 style="font-size:clamp(2.4rem,9vw,4.6rem)">Your style has layers.</h1>
      <p class="lede">These are patterns, not rules. Share the summary with Oraion for the human second pass: flattering substitutions, specific stores, and pieces that fit your real comfort line.</p>
      <div class="results-grid">
        <article class="result-card"><h3>What pulls you in</h3><p class="small">High visual appeal, whether or not you would wear it.</p>${renderRank(profile.admiredStyles, "styles")}</article>
        <article class="result-card"><h3>What feels wearable</h3><p class="small">The style lanes you most often said you could actually put on.</p>${renderRank(profile.wearableStyles, "styles")}</article>
        <article class="result-card"><h3>Your real rotation</h3><p class="small">Categories you reported wearing in the last month.</p><div class="tag-list">${habits.map(({ key, score }) => `<span class="tag">${escapeHtml(LABELS.garments[key] ?? key)} · ${score === 2 ? "weekly+" : "sometimes"}</span>`).join("") || '<span class="small">No repeated categories yet.</span>'}</div></article>
        <article class="result-card"><h3>The aspiration gap</h3><p class="small">Looks you enjoy more than you want to wear. This is useful—not a failure.</p><div class="tag-list">${gaps.map(({ key }) => `<span class="tag gap">${escapeHtml(LABELS.styles[key] ?? key)}</span>`).join("") || '<span class="small">Very little gap—your eye and closet agree.</span>'}</div></article>
        <article class="result-card wide"><h3>What changes wearability</h3><p class="small">The most common reasons you selected “with changes” or “no.” These tell us what to substitute rather than which styles to ban.</p><div class="tag-list">${barriers.map(({ key, count }) => `<span class="tag gap">${escapeHtml(LABELS.barriers[key] ?? key)} · ${count}</span>`).join("") || '<span class="small">No specific barriers selected.</span>'}</div></article>
        <article class="result-card wide"><h3>Send this for your store edit</h3><p class="small">On iPhone, Share opens the system share sheet so you can send the summary back in Telegram. No photos or personal data are uploaded.</p><div class="share-actions"><button class="primary" data-action="share">Share results</button><button class="secondary" data-action="copy">Copy summary</button></div><details style="margin-top:16px"><summary class="small">Preview the summary</summary><pre style="white-space:pre-wrap;font:inherit;font-size:.8rem;background:#f6f1ea;padding:12px;border-radius:12px">${escapeHtml(shareText)}</pre></details></article>
      </div>
      <div class="card-actions"><button class="secondary" data-action="back-to-habits">Edit answers</button><button class="secondary" data-action="restart">Start over</button></div>
    </section>
  `);
  app.dataset.shareText = shareText;
}

function render() {
  window.scrollTo({ top: 0, behavior: "instant" });
  if (state.step === "intro") renderIntro();
  else if (state.step === "looks") renderLook();
  else if (state.step === "habits") renderHabits();
  else renderResults();
}

function toast(message) {
  const node = document.createElement("div");
  node.className = "toast";
  node.textContent = message;
  document.body.append(node);
  setTimeout(() => node.remove(), 1800);
}

app.addEventListener("click", async (event) => {
  const button = event.target.closest("button");
  if (!button || button.disabled) return;
  const action = button.dataset.action;
  const item = LOOKS[state.index];

  if (button.dataset.answer && item) {
    state.answers[item.id] ??= { appeal: null, wear: null, barriers: [] };
    state.answers[item.id][button.dataset.answer] = button.dataset.value;
    if (button.dataset.answer === "wear" && button.dataset.value === "yes") state.answers[item.id].barriers = [];
    saveState();
    renderLook();
    return;
  }
  if (button.dataset.barrier && item) {
    const values = new Set(state.answers[item.id]?.barriers ?? []);
    values.has(button.dataset.barrier) ? values.delete(button.dataset.barrier) : values.add(button.dataset.barrier);
    state.answers[item.id].barriers = [...values];
    saveState();
    renderLook();
    return;
  }
  if (button.dataset.habit) {
    state.habits[button.dataset.habit] = Number(button.dataset.value);
    saveState();
    renderHabits();
    return;
  }

  if (action === "start") { state.step = "looks"; render(); }
  else if (action === "next") { state.index += 1; saveState(); render(); }
  else if (action === "back") { state.index = Math.max(0, state.index - 1); saveState(); render(); }
  else if (action === "back-to-looks") { state.step = "looks"; state.index = LOOKS.length - 1; saveState(); render(); }
  else if (action === "results") { state.step = "results"; saveState(); render(); }
  else if (action === "back-to-habits") { state.step = "habits"; saveState(); render(); }
  else if (action === "restart") {
    if (confirm("Clear all Style Compass answers and start over?")) { state = defaultState(); saveState(); render(); }
  } else if (action === "share" || action === "copy") {
    const text = app.dataset.shareText;
    if (action === "share" && navigator.share) {
      try { await navigator.share({ title: "My Style Compass results", text }); } catch (error) { if (error?.name !== "AbortError") toast("Sharing did not open—try Copy summary."); }
    } else {
      await navigator.clipboard.writeText(text);
      toast("Summary copied");
    }
  }
});

render();

