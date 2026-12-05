export const QUESTIONS = [
  {
    kind: "bananas",
    q: "如果把你對自己的喜歡換算成香蕉，你覺得今天的自己值多少根香蕉？"
  },
  {
    kind: "draw",
    q: "如果不使用文字，你會怎樣畫出現在的自己？"
  },
  {
    kind: "room",
    q: "如果你有一個完全屬於自己的房間，你最希望裡面有什麼？"
  },
  {
    kind: "boundary",
    q: "當別人走得太近時，你通常會怎樣讓自己舒服一點？"
  },
  {
    kind: "body",
    q: "如果你的身體可以替你說一句話，你覺得它現在最想說什麼？"
  },
  {
    kind: "love",
    q: "你希望別人怎樣愛你，才會讓你感到自在？"
  },
  {
    kind: "seen",
    q: "你希望別人看見真正的你，還是只看見你願意展示的部分？"
  },
  {
    kind: "memory",
    q: "如果可以從一段記憶中帶走一樣東西，你會帶走什麼？"
  },
  {
    kind: "letter",
    q: "如果你可以給現在的自己寫一封信，你最想告訴自己什麼？"
  },
  {
    kind: "take",
    q: "離開這個房間之前，你最想帶走什麼？"
  }
];

export const LETTERS = [
  {
    id: "tissue-0",
    title: "關於那一瞬間",
    body: "親愛的：\n\n我不太記得那天的天氣了。\n\n只記得你當時笑了一下，我也跟著笑了。\n\n那大概只有三秒鐘。\n\n但我後來用了很長的時間，\n才把那三秒鐘過完。",
    back: "三秒鐘不接受延期，也不提供重播。"
  },
  {
    id: "tissue-1",
    title: "關於永遠",
    body: "我曾經以為，\n永遠應該是一件很長的事情。\n\n後來才發現，\n有些擁抱甚至還沒來得及結束，\n就已經變成了回憶。\n\n如果那一刻是真的，\n那它是不是已經足夠永遠？",
    back: "本信件不保證永久保存。"
  },
  {
    id: "tissue-2",
    title: "關於離開",
    body: "如果有一天，\n我們不再出現在彼此的生活裡，\n希望你還記得某個很普通的下午。\n\n沒有發生什麼大事。\n\n只是我們剛好在那裡，\n剛好看見了彼此。\n\n我想，這樣也很好。",
    back: "無需回覆。寄件人已離開。"
  }
];

const AWARD_LADDER = [
  [1, "禮貌性沉默獎", "Polite Silence Award"],
  [2, "拒絕合作獎", "Refusal to Cooperate Award"],
  [3, "個人邊界守護者", "Personal Boundary Guardian"],
  [5, "首席不回答官", "Chief Non-Answer Officer"],
  [10, "終身不回答成就獎", "Lifetime Achievement in Not Answering"]
];

export function awardFor(count) {
  let current = AWARD_LADDER[0];
  for (const row of AWARD_LADDER) {
    if (count >= row[0]) current = row;
  }
  return { zh: current[1], en: current[2], special: count >= 10 };
}

export const ROOM_ENDINGS = [
  { id: "empty", cn: "一間空房間", en: "THE EMPTY ROOM", shape: "empty", play: "place",
    desc: "這裡沒有任何東西。你放進去的那一句，會留在牆面上。" },
  { id: "childhood", cn: "小時候的房間", en: "CHILDHOOD", shape: "childhood", play: "place",
    desc: "有些東西離開之後就再也搬不回去。你可以留下一件，讓它待在原處。" },
  { id: "lost", cn: "已經消失的地方", en: "LOST PLACE", shape: "lost", play: "fade",
    desc: "這間房間正在忘掉自己。你寫下的句子，會一個字一個字地離開。" },
  { id: "nowindow", cn: "沒有窗戶的房間", en: "NO WINDOW", shape: "nowindow", play: "hold",
    desc: "這裡沒有窗戶。時間只在你按住的時候存在。" },
  { id: "neverhad", cn: "從未擁有過的房間", en: "THE ROOM I NEVER HAD", shape: "neverhad", play: "toggles",
    desc: "這間房間只存在於想像裡。你可以決定它有沒有窗、床，和一盞燈。" },
  { id: "someone", cn: "別人的房間", en: "SOMEONE ELSE'S ROOM", shape: "someone", play: "keyhole",
    desc: "門是關著的。把目光靠近鎖孔，才能看見裡面那一句。" },
  { id: "lastnight", cn: "昨晚的房間", en: "LAST NIGHT", shape: "lastnight", play: "echo",
    desc: "有些夢醒來就散了。你留下的半句，會在房間裡重複三次。" },
  { id: "noexit", cn: "沒有出口的房間", en: "ROOM WITHOUT AN EXIT", shape: "noexit", play: "stay",
    desc: "也許不是所有房間都需要出口。你可以選擇在這裡待多久。" },
  { id: "redacted", cn: "被塗掉的房間", en: "THE REDACTED ROOM", shape: "redacted", play: "redact",
    desc: "牆上記錄過一句話。大部分被塗掉了，你可以決定要不要看回原文。" },
  { id: "letter", cn: "遲到的回信", en: "A LETTER THAT ARRIVES", shape: "letter", play: "letter",
    desc: "你把一句話封好。回信不會立刻到，它會晚三秒。" }
];

