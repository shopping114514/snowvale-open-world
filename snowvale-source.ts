/* ============================================================
   Snowvale — a tiny open-world winter town exploration game
   ------------------------------------------------------------
   Original game written for the "Best Open World Game" contest.
   Pure HTML5 canvas, zero dependencies, zero network requests.

   This file is the readable TypeScript-style source of the game.
   The playable build (game/index.html) embeds exactly
   this logic in a single self-contained HTML file, so it runs
   offline in any desktop browser with a double-click.

   How to play
     WASD / Arrow keys .. move        Shift .. run
     E .................. talk        M ...... map
     P .................. pause

   Explore the town freely through a full day/night cycle,
   complete 3 NPC quests (Mia, Finn, Luna), and collect
   12 snow crystals hidden around Snowvale.
   ============================================================ */

interface House {
  x: number; y: number; w: number; h: number;
  wall: string; roof: string; name: string;
}

interface Quest {
  title: string;
  itemKind: "lantern" | "tackle" | "shard";
  itemName: string;
  need: number;
  offer: string[];
  progress: string[];
  done: string[];
  after: string[];
}

interface Npc {
  id: string;
  name: string;
  x: number; y: number;
  coat: string; hat: string; scarf: string;
  dir: 1 | -1;
  quest: Quest;
  state: "new" | "active" | "done";
  got: number;
}

interface QuestItem {
  questId: string;
  kind: "lantern" | "tackle" | "shard";
  x: number; y: number;
  taken: boolean;
}

interface Crystal { x: number; y: number; taken: boolean; }
interface Tree { x: number; y: number; s: number; }
interface Lamp { x: number; y: number; }

const WORLD_W = 2600;
const WORLD_H = 1900;
const VIEW_W = 960;
const VIEW_H = 600;
const DAY_LENGTH = 180; // seconds per full day/night cycle

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
canvas.width = VIEW_W;
canvas.height = VIEW_H;

/* ---------- deterministic RNG so the town is the same every run ---------- */
let seed = 20261224;
function rand() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}
function randRange(a, b) { return a + rand() * (b - a); }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function dist(x1, y1, x2, y2) { return Math.hypot(x2 - x1, y2 - y1); }
function lerp(a, b, t) { return a + (b - a) * t; }

/* ---------- world layout ---------- */
const PLAZA = { x: 1300, y: 950, r: 210 };
const LAKE = { x: 2050, y: 1420, rx: 380, ry: 240 };

const houses = [
  { x: 880,  y: 560,  w: 190, h: 140, wall: "#f3e2c7", roof: "#b5443c", name: "Bakery" },
  { x: 1560, y: 540,  w: 200, h: 145, wall: "#dfe9f5", roof: "#3c5a80", name: "Library" },
  { x: 620,  y: 1020, w: 180, h: 135, wall: "#f5d9d0", roof: "#7a4a63", name: "Cottage" },
  { x: 1720, y: 1010, w: 185, h: 140, wall: "#e6f0dc", roof: "#4a6b4f", name: "Inn" },
  { x: 1080, y: 1330, w: 195, h: 140, wall: "#f7ecd2", roof: "#c07a2e", name: "Workshop" },
  { x: 420,  y: 420,  w: 170, h: 130, wall: "#e8def2", roof: "#5b4a8a", name: "Observatory Cottage" },
  { x: 1980, y: 380,  w: 185, h: 140, wall: "#f3e2c7", roof: "#8a5a3c", name: "Barn" },
  { x: 760,  y: 1500, w: 175, h: 132, wall: "#d9ecf2", roof: "#33606e", name: "Cottage" },
  { x: 1500, y: 1560, w: 180, h: 135, wall: "#f5e3e3", roof: "#9c3d54", name: "Tea House" },
  { x: 1180, y: 300,  w: 175, h: 132, wall: "#eef0d8", roof: "#6b7a3a", name: "Schoolhouse" },
];

const lamps = [];
(function placeLamps() {
  const spots = [
    [1300, 700], [1300, 1200], [1050, 950], [1550, 950],
    [900, 760], [1700, 760], [900, 1160], [1700, 1160],
    [1300, 430], [1300, 1520], [560, 950], [2050, 950],
    [1150, 800], [1450, 800], [1150, 1100], [1450, 1100],
  ];
  for (const [x, y] of spots) lamps.push({ x, y });
})();

function onPath(x, y) {
  if (Math.abs(x - 1300) < 95) return true;               // vertical road
  if (Math.abs(y - 950) < 85) return true;                // horizontal road
  if (dist(x, y, PLAZA.x, PLAZA.y) < PLAZA.r + 30) return true;
  const dx = (x - LAKE.x) / (LAKE.rx + 40);
  const dy = (y - LAKE.y) / (LAKE.ry + 40);
  if (dx * dx + dy * dy < 1) return true;
  return false;
}
function insideHouse(x, y, pad) {
  return houses.some(h => x > h.x - pad && x < h.x + h.w + pad &&
                          y > h.y - pad && y < h.y + h.h + pad);
}

const trees = [];
(function plantTrees() {
  let guard = 0;
  while (trees.length < 150 && guard++ < 4000) {
    const x = randRange(90, WORLD_W - 90);
    const y = randRange(90, WORLD_H - 90);
    if (onPath(x, y) || insideHouse(x, y, 55)) continue;
    if (trees.some(t => dist(x, y, t.x, t.y) < 62)) continue;
    trees.push({ x, y, s: randRange(0.75, 1.35) });
  }
  // dense forest ring along the border
  for (let x = 40; x < WORLD_W; x += 74) {
    trees.push({ x: x + randRange(-14, 14), y: 46 + randRange(-10, 16), s: randRange(1.0, 1.5) });
    trees.push({ x: x + randRange(-14, 14), y: WORLD_H - 46 + randRange(-16, 10), s: randRange(1.0, 1.5) });
  }
  for (let y = 110; y < WORLD_H - 90; y += 74) {
    trees.push({ x: 46 + randRange(-10, 16), y: y + randRange(-14, 14), s: randRange(1.0, 1.5) });
    trees.push({ x: WORLD_W - 46 + randRange(-16, 10), y: y + randRange(-14, 14), s: randRange(1.0, 1.5) });
  }
})();

