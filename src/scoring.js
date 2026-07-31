const APPEAL = { no: 0, maybe: 1, like: 2 };
const WEAR = { no: 0, change: 1, yes: 2 };

const addScore = (bucket, key, value) => {
  bucket[key] ??= { total: 0, count: 0 };
  bucket[key].total += value;
  bucket[key].count += 1;
};

const ranked = (bucket) => Object.entries(bucket)
  .map(([key, value]) => ({ key, score: value.count ? value.total / value.count : 0, count: value.count }))
  .sort((a, b) => b.score - a.score || b.count - a.count || a.key.localeCompare(b.key));

export function calculateProfile(looks, answers, habits = {}) {
  const admiredStyles = {};
  const wearableStyles = {};
  const admiredGarments = {};
  const wearableGarments = {};
  const gaps = {};
  const barriers = {};

  for (const item of looks) {
    const answer = answers[item.id];
    if (!answer?.appeal || !answer?.wear) continue;
    const appeal = APPEAL[answer.appeal] ?? 0;
    const wear = WEAR[answer.wear] ?? 0;

    for (const style of item.tags.styles ?? []) {
      addScore(admiredStyles, style, appeal);
      addScore(wearableStyles, style, wear);
      addScore(gaps, style, Math.max(0, appeal - wear));
    }
    for (const garment of item.tags.garments ?? []) {
      addScore(admiredGarments, garment, appeal);
      addScore(wearableGarments, garment, wear);
    }
    for (const barrier of answer.barriers ?? []) barriers[barrier] = (barriers[barrier] ?? 0) + 1;
  }

  const actualHabits = Object.entries(habits)
    .map(([key, value]) => ({ key, score: Number(value) || 0 }))
    .sort((a, b) => b.score - a.score || a.key.localeCompare(b.key));

  return {
    admiredStyles: ranked(admiredStyles),
    wearableStyles: ranked(wearableStyles),
    admiredGarments: ranked(admiredGarments),
    wearableGarments: ranked(wearableGarments),
    aspirationGaps: ranked(gaps).filter((entry) => entry.score > 0),
    barriers: Object.entries(barriers)
      .map(([key, count]) => ({ key, count }))
      .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key)),
    actualHabits,
    completed: Object.keys(answers).filter((key) => answers[key]?.appeal && answers[key]?.wear).length,
  };
}

export function topEntries(entries, limit = 3, minimum = 0) {
  return entries.filter((entry) => entry.score >= minimum).slice(0, limit);
}

export function buildShareText(profile, labels, totalLooks) {
  const names = (entries, group, limit = 4) => entries.slice(0, limit).map(({ key }) => labels[group]?.[key] ?? key).join(", ") || "not enough data";
  const barriers = profile.barriers.slice(0, 5).map(({ key, count }) => `${labels.barriers?.[key] ?? key} (${count})`).join(", ") || "none selected";
  const habits = profile.actualHabits.filter(({ score }) => score > 0).slice(0, 6).map(({ key }) => labels.garments?.[key] ?? key).join(", ") || "not completed";

  return [
    "STYLE COMPASS RESULTS",
    `Looks rated: ${profile.completed}/${totalLooks}`,
    `Styles I admire: ${names(profile.admiredStyles, "styles")}`,
    `Styles I would wear: ${names(profile.wearableStyles, "styles")}`,
    `Looks I admire more than I would wear: ${names(profile.aspirationGaps, "styles", 3)}`,
    `What I actually reach for: ${habits}`,
    `Common blockers: ${barriers}`,
    "Please use this to recommend my best clothing shapes and stores.",
  ].join("\n");
}