export function pickRoomEnding(records) {
  const lines = (records || []).map((row) => (row && row.text ? String(row.text).trim() : "")).filter(Boolean);
  const seed = lines.join("|") || String(Date.now());
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) hash = Math.imul(hash ^ seed.charCodeAt(i), 16777619);
  return ROOM_ENDINGS[Math.abs(hash) % ROOM_ENDINGS.length];
}

export function roomQuote(records) {
  const lines = (records || []).map((row) => (row && row.text ? String(row.text).trim() : "")).filter(Boolean);
  return lines.length ? lines[0].slice(0, 80) : "";
}

export const SYSTEM_MESSAGES = [
  "恭喜，你已完成一次自我關懷。本次服務不提供退款。",
  "你的私人空間目前無法被訪問。原因：你忘記了自己的密碼。",
  "你的答案已被妥善保管。保管位置：不知道。",
  "你的自愛申請仍在審核中。",
  "請稍後再愛自己。",
  "沒有人正在看你。大概。",
  "你的情緒訂閱已經過期。",
  "本房間屬於私人空間，但不包括你腦子裡的人。",
  "Your private room is currently unavailable.",
  "Please try loving yourself later.",
  "No one is watching. Probably."
];

export const PROFILES = {
  toilet: {
    index: "01",
    en: "TOILET",
    name: "馬桶",
    role: "私人情緒處理中心",
    body: "這裡接收所有不方便在其他地方處理的事情。不論是昨天的晚餐、今天的煩惱，還是一些不想再提起的人，都可以在這裡暫時放下。",
    tip: "沖走不代表事情從未發生。"
  },
  sink: {
    index: "02",
    en: "SINK",
    name: "洗手台",
    role: "日常清潔與自我確認部門",
    body: "每天都有人在這裡洗手、洗臉，偶爾也會盯著自己看很久。它見過很多張剛睡醒的臉，也見過很多次欲言又止。",
    tip: "請確認你洗掉的是污漬，而不是自己的身份。"
  },
  shower: {
    index: "03",
    en: "SHOWER",
    name: "花灑",
    role: "臨時情緒清洗裝置",
    body: "水流可以帶走身上的灰塵，但不保證能帶走腦袋裡的事情。有人在這裡唱歌，有人在這裡哭泣，也有人只是想多待五分鐘。",
    tip: "本設備不提供人生重啟服務。"
  },
  mirror: {
    index: "04",
    en: "MIRROR",
    name: "鏡子",
    role: "自我觀看與身份核對窗口",
    body: "它每天都在重複你的樣子，卻從來沒有真正認識過你。你可以在這裡確認自己是否還在，也可以假裝沒有看見。",
    tip: "鏡中人與本人是否為同一人，尚待確認。"
  },
  bed: {
    index: "05",
    en: "BED",
    name: "床",
    role: "休息、逃避與暫停營業中心",
    body: "這裡是每天最想回去的地方，也是最容易失去時間概念的地方。你可以睡覺、發呆、做夢，或者什麼都不做。",
    tip: "躺下不代表問題已經解決。"
  },
  desk: {
    index: "06",
    en: "DESK",
    name: "書桌",
    role: "計畫與拖延管理中心",
    body: "這張桌子曾經承載過很多偉大的計畫。有些計畫已經完成，有些還在等待開始，更多的則是被放在明天。",
    tip: "桌面整潔程度與人生進度沒有直接關係。"
  },
  key: {
    index: "07",
    en: "KEY",
    name: "鑰匙",
    role: "私人空間通行證",
    body: "它不知道自己能打開什麼，只知道有人一直在尋找它。你可能需要它進入下一個房間，也可能只是需要一個理由繼續往前走。",
    tip: "持有鑰匙不代表你擁有這個房間。"
  },
  pillow: {
    index: "08",
    en: "PILLOW",
    name: "枕頭",
    role: "情緒緩衝與睡眠支援部門",
    body: "它接住過很多人的頭，也吸收過一些不方便公開的眼淚。它不會追問原因，也不會要求你解釋。",
    tip: "本產品不提供永久性安慰。"
  },
  hammer: {
    index: "09",
    en: "HAMMER",
    name: "錘子",
    role: "非正式問題解決工具",
    body: "當溝通、等待和反覆確認都失效時，有人開始考慮使用它。它不負責判斷對錯，只負責執行。",
    tip: "請勿將破壞誤認為解決。"
  }
};

export function maybeSystemMessage() {
  if (Math.random() > 0.36) return null;
  return SYSTEM_MESSAGES[Math.floor(Math.random() * SYSTEM_MESSAGES.length)];
}

export const GRASS_ZH = [
  "沒有人知道", "私人領地", "不必回答", "請勿打擾", "一個人的房間",
  "沒有發生的事", "我在這裡", "請保持安靜", "允許離開", "沒有答案",
  "被看見之前", "我不想分享", "失物招領", "暫停營業", "不在服務範圍內",
  "請勿觸摸", "請自行保管", "無人認領", "尚未完成", "另行通知"
];

export const GRASS_EN = [
  "nobody knows", "private property", "do not disturb", "stay here", "not for everyone",
  "invisible feelings", "somewhere else", "no answer", "leave me alone", "keep this secret",
  "almost forgotten", "room for myself", "under maintenance", "temporarily unavailable", "please wait",
  "lost and found", "no permission required", "nothing to declare", "not your business", "open in private"
];