/* ---------- quests, NPCs, items ---------- */
const npcs = [
  {
    id: "mia", name: "Mia the Baker", x: 975, y: 770,
    coat: "#c94f6d", hat: "#f2e3c9", scarf: "#f6c453", dir: 1,
    quest: {
      title: "Lanterns for the Festival",
      itemKind: "lantern", itemName: "lost festival lanterns", need: 5,
      offer: [
        "Oh! A new face in Snowvale. I'm Mia — I run the bakery.",
        "Tonight is the Winter Lantern Festival, but the wind scattered",
        "five of my festival lanterns all over town!",
        "Could you find all 5 lost lanterns and bring them back?",
        "They glow warm orange, even in daylight. Follow your minimap!",
      ],
      progress: ["Any luck with my lanterns? They glow warm orange."],
      done: [
        "You found them all! The plaza will shine tonight.",
        "Take this star of thanks, friend of Snowvale.",
      ],
      after: ["The festival bread is almost ready. Come back at dusk!"],
    },
    state: "new", got: 0,
  },
  {
    id: "finn", name: "Old Finn", x: 1720, y: 1330,
    coat: "#33606e", hat: "#5b4a3a", scarf: "#b5443c", dir: -1,
    quest: {
      title: "Finn's Tackle Boxes",
      itemKind: "tackle", itemName: "tackle boxes", need: 4,
      offer: [
        "Mind the ice, youngster. Name's Finn. Fished this lake 50 years.",
        "I left 4 tackle boxes around the shore yesterday,",
        "and the snow has buried them where they sat.",
        "Dig them up for me, would you? Blue boxes, near the lake.",
      ],
      progress: ["Blue boxes, around the lake shore. My knees thank you."],
      done: [
        "Ha! All four. You're alright, youngster.",
        "Here's a star for your trouble. The fish send regards.",
      ],
      after: ["Ice is thick this year. Best skating in a decade."],
    },
    state: "new", got: 0,
  },
  {
    id: "luna", name: "Luna the Astronomer", x: 505, y: 620,
    coat: "#5b4a8a", hat: "#2e2a4a", scarf: "#cfd8ff", dir: 1,
    quest: {
      title: "Shards of Starlight",
      itemKind: "shard", itemName: "star shards", need: 6,
      offer: [
        "Shh — listen. The snow is humming tonight.",
        "I'm Luna. I chart the stars from the hill cottage.",
        "Six star shards fell over Snowvale last night.",
        "They sparkle violet. Gather all 6 and I'll read your fortune.",
      ],
      progress: ["The shards sparkle violet. Six of them, scattered wide."],
      done: [
        "Beautiful. Your fortune, as promised:",
        "\"A warm town, good friends, and stars that follow you home.\"",
        "And a star of thanks, stargazer.",
      ],
      after: ["Come back on a clear night. Saturn is showing off."],
    },
    state: "new", got: 0,
  },
];

const items = [];
(function scatterItems() {
  const spots = {
    lantern: [[1300, 640], [640, 880], [1980, 860], [1080, 1560], [1560, 1180]],
    tackle:  [[1760, 1520], [2260, 1200], [2400, 1580], [1900, 1680]],
    shard:   [[360, 300], [2280, 300], [380, 1620], [1300, 180], [2240, 700], [700, 1280]],
  };
  for (const npc of npcs) {
    for (const [x, y] of spots[npc.quest.itemKind]) {
      items.push({ questId: npc.id, kind: npc.quest.itemKind, x, y, taken: false });
    }
  }
})();

const crystals = [];
(function scatterCrystals() {
  let guard = 0;
  while (crystals.length < 12 && guard++ < 2000) {
    const x = randRange(160, WORLD_W - 160);
    const y = randRange(160, WORLD_H - 160);
    if (insideHouse(x, y, 40)) continue;
    if (crystals.some(c => dist(x, y, c.x, c.y) < 220)) continue;
    crystals.push({ x, y, taken: false });
  }
})();

/* ---------- game state ---------- */
const player = { x: 1300, y: 1080, dir: 1, moving: false, bob: 0, stepTimer: 0 };
const game = {
  started: false,
  paused: false,
  mapOpen: false,
  hour: 9.5,               // 24h clock
  stars: 0,
  crystalsGot: 0,
  elapsed: 0,
  won: false,
  dialog: null,            // { npc, lines, idx, action }
  toast: null,             // { text, until }
  footprints: [],
  smoke: [],
  keys: {},
};

const snowflakes = [];
for (let i = 0; i < 160; i++) {
  snowflakes.push({
    x: rand() * VIEW_W, y: rand() * VIEW_H,
    r: randRange(1, 3.2), speed: randRange(24, 70), sway: randRange(0, 6.28),
  });
}

/* ---------- audio: tiny synthesized chimes, no files ---------- */
let audioCtx = null;
function ensureAudio() {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* silent */ }
  }
  if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
}
function chime(notes) {
  if (!audioCtx) return;
  const t0 = audioCtx.currentTime;
  notes.forEach((freq, i) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t0 + i * 0.09);
    gain.gain.exponentialRampToValueAtTime(0.12, t0 + i * 0.09 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.09 + 0.45);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(t0 + i * 0.09);
    osc.stop(t0 + i * 0.09 + 0.5);
  });
}

/* ---------- ground pre-render ---------- */
const ground = document.createElement("canvas");
ground.width = WORLD_W;
ground.height = WORLD_H;
(function paintGround() {
  const g = ground.getContext("2d");
  const grad = g.createLinearGradient(0, 0, WORLD_W, WORLD_H);
  grad.addColorStop(0, "#eef4fb");
  grad.addColorStop(0.5, "#e4eef9");
  grad.addColorStop(1, "#dbe9f6");
  g.fillStyle = grad;
  g.fillRect(0, 0, WORLD_W, WORLD_H);

  // soft snow drifts
  for (let i = 0; i < 260; i++) {
    const x = rand() * WORLD_W, y = rand() * WORLD_H, r = randRange(40, 150);
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    const tint = rand() > 0.5 ? "255,255,255" : "196,216,240";
    rg.addColorStop(0, "rgba(" + tint + ",0.35)");
    rg.addColorStop(1, "rgba(" + tint + ",0)");
    g.fillStyle = rg;
    g.beginPath(); g.arc(x, y, r, 0, 6.29); g.fill();
  }
  // sparkles in the snow
  g.fillStyle = "rgba(255,255,255,0.9)";
  for (let i = 0; i < 900; i++) {
    g.fillRect(rand() * WORLD_W, rand() * WORLD_H, 2, 2);
  }

  // packed-snow roads
  g.fillStyle = "#cfddef";
  g.fillRect(1300 - 80, 60, 160, WORLD_H - 120);
  g.fillRect(60, 950 - 70, WORLD_W - 120, 140);
  g.strokeStyle = "rgba(255,255,255,0.55)";
  g.lineWidth = 4;
  g.setLineDash([26, 22]);
  g.beginPath(); g.moveTo(1300, 70); g.lineTo(1300, WORLD_H - 70); g.stroke();
  g.beginPath(); g.moveTo(70, 950); g.lineTo(WORLD_W - 70, 950); g.stroke();
  g.setLineDash([]);

  // plaza cobbles
  g.fillStyle = "#c3d4ea";
  g.beginPath(); g.arc(PLAZA.x, PLAZA.y, PLAZA.r, 0, 6.29); g.fill();
  g.strokeStyle = "rgba(255,255,255,0.5)";
  for (let r = 40; r < PLAZA.r; r += 42) {
    g.beginPath(); g.arc(PLAZA.x, PLAZA.y, r, 0, 6.29); g.stroke();
  }

  // frozen lake
  const lg = g.createRadialGradient(LAKE.x, LAKE.y, 40, LAKE.x, LAKE.y, LAKE.rx);
  lg.addColorStop(0, "#bfe3f2");
  lg.addColorStop(0.75, "#9fd0e8");
  lg.addColorStop(1, "#cfe7f4");
  g.fillStyle = lg;
  g.beginPath(); g.ellipse(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, 0, 0, 6.29); g.fill();
  g.strokeStyle = "rgba(255,255,255,0.75)";
  g.lineWidth = 3;
  g.beginPath(); g.ellipse(LAKE.x, LAKE.y, LAKE.rx - 6, LAKE.ry - 6, 0, 0, 6.29); g.stroke();
  // ice cracks
  g.strokeStyle = "rgba(255,255,255,0.65)";
  g.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    let x = LAKE.x + randRange(-LAKE.rx * 0.7, LAKE.rx * 0.7);
    let y = LAKE.y + randRange(-LAKE.ry * 0.7, LAKE.ry * 0.7);
    g.beginPath(); g.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += randRange(-70, 70); y += randRange(-36, 36);
      g.lineTo(x, y);
    }
    g.stroke();
  }

  // distant mountains peeking over the border
  g.fillStyle = "#a9c2de";
  for (let x = -60; x < WORLD_W + 60; x += 210) {
    const h = 120 + rand() * 70;
    g.beginPath();
    g.moveTo(x, 90); g.lineTo(x + 105, 90 - h); g.lineTo(x + 210, 90);
    g.closePath(); g.fill();
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.moveTo(x + 82, 90 - h + 34); g.lineTo(x + 105, 90 - h); g.lineTo(x + 128, 90 - h + 34);
    g.lineTo(x + 112, 90 - h + 26); g.lineTo(x + 105, 90 - h + 36); g.lineTo(x + 96, 90 - h + 26);
    g.closePath(); g.fill();
    g.fillStyle = "#a9c2de";
  }

  // wooden border fence
  g.fillStyle = "#8a6a4a";
  const inset = 78;
  for (let x = inset; x <= WORLD_W - inset; x += 46) {
    g.fillRect(x - 4, inset - 14, 8, 26);
    g.fillRect(x - 4, WORLD_H - inset - 12, 8, 26);
  }
  for (let y = inset; y <= WORLD_H - inset; y += 46) {
    g.fillRect(inset - 4, y - 14, 8, 26);
    g.fillRect(WORLD_W - inset - 4, y - 14, 8, 26);
  }
  g.strokeStyle = "rgba(138,106,74,0.8)";
  g.lineWidth = 5;
  g.strokeRect(inset, inset - 4, WORLD_W - inset * 2, WORLD_H - inset * 2 + 8);
})();

