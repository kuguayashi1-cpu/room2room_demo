import { DURATION_MS, story } from "./story.js?v=41";

export function remainingMs() {
  if (!story.startedAt) return DURATION_MS;
  const end = story.endedAt || Date.now();
  return Math.max(0, story.startedAt + DURATION_MS - end);
}

export function formatTime(ms) {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
