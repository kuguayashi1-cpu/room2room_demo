const KEY = "room2room-session-v1";

export const ST = {
  INTRO: "INTRO",
  ROOM_01: "ROOM_01",
  ROOM_02: "ROOM_02",
  KEY_FOUND: "KEY_FOUND",
  QUESTION_ROOM: "QUESTION_ROOM",
  ROOM_04: "ROOM_04",
  PILLOW_INTERACTION: "PILLOW_INTERACTION",
  HAMMER_INTERACTION: "HAMMER_INTERACTION",
  ENDING: "ENDING"
};

export const DURATION_MS = 15 * 60 * 1000;

function blank() {
  return {
    version: 1,
    state: ST.INTRO,
    startedAt: null,
    endedAt: null,
    questionIndex: 0,
    records: [],
    skipCount: 0,
    keyFound: false,
    endingTriggered: false,
    endingReason: null,
    room4Phase: "draw",
    audioOn: true,
    mirrorPNG: "",
    mirrorStrokes: 0,
    visits: [],
    traces: []
  };
}

export const story = blank();

export function loadStory() {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (!data || data.version !== 1) return;
    Object.assign(story, blank(), data);
  } catch (err) {
    console.warn("session restore skipped", err);
  }
}

export function saveStory() {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(story));
  } catch (err) {
    console.warn("session save skipped", err);
    const copy = {
      ...story,
      mirrorPNG: "",
      records: (story.records || []).map((row) => {
        if (!row.extra || !row.extra.image) return row;
        const extra = { ...row.extra };
        delete extra.image;
        return { ...row, extra };
      })
    };
    try { sessionStorage.setItem(KEY, JSON.stringify(copy)); } catch (e) { /* ignore quota */ }
  }
}

export function clearStory() {
  sessionStorage.removeItem(KEY);
  Object.assign(story, blank());
}