/* ---------- collision ---------- */
function collides(x, y) {
  const r = 16;
  if (x < 110 || x > WORLD_W - 110 || y < 116 || y > WORLD_H - 96) return true;
  for (const h of houses) {
    if (x + r > h.x && x - r < h.x + h.w && y + r > h.y + 26 && y - r < h.y + h.h) return true;
  }
  for (const t of trees) {
    if (dist(x, y, t.x, t.y) < 15 * t.s + r * 0.6) return true;
  }
  // plaza great pine
  if (dist(x, y, PLAZA.x, PLAZA.y) < 46) return true;
  return false;
}

/* ---------- input ---------- */
window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
  game.keys[k] = true;
  if (!game.started && (k === "enter" || k === " ")) startGame();
  else if (k === "e" || k === " ") interact();
  else if (k === "m") game.mapOpen = !game.mapOpen;
  else if (k === "p" && game.started) game.paused = !game.paused;
});
window.addEventListener("keyup", (e) => { game.keys[e.key.toLowerCase()] = false; });
canvas.addEventListener("click", () => {
  ensureAudio();
  if (!game.started) startGame();
  else if (game.dialog) interact();
});
document.getElementById("startBtn").addEventListener("click", startGame);
document.getElementById("keepBtn").addEventListener("click", () => {
  document.getElementById("winScreen").style.display = "none";
});

/* ---------- touch controls ---------- */
const touchMove = { x: 0, y: 0 };
if (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) {
  document.body.classList.add("touch");
}
window.addEventListener("touchstart", () => document.body.classList.add("touch"), { once: true, passive: true });
(function setupJoystick() {
  const joy = document.getElementById("joy");
  const knob = document.getElementById("joyKnob");
  let activeId = null;
  function setFromEvent(e) {
    const r = joy.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2);
    let dy = e.clientY - (r.top + r.height / 2);
    const max = r.width / 2 - 10;
    const len = Math.hypot(dx, dy);
    if (len > max) { dx = dx / len * max; dy = dy / len * max; }
    knob.style.transform = "translate(calc(-50% + " + dx + "px), calc(-50% + " + dy + "px))";
    const dead = 8;
    touchMove.x = Math.abs(dx) < dead ? 0 : dx / max;
    touchMove.y = Math.abs(dy) < dead ? 0 : dy / max;
  }
  function reset() {
    activeId = null; touchMove.x = 0; touchMove.y = 0;
    knob.style.transform = "translate(-50%,-50%)";
  }
  joy.addEventListener("pointerdown", (e) => { activeId = e.pointerId; joy.setPointerCapture(activeId); setFromEvent(e); e.preventDefault(); });
  joy.addEventListener("pointermove", (e) => { if (e.pointerId === activeId) setFromEvent(e); });
  joy.addEventListener("pointerup", reset);
  joy.addEventListener("pointercancel", reset);
})();
document.getElementById("talkBtn").addEventListener("click", (e) => { e.preventDefault(); ensureAudio(); interact(); });
document.getElementById("mapBtn").addEventListener("click", (e) => { e.preventDefault(); if (game.started) game.mapOpen = !game.mapOpen; });

function startGame() {
  if (game.started) return;
  ensureAudio();
  game.started = true;
  document.getElementById("startScreen").style.display = "none";
  toast("Welcome to Snowvale! Follow the gold arrow to your first townsfolk.");
}

function toast(text) {
  game.toast = { text, until: performance.now() + 4200 };
}

/* ---------- dialogue & quests ---------- */
function nearestNpc() {
  let best = null, bestD = 84;
  for (const npc of npcs) {
    const d = dist(player.x, player.y, npc.x, npc.y);
    if (d < bestD) { bestD = d; best = npc; }
  }
  return best;
}

function interact() {
  if (!game.started || game.paused) return;
  if (game.dialog) {
    game.dialog.idx++;
    if (game.dialog.idx >= game.dialog.lines.length) {
      const action = game.dialog.action;
      const npc = game.dialog.npc;
      game.dialog = null;
      if (action === "accept") {
        npc.state = "active";
        toast("Quest accepted: " + npc.quest.title);
        chime([523, 659]);
      } else if (action === "complete") {
        npc.state = "done";
        game.stars++;
        toast("Quest complete! " + npc.name + " gave you a star ★ (" + game.stars + "/3)");
        chime([523, 659, 784, 1047]);
        if (npcs.every(n => n.state === "done") && !game.won) {
          game.won = true;
          setTimeout(showWin, 900);
        }
      }
    }
    return;
  }
  const npc = nearestNpc();
  if (!npc) return;
  player.dir = npc.x >= player.x ? 1 : -1;
  let lines, action = null;
  if (npc.state === "new") { lines = npc.quest.offer; action = "accept"; }
  else if (npc.state === "active" && npc.got >= npc.quest.need) { lines = npc.quest.done; action = "complete"; }
  else if (npc.state === "active") {
    lines = npc.quest.progress.concat(
      ["(" + npc.got + " / " + npc.quest.need + " " + npc.quest.itemName + " found)"]);
  } else lines = npc.quest.after;
  game.dialog = { npc, lines, idx: 0, action };
}

