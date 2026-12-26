// GAME RADAR — Scriptable widget v3 · Liquid Glass
// Transparent layered glass treatment with refractive edge highlights.
// Note: Scriptable cannot sample/blur/distort the wallpaper behind a widget;
// this is an alpha-based glass simulation, not native system Liquid Glass.

const DATA_URL = "https://api.github.com/repos/eu6tace/GameRadar/contents/events.json?ref=main";
const CACHE_NAME = "gameradar-events.json";
const C = {
  white: Color.white(),
  muted: new Color("#F1E7EE"),
  soft: new Color("#D8C2CF"),
  accent: new Color("#F6B8D2"),
  accentBright: new Color("#FFE7F1"),
  wine: new Color("#7B3658")
};
const fm = FileManager.local();
const cachePath = fm.joinPath(fm.documentsDirectory(), CACHE_NAME);

const validDate = v => {
  if (!v) return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
};

function activeEvents(payload) {
  const now = Date.now();
  return (Array.isArray(payload.events) ? payload.events : [])
    .filter(e => e && e.game && e.title && (!validDate(e.deadline) || validDate(e.deadline).getTime() > now))
    .sort((a, b) => {
      const da = validDate(a.deadline), db = validDate(b.deadline);
      if (!da && !db) return 0;
      if (!da) return 1;
      if (!db) return -1;
      return da - db;
    });
}

async function loadFeed() {
  let networkError = null;
  try {
    const req = new Request(DATA_URL + "&nocache=" + Date.now());
    req.method = "GET";
    req.headers = {
      "Accept": "application/vnd.github.raw+json",
      "User-Agent": "GAME-RADAR-Scriptable"
    };
    req.timeoutInterval = 20;
    const raw = await req.loadString();
    const data = JSON.parse(raw);
    if (!data || !Array.isArray(data.events)) throw new Error("GitHub вернул JSON без массива events");
    fm.writeString(cachePath, JSON.stringify(data));
    return { data, online: true, error: null };
  } catch (e) {
    networkError = String(e);
  }
  if (fm.fileExists(cachePath)) {
    try {
      const cached = JSON.parse(fm.readString(cachePath));
      if (Array.isArray(cached.events)) return { data: cached, online: false, error: networkError };
    } catch (e) {
      networkError += "; cache: " + e;
    }
  }
  return { data: { updatedAt: null, events: [] }, online: false, error: networkError };
}

// Build a PNG with real alpha. The wallpaper remains visible through the glass.
function glassImage(family) {
  let size;
  if (family === "small") size = new Size(620, 620);
  else if (family === "medium") size = new Size(1240, 590);
  else size = new Size(1240, 1300);

  const ctx = new DrawContext();
  ctx.size = size;
  ctx.opaque = false;
  ctx.respectScreenScale = true;

  const W = size.width, H = size.height;
  const inset = 3;
  const radius = Math.min(76, Math.min(W, H) * 0.17);
  const rect = new Rect(inset, inset, W - inset * 2, H - inset * 2);

  // Low-opacity body: lets the home-screen wallpaper show through.
  const body = new Path();
  body.addRoundedRect(rect, radius, radius);
  ctx.setFillColor(new Color("#F9EAF2", 0.105));
  ctx.addPath(body);
  ctx.fillPath();

  // Very subtle wine tint near the lower edge, not a solid gradient panel.
  const lower = new Path();
  lower.addRoundedRect(new Rect(5, H * 0.48, W - 10, H * 0.48), radius * 0.72, radius * 0.72);
  ctx.setFillColor(new Color("#57223F", 0.075));
  ctx.addPath(lower);
  ctx.fillPath();

  // Top glass sheen.
  const sheen = new Path();
  sheen.addRoundedRect(new Rect(7, 6, W - 14, Math.max(48, H * 0.23)), radius * 0.72, radius * 0.72);
  ctx.setFillColor(new Color("#FFFFFF", 0.075));
  ctx.addPath(sheen);
  ctx.fillPath();

  // Main bright rim, then a faint inner tinted rim for the refracted edge.
  ctx.setLineWidth(3.2);
  ctx.setStrokeColor(new Color("#FFFFFF", 0.43));
  ctx.addPath(body);
  ctx.strokePath();

  const inner = new Path();
  inner.addRoundedRect(new Rect(8, 8, W - 16, H - 16), Math.max(12, radius - 5), Math.max(12, radius - 5));
  ctx.setLineWidth(1.5);
  ctx.setStrokeColor(new Color("#FFDCEC", 0.22));
  ctx.addPath(inner);
  ctx.strokePath();

  // Fine specular line along the upper edge.
  const top = new Path();
  top.move(new Point(W * 0.19, 7));
  top.addLine(new Point(W * 0.72, 7));
  ctx.setLineWidth(2.2);
  ctx.setStrokeColor(new Color("#FFFFFF", 0.48));
  ctx.addPath(top);
  ctx.strokePath();

  // Corner glints create a subtle light-catching / refractive impression.
  const glints = [
    [W * 0.075, H * 0.085, 10, 10],
    [W * 0.925, H * 0.085, 7, 7],
    [W * 0.075, H * 0.91, 6, 6],
    [W * 0.925, H * 0.91, 9, 9]
  ];
  for (const p of glints) {
    const dot = new Path();
    dot.addEllipse(new Rect(p[0] - p[2] / 2, p[1] - p[3] / 2, p[2], p[3]));
    ctx.setFillColor(new Color("#FFFFFF", 0.34));
    ctx.addPath(dot);
    ctx.fillPath();
  }

  return ctx.getImage();
}