function showWin() {
  const mins = Math.floor(game.elapsed / 60);
  const secs = Math.floor(game.elapsed % 60);
  document.getElementById("winStats").textContent =
    "All 3 quests complete · Snow crystals " + game.crystalsGot + "/12 · Time " +
    mins + "m " + secs + "s";
  document.getElementById("winScreen").style.display = "flex";
  chime([659, 784, 988, 1319]);
}

/* ---------- update ---------- */
function update(dt) {
  if (!game.started || game.paused) return;
  game.elapsed += dt;
  game.hour = (game.hour + dt * 24 / DAY_LENGTH) % 24;

  if (!game.dialog && !game.mapOpen) {
    let dx = 0, dy = 0;
    if (game.keys["a"] || game.keys["arrowleft"]) dx -= 1;
    if (game.keys["d"] || game.keys["arrowright"]) dx += 1;
    if (game.keys["w"] || game.keys["arrowup"]) dy -= 1;
    if (game.keys["s"] || game.keys["arrowdown"]) dy += 1;
    dx += touchMove.x; dy += touchMove.y;
    const running = game.keys["shift"] || Math.hypot(touchMove.x, touchMove.y) > 0.92;
    const speed = running ? 330 : 205;
    player.moving = dx !== 0 || dy !== 0;
    if (player.moving) {
      const len = Math.hypot(dx, dy);
      dx = dx / len * speed * dt;
      dy = dy / len * speed * dt;
      if (dx !== 0) player.dir = dx > 0 ? 1 : -1;
      if (!collides(player.x + dx, player.y)) player.x += dx;
      if (!collides(player.x, player.y + dy)) player.y += dy;
      player.bob += dt * (running ? 13 : 9);
      player.stepTimer -= dt;
      if (player.stepTimer <= 0) {
        player.stepTimer = running ? 0.16 : 0.24;
        game.footprints.push({ x: player.x, y: player.y + 16, a: 0.35 });
        if (game.footprints.length > 220) game.footprints.shift();
      }
    }
  } else {
    player.moving = false;
  }

  // pickups
  for (const item of items) {
    if (item.taken) continue;
    const npc = npcs.find(n => n.id === item.questId);
    if (npc.state !== "active") continue;
    if (dist(player.x, player.y, item.x, item.y) < 34) {
      item.taken = true;
      npc.got++;
      chime([880, 1175]);
      toast("Found a " + item.kind + "! " + npc.got + "/" + npc.quest.need +
            (npc.got >= npc.quest.need ? " — return to " + npc.name + "." : ""));
    }
  }
  for (const c of crystals) {
    if (!c.taken && dist(player.x, player.y, c.x, c.y) < 32) {
      c.taken = true;
      game.crystalsGot++;
      chime([1319, 1568]);
      toast(game.crystalsGot >= 12 ? "◆ All 12 snow crystals found! Snowvale sparkles." : "Snow crystal collected (" + game.crystalsGot + "/12)");
    }
  }

  // footprints fade
  for (const f of game.footprints) f.a -= dt * 0.05;
  game.footprints = game.footprints.filter(f => f.a > 0);

  // chimney smoke
  if (Math.random() < dt * 6) {
    const h = houses[Math.floor(Math.random() * houses.length)];
    game.smoke.push({ x: h.x + h.w * 0.78, y: h.y - 34, r: 6, a: 0.4 });
  }
  for (const s of game.smoke) { s.y -= dt * 22; s.x += dt * 9; s.r += dt * 9; s.a -= dt * 0.14; }
  game.smoke = game.smoke.filter(s => s.a > 0);

  // falling snow
  const wind = Math.sin(performance.now() / 4000) * 14;
  for (const f of snowflakes) {
    f.y += f.speed * dt;
    f.x += (wind + Math.sin(performance.now() / 900 + f.sway) * 12) * dt;
    if (f.y > VIEW_H + 4) { f.y = -4; f.x = Math.random() * VIEW_W; }
    if (f.x > VIEW_W + 4) f.x = -4;
    if (f.x < -4) f.x = VIEW_W + 4;
  }
}

/* ---------- day / night ---------- */
function darkness() {
  const h = game.hour;
  if (h >= 19.5 || h < 5) return 0.58;                    // night
  if (h >= 17.5) return lerp(0.12, 0.58, (h - 17.5) / 2); // dusk
  if (h < 7) return lerp(0.58, 0.05, (h - 5) / 2);        // dawn
  if (h < 8.5) return lerp(0.05, 0, (h - 7) / 1.5);
  if (h >= 16.5) return lerp(0, 0.12, h - 16.5);
  return 0;
}
function phaseName() {
  const h = game.hour;
  if (h < 5 || h >= 19.5) return "Night";
  if (h < 8.5) return "Dawn";
  if (h < 16.5) return "Day";
  return "Dusk";
}

/* ---------- drawing helpers ---------- */
function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTree(x, y, s) {
  ctx.fillStyle = "rgba(90,120,160,0.25)";
  ctx.beginPath(); ctx.ellipse(x + 8 * s, y + 4, 30 * s, 9 * s, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#6b4a33";
  ctx.fillRect(x - 4 * s, y - 14 * s, 8 * s, 16 * s);
  const layers = [[46, 0], [36, -30], [25, -58]];
  for (const [w, oy] of layers) {
    ctx.fillStyle = "#2e5d4b";
    ctx.beginPath();
    ctx.moveTo(x - w * s, y + oy * s);
    ctx.lineTo(x, y + (oy - 44) * s);
    ctx.lineTo(x + w * s, y + oy * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.beginPath();
    ctx.moveTo(x - w * 0.45 * s, y + (oy - 24) * s);
    ctx.lineTo(x, y + (oy - 44) * s);
    ctx.lineTo(x + w * 0.45 * s, y + (oy - 24) * s);
    ctx.lineTo(x + w * 0.2 * s, y + (oy - 18) * s);
    ctx.lineTo(x, y + (oy - 26) * s);
    ctx.lineTo(x - w * 0.2 * s, y + (oy - 18) * s);
    ctx.closePath(); ctx.fill();
  }
}

function drawHouse(h, dark) {
  const { x, y, w, h: hh } = h;
  ctx.fillStyle = "rgba(90,120,160,0.28)";
  ctx.beginPath(); ctx.ellipse(x + w / 2 + 12, y + hh + 8, w * 0.58, 16, 0, 0, 6.29); ctx.fill();
  // walls
  ctx.fillStyle = h.wall;
  ctx.fillRect(x, y + 34, w, hh - 34);
  ctx.strokeStyle = "rgba(120,90,60,0.35)";
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y + 34, w, hh - 34);
  // timber beams
  ctx.strokeStyle = "rgba(120,90,60,0.45)";
  ctx.beginPath();
  ctx.moveTo(x, y + 34); ctx.lineTo(x + w, y + 34);
  ctx.moveTo(x + 8, y + hh); ctx.lineTo(x + 8, y + 34);
  ctx.moveTo(x + w - 8, y + hh); ctx.lineTo(x + w - 8, y + 34);
  ctx.stroke();
  // roof
  ctx.fillStyle = h.roof;
  ctx.beginPath();
  ctx.moveTo(x - 16, y + 44);
  ctx.lineTo(x + w / 2, y - 34);
  ctx.lineTo(x + w + 16, y + 44);
  ctx.closePath(); ctx.fill();
  // snow cap on roof
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.beginPath();
  ctx.moveTo(x + w * 0.24, y + 6);
  ctx.lineTo(x + w / 2, y - 34);
  ctx.lineTo(x + w * 0.76, y + 6);
  ctx.lineTo(x + w * 0.62, y - 2);
  ctx.lineTo(x + w / 2, y - 14);
  ctx.lineTo(x + w * 0.38, y - 2);
  ctx.closePath(); ctx.fill();
  // chimney
  ctx.fillStyle = "#9a6a5a";
  ctx.fillRect(x + w * 0.74, y - 30, 18, 34);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x + w * 0.74 - 2, y - 34, 22, 7);
  // door
  ctx.fillStyle = "#7a5236";
  roundRect(x + w / 2 - 17, y + hh - 56, 34, 56, 14); ctx.fill();
  ctx.fillStyle = "#f6c453";
  ctx.beginPath(); ctx.arc(x + w / 2 + 9, y + hh - 28, 3.4, 0, 6.29); ctx.fill();
  // wreath
  ctx.strokeStyle = "#2e5d4b";
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(x + w / 2, y + hh - 44, 8, 0, 6.29); ctx.stroke();
  ctx.fillStyle = "#c94f6d";
  ctx.beginPath(); ctx.arc(x + w / 2, y + hh - 52, 3, 0, 6.29); ctx.fill();
  // windows (glow at night)
  const lit = dark > 0.08;
  for (const wx of [x + 26, x + w - 58]) {
    ctx.fillStyle = lit ? "#ffd97a" : "#a8c8e0";
    ctx.fillRect(wx, y + 62, 32, 34);
    ctx.strokeStyle = "#7a5236";
    ctx.lineWidth = 3;
    ctx.strokeRect(wx, y + 62, 32, 34);
    ctx.beginPath();
    ctx.moveTo(wx + 16, y + 62); ctx.lineTo(wx + 16, y + 96);
    ctx.moveTo(wx, y + 79); ctx.lineTo(wx + 32, y + 79);
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(wx - 3, y + 58, 38, 6);
  }
  // name sign
  ctx.font = "600 13px Georgia, serif";
  const tw = ctx.measureText(h.name).width + 18;
  ctx.fillStyle = "rgba(90,62,40,0.92)";
  roundRect(x + w / 2 - tw / 2, y + hh + 6, tw, 20, 6); ctx.fill();
  ctx.fillStyle = "#f7ecd2";
  ctx.textAlign = "center";
  ctx.fillText(h.name, x + w / 2, y + hh + 20);
}

function drawPerson(x, y, coat, hat, scarf, dir, bobPhase, moving) {
  const bob = moving ? Math.abs(Math.sin(bobPhase)) * 4 : Math.sin(performance.now() / 600 + x) * 1.2;
  ctx.fillStyle = "rgba(90,120,160,0.35)";
  ctx.beginPath(); ctx.ellipse(x, y + 20, 17, 6, 0, 0, 6.29); ctx.fill();
  // legs / boots
  const swing = moving ? Math.sin(bobPhase) * 7 : 0;
  ctx.fillStyle = "#4a3a30";
  ctx.fillRect(x - 9 + swing * 0.6, y + 8 - bob * 0.4, 7, 13);
  ctx.fillRect(x + 2 - swing * 0.6, y + 8 - bob * 0.4, 7, 13);
  // coat
  ctx.fillStyle = coat;
  roundRect(x - 15, y - 22 - bob, 30, 36, 11); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.fillRect(x - 15, y + 8 - bob, 30, 6); // fur hem
  // arms
  ctx.fillStyle = coat;
  const armSwing = moving ? Math.sin(bobPhase) * 5 : 0;
  roundRect(x - 21, y - 18 - bob + armSwing * 0.5, 8, 24, 4); ctx.fill();
  roundRect(x + 13, y - 18 - bob - armSwing * 0.5, 8, 24, 4); ctx.fill();
  // scarf
  ctx.fillStyle = scarf;
  roundRect(x - 12, y - 27 - bob, 24, 9, 4); ctx.fill();
  ctx.fillRect(x + (dir > 0 ? 4 : -11), y - 20 - bob, 7, 16);
  // head
  ctx.fillStyle = "#f2c9a4";
  ctx.beginPath(); ctx.arc(x, y - 38 - bob, 13, 0, 6.29); ctx.fill();
  // rosy cheeks
  ctx.fillStyle = "rgba(230,120,120,0.55)";
  ctx.beginPath(); ctx.arc(x - 8, y - 34 - bob, 3.4, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 8, y - 34 - bob, 3.4, 0, 6.29); ctx.fill();
  // eyes
  ctx.fillStyle = "#2b2b3a";
  ctx.beginPath(); ctx.arc(x - 4.5 + dir * 2, y - 39 - bob, 1.9, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 4.5 + dir * 2, y - 39 - bob, 1.9, 0, 6.29); ctx.fill();
  // hat
  ctx.fillStyle = hat;
  ctx.beginPath(); ctx.arc(x, y - 44 - bob, 13.5, Math.PI, 0); ctx.fill();
  ctx.fillRect(x - 14, y - 46 - bob, 28, 6);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(x, y - 58 - bob, 5, 0, 6.29); ctx.fill();
}