function add(parent, value, size, color, bold = false) {
  const t = parent.addText(String(value));
  t.font = bold ? Font.boldSystemFont(size) : Font.systemFont(size);
  t.textColor = color;
  t.lineLimit = 1;
  return t;
}

function deadline(v) {
  const d = validDate(v);
  return d ? d.toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit" }) : "";
}

function header(parent, n, online, compact = false) {
  const r = parent.addStack();
  r.centerAlignContent();
  add(r, "✳", compact ? 12 : 14, C.accentBright, true);
  r.addSpacer(5);
  add(r, "GAME RADAR", compact ? 9 : 10, C.white, true);
  r.addSpacer();
  add(r, (online ? "LIVE" : "CACHED") + " · " + n, compact ? 7 : 8, C.soft, true);
}

function row(parent, e, compact = false) {
  const line = parent.addStack();
  line.centerAlignContent();
  const dot = line.addStack();
  dot.size = new Size(compact ? 5 : 6, compact ? 5 : 6);
  dot.cornerRadius = compact ? 2.5 : 3;
  dot.backgroundColor = C.accent;
  line.addSpacer(compact ? 6 : 8);

  const textBox = line.addStack();
  textBox.layoutVertically();
  add(textBox, e.game, compact ? 9 : 10, C.accentBright, true);
  if (!compact) {
    add(textBox, e.title, 9, C.white, false);
  } else if (e.title) {
    add(textBox, e.title, 8, C.muted, false);
  }
  line.addSpacer();
  if (e.deadline) add(line, deadline(e.deadline), 8, C.accentBright, true);
}

function countBlock(parent, count, small = false) {
  const line = parent.addStack();
  line.centerAlignContent();
  const n = add(line, count, small ? 33 : 39, C.white, true);
  line.addSpacer(9);
  const labels = line.addStack();
  labels.layoutVertically();
  add(labels, "АКТИВНЫЕ", 8, C.accentBright, true);
  add(labels, "события", 9, C.muted, false);
}

const result = await loadFeed();
const events = activeEvents(result.data);
const count = events.length;
const w = new ListWidget();
const family = config.widgetFamily;

// Standard widgets use an alpha PNG rather than an opaque gradient.
// Accessory widgets keep Apple's own system material and shape.
if (family !== "accessoryCircular" && family !== "accessoryInline" && family !== "accessoryRectangular") {
  w.backgroundImage = glassImage(family);
  w.backgroundColor = new Color("#000000", 0);
  w.setPadding(13, 15, 13, 15);
}

if (family === "accessoryCircular") {
  const n = add(w, count, 25, C.white, true);
  n.centerAlignText();
  const l = add(w, "СОБЫТИЙ", 8, C.accentBright, true);
  l.centerAlignText();
} else if (family === "accessoryInline") {
  add(w, "✳ GAME RADAR · " + count + " событий", 12, C.white, true);
} else if (family === "accessoryRectangular") {
  header(w, count, result.online, true);
  w.addSpacer(4);
  if (!count) add(w, result.error ? "Нет данных" : "Нет активных событий", 10, C.muted);
  for (const e of events.slice(0, 2)) add(w, e.game + " · " + e.title, 9, C.white);
} else if (family === "small") {
  header(w, count, result.online, true);
  w.addSpacer(7);
  countBlock(w, count, true);
  w.addSpacer(6);
  if (count) row(w, events[0], true);
  else add(w, result.error ? "Ошибка загрузки" : "Новых наград нет", 9, C.muted);
} else if (family === "medium") {
  header(w, count, result.online);
  w.addSpacer(8);
  countBlock(w, count);
  w.addSpacer(8);
  if (!count) add(w, result.error ? "Не удалось загрузить фид" : "Пока нет актуальных событий", 10, C.muted);
  for (const e of events.slice(0, 3)) {
    row(w, e);
    w.addSpacer(6);
  }
} else {
  header(w, count, result.online);
  w.addSpacer(12);
  countBlock(w, count);
  w.addSpacer(12);
  if (!count) add(w, result.error ? "Ошибка загрузки фида" : "Нет активных событий", 11, C.muted);
  for (const e of events.slice(0, 8)) {
    row(w, e);
    w.addSpacer(10);
  }
  w.addSpacer();
  add(w, "UPDATED · " + (result.data.updatedAt || "нет данных"), 8, C.soft);
}

w.url = "scriptable:///run?scriptName=GAME%20RADAR";
w.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000);
Script.setWidget(w);

if (config.runsInApp) {
  if (family === "small") w.presentSmall();
  else if (family === "medium") w.presentMedium();
  else if (family === "large") w.presentLarge();
  else if (family === "accessoryCircular") w.presentAccessoryCircular();
  else if (family === "accessoryRectangular") w.presentAccessoryRectangular();
  else if (family === "accessoryInline") w.presentAccessoryInline();
  else w.presentMedium();
}
Script.complete();