function drawItem(item, t) {
  const bobY = Math.sin(t / 480 + item.x) * 3;
  const x = item.x, y = item.y + bobY;
  ctx.fillStyle = "rgba(90,120,160,0.3)";
  ctx.beginPath(); ctx.ellipse(item.x, item.y + 12, 14, 5, 0, 0, 6.29); ctx.fill();
  if (item.kind === "lantern") {
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 44);
    glow.addColorStop(0, "rgba(255,190,90,0.55)");
    glow.addColorStop(1, "rgba(255,190,90,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y, 44, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#8a5a2e";
    ctx.fillRect(x - 9, y - 16, 18, 5);
    ctx.fillRect(x - 9, y + 9, 18, 5);
    ctx.fillStyle = "#ffb84d";
    roundRect(x - 8, y - 12, 16, 21, 5); ctx.fill();
    ctx.fillStyle = "#fff3c9";
    ctx.beginPath(); ctx.arc(x, y - 1, 4.5, 0, 6.29); ctx.fill();
  } else if (item.kind === "tackle") {
    ctx.fillStyle = "#3366aa";
    roundRect(x - 15, y - 9, 30, 19, 4); ctx.fill();
    ctx.fillStyle = "#26497a";
    ctx.fillRect(x - 15, y - 12, 30, 6);
    ctx.strokeStyle = "#d9e6f2";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y - 12, 8, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = "#f6c453";
    ctx.fillRect(x - 3, y - 5, 6, 7);
  } else { // star shard
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 40);
    glow.addColorStop(0, "rgba(180,140,255,0.55)");
    glow.addColorStop(1, "rgba(180,140,255,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y, 40, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#b48cff";
    ctx.beginPath();
    ctx.moveTo(x, y - 17); ctx.lineTo(x + 6, y - 4); ctx.lineTo(x + 16, y - 2);
    ctx.lineTo(x + 7, y + 5); ctx.lineTo(x + 10, y + 15); ctx.lineTo(x, y + 8);
    ctx.lineTo(x - 10, y + 15); ctx.lineTo(x - 7, y + 5); ctx.lineTo(x - 16, y - 2);
    ctx.lineTo(x - 6, y - 4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#efe6ff";
    ctx.beginPath(); ctx.arc(x, y, 3.4, 0, 6.29); ctx.fill();
  }
}

function drawCrystal(c, t) {
  const bobY = Math.sin(t / 520 + c.x * 0.7) * 3;
  const x = c.x, y = c.y + bobY;
  ctx.fillStyle = "rgba(140,220,255,0.35)";
  ctx.beginPath(); ctx.arc(x, y, 20, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#7fd4f7";
  ctx.beginPath();
  ctx.moveTo(x, y - 15); ctx.lineTo(x + 8, y); ctx.lineTo(x, y + 15); ctx.lineTo(x - 8, y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#e6f8ff";
  ctx.beginPath();
  ctx.moveTo(x, y - 15); ctx.lineTo(x + 4, y); ctx.lineTo(x, y + 15); ctx.lineTo(x - 4, y);
  ctx.closePath(); ctx.fill();
}

function drawGreatPine(t, dark) {
  const x = PLAZA.x, y = PLAZA.y + 30;
  drawTree(x, y, 2.5);
  // string lights
  const colors = ["#ff6b6b", "#f6c453", "#6bd98a", "#6bb8ff", "#d98aff"];
  for (let ring = 0; ring < 3; ring++) {
    const ry = y - 70 - ring * 62;
    const rw = 92 - ring * 26;
    for (let i = 0; i <= 10; i++) {
      const px = x - rw + (rw * 2 * i) / 10;
      const py = ry + Math.sin((i / 10) * Math.PI) * 16;
      const twinkle = 0.55 + 0.45 * Math.sin(t / 300 + i * 1.7 + ring * 2.3);
      ctx.fillStyle = colors[(i + ring) % colors.length];
      ctx.globalAlpha = dark > 0.1 ? twinkle : 0.75;
      ctx.beginPath(); ctx.arc(px, py, dark > 0.1 ? 4.6 : 3.6, 0, 6.29); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // star on top
  ctx.fillStyle = "#ffd94d";
  const sx = x, sy = y - 268;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 15 : 6.5;
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const px = sx + Math.cos(a) * r, py = sy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
}

function drawLamp(lamp, dark) {
  ctx.fillStyle = "#3a4250";
  ctx.fillRect(lamp.x - 3, lamp.y - 56, 6, 58);
  ctx.fillRect(lamp.x - 9, lamp.y - 4, 18, 6);
  ctx.fillStyle = dark > 0.08 ? "#ffe2a0" : "#cfdde8";
  roundRect(lamp.x - 8, lamp.y - 74, 16, 20, 5); ctx.fill();
  ctx.strokeStyle = "#3a4250";
  ctx.lineWidth = 2.5;
  roundRect(lamp.x - 8, lamp.y - 74, 16, 20, 5); ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(lamp.x, lamp.y - 76, 9, Math.PI, 0); ctx.fill();
}

/* ---------- render ---------- */
function render() {
  const t = performance.now();
  const camX = clamp(player.x - VIEW_W / 2, 0, WORLD_W - VIEW_W);
  const camY = clamp(player.y - VIEW_H / 2, 0, WORLD_H - VIEW_H);
  const dark = darkness();

  ctx.save();
  ctx.translate(-camX, -camY);
  ctx.drawImage(ground, 0, 0);

  // footprints
  for (const f of game.footprints) {
    ctx.fillStyle = "rgba(150,180,215," + f.a + ")";
    ctx.beginPath(); ctx.ellipse(f.x, f.y, 6, 3.4, 0.4, 0, 6.29); ctx.fill();
  }

  // quest items & crystals (only glow once quest is active for items)
  for (const item of items) {
    if (item.taken) continue;
    const npc = npcs.find(n => n.id === item.questId);
    if (npc.state !== "active") continue;
    drawItem(item, t);
  }
  for (const c of crystals) if (!c.taken) drawCrystal(c, t);

  // y-sorted entities
  const entities = [];
  for (const h of houses) entities.push({ y: h.y + h.h, draw: () => drawHouse(h, dark) });
  for (const tr of trees) {
    if (tr.x < camX - 120 || tr.x > camX + VIEW_W + 120 ||
        tr.y < camY - 160 || tr.y > camY + VIEW_H + 80) continue;
    entities.push({ y: tr.y, draw: () => drawTree(tr.x, tr.y, tr.s) });
  }
  entities.push({ y: PLAZA.y + 30, draw: () => drawGreatPine(t, dark) });
  for (const lamp of lamps) entities.push({ y: lamp.y, draw: () => drawLamp(lamp, dark) });
  for (const npc of npcs) {
    entities.push({
      y: npc.y,
      draw: () => {
        drawPerson(npc.x, npc.y, npc.coat, npc.hat, npc.scarf, npc.dir, 0, false);
        // name + quest marker
        ctx.font = "600 13px Georgia, serif";
        ctx.textAlign = "center";
        const tw = ctx.measureText(npc.name).width + 16;
        ctx.fillStyle = "rgba(30,42,64,0.72)";
        roundRect(npc.x - tw / 2, npc.y - 96, tw, 20, 9); ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.fillText(npc.name, npc.x, npc.y - 82);
        let mark = null, markColor = "#f6c453";
        if (npc.state === "new") mark = "!";
        else if (npc.state === "active" && npc.got >= npc.quest.need) { mark = "?"; markColor = "#6bd98a"; }
        if (mark) {
          const my = npc.y - 112 + Math.sin(t / 320) * 4;
          ctx.fillStyle = markColor;
          ctx.beginPath(); ctx.arc(npc.x, my, 11, 0, 6.29); ctx.fill();
          ctx.fillStyle = "#2b2b3a";
          ctx.font = "bold 15px Georgia, serif";
          ctx.fillText(mark, npc.x, my + 5);
        }
      },
    });
  }
  entities.push({
    y: player.y,
    draw: () => drawPerson(player.x, player.y, "#2e7d9c", "#c94f6d", "#f6c453",
                           player.dir, player.bob, player.moving),
  });
  entities.sort((a, b) => a.y - b.y);
  for (const e of entities) e.draw();

  // chimney smoke
  for (const s of game.smoke) {
    ctx.fillStyle = "rgba(255,255,255," + s.a + ")";
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.29); ctx.fill();
  }
  ctx.restore();

  /* ----- day/night tint + lights ----- */
  if (dark > 0) {
    ctx.fillStyle = "rgba(16,24,64," + dark + ")";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const glowAt = (x, y, r, rgba) => {
      const sx = x - camX, sy = y - camY;
      if (sx < -r || sx > VIEW_W + r || sy < -r || sy > VIEW_H + r) return;
      const g = ctx.createRadialGradient(sx, sy, 4, sx, sy, r);
      g.addColorStop(0, rgba);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, 6.29); ctx.fill();
    };
    for (const lamp of lamps) glowAt(lamp.x, lamp.y - 64, 120, "rgba(255,196,100,0.34)");
    for (const h of houses) {
      glowAt(h.x + 42, h.y + 79, 62, "rgba(255,205,110,0.30)");
      glowAt(h.x + h.w - 42, h.y + 79, 62, "rgba(255,205,110,0.30)");
    }
    glowAt(PLAZA.x, PLAZA.y - 90, 260, "rgba(255,180,120,0.20)");
    glowAt(player.x, player.y - 24, 92, "rgba(255,220,160,0.16)");
    ctx.restore();

    // stars at night
    if (dark > 0.3) {
      ctx.fillStyle = "rgba(255,255,255," + (dark - 0.3) * 1.6 + ")";
      for (let i = 0; i < 70; i++) {
        const sx = (i * 173) % VIEW_W;
        const sy = (i * 97) % 220;
        ctx.fillRect(sx, sy, 2, 2);
      }
    }
  }
  // warm dawn/dusk wash
  const h = game.hour;
  if ((h > 16.5 && h < 19.5) || (h > 5 && h < 8.5)) {
    ctx.fillStyle = "rgba(255,150,80,0.10)";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  /* ----- falling snow ----- */
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  for (const f of snowflakes) {
    ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.29); ctx.fill();
  }

  /* ----- vignette ----- */
  const vg = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42,
                                      VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95);
  vg.addColorStop(0, "rgba(20,30,60,0)");
  vg.addColorStop(1, "rgba(20,30,60,0.22)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  drawHud(t);
  if (game.mapOpen) drawBigMap();
  if (game.dialog) drawDialog();
  if (game.paused && game.started) {
    ctx.fillStyle = "rgba(16,24,48,0.55)";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 40px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("Paused", VIEW_W / 2, VIEW_H / 2);
    ctx.font = "17px Georgia, serif";
    ctx.fillText("Press P to keep exploring", VIEW_W / 2, VIEW_H / 2 + 36);
  }
}

function drawHud(t) {
  if (!game.started) return;
  // quest tracker
  const lines = [];
  for (const npc of npcs) {
    if (npc.state === "new") lines.push({ text: "Talk to " + npc.name, color: "#ffe9b8" });
    else if (npc.state === "active") {
      lines.push({
        text: npc.quest.title + "  " + npc.got + "/" + npc.quest.need +
              (npc.got >= npc.quest.need ? "  — return!" : ""),
        color: npc.got >= npc.quest.need ? "#a8ecc0" : "#ffffff",
      });
    } else lines.push({ text: "★ " + npc.quest.title, color: "#9fb6cc" });
  }
  const panelH = 44 + lines.length * 24;
  ctx.fillStyle = "rgba(24,36,60,0.78)";
  roundRect(14, 14, 318, panelH, 12); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.25)";
  ctx.lineWidth = 1.5;
  roundRect(14, 14, 318, panelH, 12); ctx.stroke();
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd94d";
  ctx.font = "bold 16px Georgia, serif";
  ctx.fillText("❄ Snowvale Quests", 28, 40);
  ctx.font = "14.5px Georgia, serif";
  lines.forEach((line, i) => {
    ctx.fillStyle = line.color;
    ctx.fillText("• " + line.text, 28, 66 + i * 24);
  });

  // clock + counters under minimap
  const hh = Math.floor(game.hour);
  const mm = Math.floor((game.hour - hh) * 60);
  const clock = String(hh).padStart(2, "0") + ":" + String(mm).padStart(2, "0");
  const icon = phaseName() === "Night" ? "☾" : phaseName() === "Day" ? "☀" : "◐";
  ctx.fillStyle = "rgba(24,36,60,0.78)";
  roundRect(VIEW_W - 196, 14, 182, 168, 12); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.25)";
  roundRect(VIEW_W - 196, 14, 182, 168, 12); ctx.stroke();
  drawMinimap(VIEW_W - 188, 22, 166, 112);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 15px Georgia, serif";
  ctx.textAlign = "left";
  ctx.fillText(icon + " " + clock + " " + phaseName(), VIEW_W - 186, 156);
  ctx.font = "14.5px Georgia, serif";
  ctx.fillStyle = "#ffd94d";
  ctx.fillText("★ " + game.stars + "/3", VIEW_W - 186, 176);
  ctx.fillStyle = "#a8e6ff";
  ctx.fillText("◆ " + game.crystalsGot + "/12", VIEW_W - 120, 176);

  // controls hint
  ctx.fillStyle = "rgba(24,36,60,0.6)";
  roundRect(14, VIEW_H - 38, 430, 26, 8); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.font = "13px Georgia, serif";
  ctx.fillText("WASD / Arrows move · Shift run · E talk · M map · P pause", 24, VIEW_H - 20);

  // interact prompt
  if (!game.dialog) {
    const npc = nearestNpc();
    if (npc) {
      const label = "Press E to talk to " + npc.name;
      ctx.font = "bold 15px Georgia, serif";
      const tw = ctx.measureText(label).width + 30;
      ctx.fillStyle = "rgba(24,36,60,0.85)";
      roundRect(VIEW_W / 2 - tw / 2, VIEW_H - 92, tw, 34, 10); ctx.fill();
      ctx.fillStyle = "#ffe9b8";
      ctx.textAlign = "center";
      ctx.fillText(label, VIEW_W / 2, VIEW_H - 70);
    }
  }

  // opening guidance: edge arrow toward nearest townsfolk not yet met
  if (!game.dialog && !game.mapOpen && npcs.every(n => n.state === "new")) {
    let target = null, bestD = Infinity;
    for (const npc of npcs) {
      const d = dist(player.x, player.y, npc.x, npc.y);
      if (d < bestD) { bestD = d; target = npc; }
    }
    if (target && bestD > 110) {
      const ang = Math.atan2(target.y - player.y, target.x - player.x);
      const ax = VIEW_W / 2 + Math.cos(ang) * 150;
      const ay = VIEW_H / 2 + Math.sin(ang) * 110 + Math.sin(t * 4) * 5;
      ctx.save();
      ctx.translate(ax, ay); ctx.rotate(ang);
      ctx.fillStyle = "#ffd94d";
      ctx.strokeStyle = "rgba(24,36,60,0.8)"; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(18, 0); ctx.lineTo(-10, -11); ctx.lineTo(-4, 0); ctx.lineTo(-10, 11);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
      ctx.font = "bold 14px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffffff";
      ctx.fillText("Find " + target.name.split(" ")[0] + "  !", ax, ay + 34);
    }
  }

  // toast
  if (game.toast && performance.now() < game.toast.until && !game.dialog) {
    ctx.font = "bold 16px Georgia, serif";
    const tw = ctx.measureText(game.toast.text).width + 36;
    ctx.fillStyle = "rgba(46,93,75,0.92)";
    roundRect(VIEW_W / 2 - tw / 2, 20, tw, 38, 11); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.fillText(game.toast.text, VIEW_W / 2, 45);
  }
}

function drawMinimap(x, y, w, h) {
  const sx = w / WORLD_W, sy = h / WORLD_H;
  ctx.fillStyle = "#dfeaf6";
  roundRect(x, y, w, h, 8); ctx.fill();
  ctx.save();
  roundRect(x, y, w, h, 8); ctx.clip();
  ctx.fillStyle = "#b9cfe6";
  ctx.fillRect(x + (1300 - 80) * sx, y, 160 * sx, h);
  ctx.fillRect(x, y + (950 - 70) * sy, w, 140 * sy);
  ctx.fillStyle = "#9fd0e8";
  ctx.beginPath();
  ctx.ellipse(x + LAKE.x * sx, y + LAKE.y * sy, LAKE.rx * sx, LAKE.ry * sy, 0, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = "#8a6a4a";
  for (const hs of houses) ctx.fillRect(x + hs.x * sx, y + hs.y * sy, hs.w * sx, hs.h * sy);
  ctx.fillStyle = "#2e5d4b";
  ctx.beginPath(); ctx.arc(x + PLAZA.x * sx, y + PLAZA.y * sy, 5, 0, 6.29); ctx.fill();
  // active quest items
  for (const item of items) {
    if (item.taken) continue;
    const npc = npcs.find(n => n.id === item.questId);
    if (npc.state !== "active" || npc.got >= npc.quest.need) continue;
    ctx.fillStyle = item.kind === "lantern" ? "#ff9d2e" :
                    item.kind === "tackle" ? "#3366aa" : "#9a6bff";
    ctx.beginPath(); ctx.arc(x + item.x * sx, y + item.y * sy, 3.2, 0, 6.29); ctx.fill();
  }
  // NPCs
  for (const npc of npcs) {
    ctx.fillStyle = npc.state === "done" ? "#9fb6cc" : "#f6c453";
    ctx.beginPath(); ctx.arc(x + npc.x * sx, y + npc.y * sy, 4, 0, 6.29); ctx.fill();
    ctx.strokeStyle = "#2b2b3a"; ctx.lineWidth = 1.2; ctx.stroke();
  }
  // player
  ctx.fillStyle = "#e63950";
  ctx.beginPath(); ctx.arc(x + player.x * sx, y + player.y * sy, 4.6, 0, 6.29); ctx.fill();
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
}

function drawBigMap() {
  ctx.fillStyle = "rgba(16,24,48,0.72)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 760, h = 500, x = (VIEW_W - w) / 2, y = (VIEW_H - h) / 2;
  ctx.fillStyle = "#f4ecd9";
  roundRect(x - 14, y - 44, w + 28, h + 84, 16); ctx.fill();
  ctx.fillStyle = "#3a2e20";
  ctx.font = "bold 24px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("Map of Snowvale", VIEW_W / 2, y - 14);
  drawMinimap(x, y, w, h);
  const sx = w / WORLD_W, sy = h / WORLD_H;
  ctx.font = "600 14px Georgia, serif";
  ctx.fillStyle = "#3a2e20";
  for (const hs of houses) {
    ctx.fillText(hs.name, x + (hs.x + hs.w / 2) * sx, y + (hs.y + hs.h + 26) * sy);
  }
  ctx.fillText("Frozen Lake", x + LAKE.x * sx, y + LAKE.y * sy);
  ctx.fillText("Festival Plaza", x + PLAZA.x * sx, y + (PLAZA.y + 280) * sy);
  for (const npc of npcs) {
    const label = npc.name;
    const lx = x + npc.x * sx, ly = y + npc.y * sy - 14;
    ctx.font = "bold 14px Georgia, serif";
    const tw = ctx.measureText(label).width + 14;
    ctx.fillStyle = "rgba(255,250,235,0.92)";
    roundRect(lx - tw / 2, ly - 14, tw, 20, 9); ctx.fill();
    ctx.fillStyle = "#8a5a00";
    ctx.fillText(label, lx, ly);
  }
  ctx.fillStyle = "#5a4a38";
  ctx.font = "14px Georgia, serif";
  ctx.fillText("Gold dots: townsfolk · Colored dots: quest items · Red dot: you · Press M to close",
               VIEW_W / 2, y + h + 30);
}

function drawDialog() {
  const d = game.dialog;
  const w = 720, h = 118, x = (VIEW_W - w) / 2, y = VIEW_H - h - 18;
  ctx.fillStyle = "rgba(24,36,60,0.94)";
  roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = "#f6c453";
  ctx.lineWidth = 2;
  roundRect(x, y, w, h, 14); ctx.stroke();
  // portrait dot
  ctx.fillStyle = d.npc.coat;
  ctx.beginPath(); ctx.arc(x + 44, y + 44, 24, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#f2c9a4";
  ctx.beginPath(); ctx.arc(x + 44, y + 38, 13, 0, 6.29); ctx.fill();
  ctx.fillStyle = d.npc.hat;
  ctx.beginPath(); ctx.arc(x + 44, y + 32, 13.5, Math.PI, 0); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(x + 44, y + 18, 5, 0, 6.29); ctx.fill();
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd94d";
  ctx.font = "bold 17px Georgia, serif";
  ctx.fillText(d.npc.name, x + 84, y + 34);
  ctx.fillStyle = "#ffffff";
  ctx.font = "17.5px Georgia, serif";
  ctx.fillText(d.lines[d.idx], x + 84, y + 66);
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.font = "13px Georgia, serif";
  ctx.textAlign = "right";
  ctx.fillText("E / Click ▸  (" + (d.idx + 1) + "/" + d.lines.length + ")", x + w - 18, y + h - 14);
}

/* ---------- main loop ---------- */
let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

/* ---------- screenshot / demo scenes (?scene=day|night|quest|map) ---------- */
(function applyScene() {
  const params = new URLSearchParams(window.location.search);
  const scene = params.get("scene");
  if (!scene) return;
  game.started = true;
  document.getElementById("startScreen").style.display = "none";
  if (scene === "day") {
    game.hour = 10.2; player.x = 1300; player.y = 1180;
    npcs[0].state = "active"; npcs[0].got = 2;
  } else if (scene === "night") {
    game.hour = 21.4; player.x = 1180; player.y = 1120;
    npcs[0].state = "active"; npcs[0].got = 4;
    npcs[2].state = "active"; npcs[2].got = 3;
  } else if (scene === "quest") {
    game.hour = 16.8; player.x = 975; player.y = 850;
    game.dialog = { npc: npcs[0], lines: npcs[0].quest.offer, idx: 0, action: "accept" };
  } else if (scene === "map") {
    game.hour = 12.0; player.x = 1300; player.y = 1080;
    npcs[0].state = "active"; npcs[0].got = 2;
    npcs[1].state = "active"; npcs[1].got = 1;
    game.mapOpen = true;
  }
})();
