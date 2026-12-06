"use strict";
(() => {
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const SAVE_KEY = "island-survival-save-v1";
  const SETTINGS_KEY = "island-survival-settings-v1";
  const WORLD = { w: 3600, h: 2800, cx: 1800, cy: 1400, rx: 1560, ry: 1190 };
  const OLD_WORLD = { cx: 1400, cy: 1100, rx: 1210, ry: 905 };
  const BIOMES = [
    { id: "jungle", name: "ГУСТЫЕ ДЖУНГЛИ", x: WORLD.cx - WORLD.rx * .43, y: WORLD.cy - WORLD.ry * .13, rx: WORLD.rx * .34, ry: WORLD.ry * .43 },
    { id: "meadow", name: "ЦВЕТУЩАЯ РОЩА", x: WORLD.cx + WORLD.rx * .4, y: WORLD.cy - WORLD.ry * .18, rx: WORLD.rx * .27, ry: WORLD.ry * .35 },
    { id: "marsh", name: "ВЛАЖНАЯ НИЗИНА", x: WORLD.cx - WORLD.rx * .04, y: WORLD.cy + WORLD.ry * .49, rx: WORLD.rx * .39, ry: WORLD.ry * .22 },
    { id: "highlands", name: "КАМЕННЫЕ ВЫСОТЫ", x: WORLD.cx + WORLD.rx * .08, y: WORLD.cy - WORLD.ry * .53, rx: WORLD.rx * .35, ry: WORLD.ry * .24 }
  ];
  const DEFAULT_BIOME = { id: "forest", name: "ТРОПИЧЕСКИЙ ЛЕС" };
  const CAMERA_ZOOM = .78;
  const ITEMS = {
    wood: { name: "Дерево", short: "ДЕР", hud: "ДЕРЕВО", color: "#b77a43" }, stone: { name: "Камень", short: "КАМ", hud: "КАМЕНЬ", color: "#a9b6b2" },
    fiber: { name: "Волокно", short: "ВОЛ", hud: "ВОЛОКНО", color: "#d4c77c" }, berries: { name: "Ягоды", short: "ЯГ", hud: "ЯГОДЫ", color: "#e56d7e" },
    leaves: { name: "Листья", short: "ЛИСТ", hud: "ЛИСТЬЯ", color: "#79b86d" }, axe: { name: "Деревянный топор", short: "ТОПОР", color: "#c9955b" },
    pickaxe: { name: "Кирка", short: "КИРКА", color: "#b5c3c0" }, campfire: { name: "Костёр", short: "КОСТЁР", color: "#f5a84e" },
    spear: { name: "Копьё", short: "КОПЬЁ", color: "#c99a62" }, chest: { name: "Сундук", short: "СУНДУК", color: "#bd8046" },
    bandage: { name: "Лечебная повязка", short: "ПОВЯЗКА", color: "#e5d7a9" },
    torch: { name: "Факел", short: "ФАКЕЛ", color: "#efa74c" },
    ration: { name: "Походный паёк", short: "ПАЁК", color: "#c88b55" }
  };
  const RECIPES = [
    { id: "axe", label: "ДЕРЕВЯННЫЙ ТОПОР", cost: { wood: 5, stone: 3, fiber: 2 }, desc: "Позволяет быстрее собирать дерево." },
    { id: "pickaxe", label: "КАМЕННАЯ КИРКА", cost: { wood: 4, stone: 4, fiber: 2 }, desc: "Позволяет быстрее добывать камень." },
    { id: "campfire", label: "КОСТЁР", cost: { wood: 8, stone: 5 }, desc: "Свет и тепло в ночи. Можно разместить на острове." },
    { id: "spear", label: "ДЕРЕВЯННОЕ КОПЬЁ", cost: { wood: 6, fiber: 3 }, desc: "Надёжный инструмент для путешественника." },
    { id: "chest", label: "МАЛЕНЬКИЙ СУНДУК", cost: { wood: 10, fiber: 4 }, desc: "Украшение лагеря и место для припасов." },
    { id: "bandage", label: "ЛЕЧЕБНАЯ ПОВЯЗКА", cost: { fiber: 3, leaves: 2 }, desc: "Используй, чтобы восстановить 28 здоровья." },
    { id: "torch", label: "ПОХОДНЫЙ ФАКЕЛ", cost: { wood: 3, fiber: 2 }, desc: "Возьми в руки, чтобы лучше видеть ночью." },
    { id: "ration", label: "ПОХОДНЫЙ ПАЁК", cost: { berries: 3, leaves: 2 }, desc: "Сытная еда: восстанавливает 48 голода." }
  ];
  const STAT_DEFS = [{ id: "health", name: "ЗДОРОВЬЕ", color: "#ed7168" }, { id: "hunger", name: "ГОЛОД", color: "#efb454" }, { id: "energy", name: "ЭНЕРГИЯ", color: "#6dcbbb" }, { id: "stamina", name: "ВЫНОСЛИВОСТЬ", color: "#a9c978" }];
  const canvas = $("game"), ctx = canvas.getContext("2d", { alpha: false });
  const menuCanvas = $("menu-cv"), menuCtx = menuCanvas.getContext("2d");
  let game = null, lastFrame = 0, menuTick = 0, audioCtx = null, keys = Object.create(null), settingsReturn = "menu";
  let soundOn = true, volume = .65;
  const screens = ["menu", "settings", "howto", "pause", "inventory", "crafting", "death"];
  function showScreen(id) { screens.forEach(s => $(s).classList.toggle("hidden", s !== id)); }
  function closeScreens() { screens.forEach(s => $(s).classList.add("hidden")); }
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    [canvas, menuCanvas].forEach(c => { c.width = Math.floor(innerWidth * dpr); c.height = Math.floor(innerHeight * dpr); });
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); menuCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (game) game.camera.snap = true;
  }
  window.addEventListener("resize", resize); resize();

  function islandFactor(x, y) {
    const dx = (x - WORLD.cx) / WORLD.rx, dy = (y - WORLD.cy) / WORLD.ry;
    const angle = Math.atan2(dy, dx);
    const wav = 1 + .045 * Math.sin(angle * 5 + .6) + .027 * Math.sin(angle * 9 - 1.1) + .018 * Math.cos(angle * 13);
    return Math.sqrt(dx * dx + dy * dy) / wav;
  }
  function biomeAt(x, y) {
    return BIOMES.find(b => ((x - b.x) / b.rx) ** 2 + ((y - b.y) / b.ry) ** 2 < 1) || DEFAULT_BIOME;
  }
  function onIsland(x, y, margin = 0) { return islandFactor(x, y) < 1 - margin; }
  function seeded(seed) { let a = seed >>> 0; return () => { a += 0x6D2B79F5; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function makeTerrainTile() {
    const tile = document.createElement("canvas"), size = 384; tile.width = size; tile.height = size;
    const tileCtx = tile.getContext("2d"), image = tileCtx.createImageData(size, size), rng = seeded(18473);
    const layers = [4, 8, 16, 32, 64].map(cells => ({ cells, data: Array.from({ length: cells * cells }, () => rng()) }));
    function sample(layer, x, y) {
      const { cells, data } = layer, fx = x / size * cells, fy = y / size * cells, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty), x1 = (x0 + 1) % cells, y1 = (y0 + 1) % cells;
      const at = (ix, iy) => data[(iy % cells) * cells + (ix % cells)], a = at(x0, y0) * (1 - sx) + at(x1, y0) * sx, b = at(x0, y1) * (1 - sx) + at(x1, y1) * sx;
      return a * (1 - sy) + b * sy;
    }
    for (let y = 0; y < size; y++)for (let x = 0; x < size; x++) {
      const n = sample(layers[0], x, y) * .4 + sample(layers[1], x, y) * .25 + sample(layers[2], x, y) * .17 + sample(layers[3], x, y) * .11 + sample(layers[4], x, y) * .07;
      const i = (y * size + x) * 4;
      image.data[i] = 48 + n * 68; image.data[i + 1] = 94 + n * 67; image.data[i + 2] = 54 + n * 38;
      image.data[i + 3] = 62 + Math.abs(n - .5) * 165;
    }
    tileCtx.putImageData(image, 0, 0);
    for (let i = 0; i < 560; i++) {
      const x = rng() * size, y = rng() * size, r = .4 + rng() * 1.3, light = rng() > .5;
      tileCtx.fillStyle = light ? "rgba(225,215,155,.2)" : "rgba(14,48,35,.22)";
      tileCtx.beginPath(); tileCtx.ellipse(x, y, r * 2, r * .65, rng() * Math.PI, 0, Math.PI * 2); tileCtx.fill();
    }
    return ctx.createPattern(tile, "repeat");
  }
  const terrainPattern = makeTerrainTile();
  const terrainDetails = [], beachDetails = [], terrainPatches = [], terrainRng = seeded(731905);
  for (let i = 0; i < 1050; i++) {
    const x = terrainRng() * WORLD.w, y = terrainRng() * WORLD.h;
    if (onIsland(x, y, .10)) terrainDetails.push({ x, y, type: terrainRng(), scale: .55 + terrainRng() * 1.15, turn: terrainRng() * 6.28 });
  }
  for (let i = 0; i < 650; i++) {
    const a = terrainRng() * Math.PI * 2, r = .91 + terrainRng() * .065;
    const wave = 1 + .045 * Math.sin(a * 5 + .6) + .027 * Math.sin(a * 9 - 1.1) + .018 * Math.cos(a * 13);
    const x = WORLD.cx + Math.cos(a) * WORLD.rx * r * wave, y = WORLD.cy + Math.sin(a) * WORLD.ry * r * wave;
    if (onIsland(x, y)) beachDetails.push({ x, y, scale: .5 + terrainRng() * 1.3, turn: terrainRng() * 6.28, type: terrainRng() });
  }
  for (let i = 0; i < 72; i++) {
    const x = 260 + terrainRng() * (WORLD.w - 520), y = 220 + terrainRng() * (WORLD.h - 440);
    if (onIsland(x, y, .16)) terrainPatches.push({ x, y, r: 90 + terrainRng() * 190, turn: terrainRng() * 6.28, type: terrainRng() });
  }
  for (const p of terrainPatches) for (let i = 0; i < 24; i++) {
    const x = p.x + (terrainRng() + terrainRng() - 1) * p.r, y = p.y + (terrainRng() + terrainRng() - 1) * p.r * .62;
    if (onIsland(x, y, .08)) terrainDetails.push({ x, y, type: terrainRng() < .56 ? 0.52 : terrainRng(), scale: .55 + terrainRng() * 1.25, turn: terrainRng() * 6.28 });
  }
  function icon(canvasEl, id) {
    const c = canvasEl.getContext("2d"), w = canvasEl.width = 64, h = canvasEl.height = 64, color = (ITEMS[id] || {}).color || "#eee";
    c.clearRect(0, 0, w, h); c.lineCap = "round"; c.lineJoin = "round";
    if (id === "wood") { c.fillStyle = color; c.save(); c.translate(32, 32); c.rotate(-.65); c.fillRect(-21, -7, 42, 14); c.fillStyle = "#e0b576"; c.beginPath(); c.ellipse(20, 0, 5, 7, 0, 0, 7); c.fill(); c.restore(); }
    else if (id === "stone" || id === "pickaxe") { c.fillStyle = color; c.beginPath(); c.moveTo(11, 42); c.lineTo(17, 21); c.lineTo(31, 11); c.lineTo(50, 22); c.lineTo(47, 43); c.lineTo(30, 52); c.closePath(); c.fill(); c.fillStyle = "#ffffff55"; c.beginPath(); c.moveTo(17, 21); c.lineTo(31, 11); c.lineTo(34, 28); c.closePath(); c.fill(); if (id === "pickaxe") { c.strokeStyle = "#b9844e"; c.lineWidth = 5; c.beginPath(); c.moveTo(21, 48); c.lineTo(44, 17); c.stroke(); } }
    else if (id === "fiber" || id === "leaves") { c.strokeStyle = color; c.lineWidth = 5; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(15 + i * 8, 49); c.quadraticCurveTo(8 + i * 12, 32, 24 + i * 7, 12 + i * 4); c.stroke(); } }
    else if (id === "berries") { c.strokeStyle = "#74a965"; c.lineWidth = 4; c.beginPath(); c.moveTo(32, 49); c.lineTo(32, 21); c.stroke(); c.fillStyle = color;[[22, 27], [39, 25], [28, 39], [42, 40], [19, 41]].forEach(p => { c.beginPath(); c.arc(p[0], p[1], 6, 0, 7); c.fill(); }); }
    else if (id === "axe" || id === "spear") { c.strokeStyle = "#b77c48"; c.lineWidth = 5; c.beginPath(); c.moveTo(18, 50); c.lineTo(47, 15); c.stroke(); c.fillStyle = "#c7d2ca"; c.beginPath(); if (id === "axe") { c.moveTo(37, 14); c.quadraticCurveTo(57, 7, 53, 29); c.lineTo(43, 32); c.closePath(); } else { c.moveTo(47, 8); c.lineTo(56, 22); c.lineTo(41, 24); c.closePath(); } c.fill(); }
    else if (id === "campfire") { c.fillStyle = "#9f6941"; c.lineWidth = 6; c.strokeStyle = "#b9804a"; c.beginPath(); c.moveTo(16, 44); c.lineTo(48, 49); c.moveTo(19, 50); c.lineTo(46, 39); c.stroke(); c.fillStyle = "#ffb448"; c.beginPath(); c.moveTo(32, 44); c.bezierCurveTo(12, 33, 28, 25, 30, 12); c.bezierCurveTo(43, 27, 51, 32, 32, 44); c.fill(); c.fillStyle = "#fff0a5"; c.beginPath(); c.moveTo(32, 41); c.bezierCurveTo(24, 33, 34, 26, 34, 23); c.bezierCurveTo(43, 34, 39, 39, 32, 41); c.fill(); }
    else if (id === "chest") { c.fillStyle = color; c.fillRect(12, 25, 40, 26); c.fillStyle = "#d8a76a"; c.fillRect(12, 20, 40, 11); c.fillStyle = "#554533"; c.fillRect(29, 29, 7, 9); c.strokeStyle = "#f1ca86"; c.lineWidth = 2; c.strokeRect(12, 20, 40, 31); }
    else if (id === "bandage") { c.save(); c.translate(32, 32); c.rotate(-.55); c.fillStyle = "#e7d8ac"; c.beginPath(); c.roundRect(-20, -8, 40, 16, 5); c.fill(); c.strokeStyle = "#b9a77d"; c.lineWidth = 2; c.stroke(); c.strokeStyle = "#b74d4c"; c.lineWidth = 4; c.beginPath(); c.moveTo(-5, -8); c.lineTo(-5, 8); c.moveTo(5, -8); c.lineTo(5, 8); c.stroke(); c.restore(); }
    else if (id === "torch") { c.strokeStyle = "#8b5a36"; c.lineWidth = 7; c.beginPath(); c.moveTo(24, 52); c.lineTo(39, 20); c.stroke(); c.fillStyle = "#f29b45"; c.beginPath(); c.moveTo(39, 29); c.bezierCurveTo(23, 18, 40, 8, 41, 3); c.bezierCurveTo(53, 16, 55, 24, 39, 29); c.fill(); c.fillStyle = "#ffe28d"; c.beginPath(); c.moveTo(40, 25); c.quadraticCurveTo(34, 17, 42, 11); c.quadraticCurveTo(48, 21, 40, 25); c.fill(); }
    else if (id === "ration") { c.fillStyle = "#c99359"; c.beginPath(); c.roundRect(11, 17, 42, 34, 8); c.fill(); c.strokeStyle = "#f0d7a1"; c.lineWidth = 2; c.stroke(); c.fillStyle = "#ede0bd"; c.beginPath(); c.arc(31, 33, 11, 0, 7); c.fill(); c.fillStyle = "#e26f69"; c.beginPath(); c.arc(28, 31, 3, 0, 7); c.arc(36, 36, 3, 0, 7); c.fill(); c.strokeStyle = "#6a914e"; c.lineWidth = 2; c.beginPath(); c.moveTo(29, 26); c.lineTo(34, 22); c.stroke(); }
    else { c.fillStyle = color; c.beginPath(); c.arc(32, 32, 18, 0, 7); c.fill(); }
  }
  function playSound(freq = 440, duration = .08, type = "sine") {
    if (!soundOn || volume <= 0) return;
    try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state === "suspended") audioCtx.resume(); const o = audioCtx.createOscillator(), g = audioCtx.createGain(); o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(.0001, audioCtx.currentTime); g.gain.exponentialRampToValueAtTime(.08 * volume, audioCtx.currentTime + .012); g.gain.exponentialRampToValueAtTime(.0001, audioCtx.currentTime + duration); o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + duration + .02); } catch (e) { }
  }
  function notify(message, type = "good") {
    const el = document.createElement("div"); el.className = "toast " + type; el.textContent = message; $("toasts").appendChild(el);
    setTimeout(() => { el.style.opacity = "0"; el.style.transform = "translateX(-8px)"; setTimeout(() => el.remove(), 250); }, 2600);
  }
  function freshGame() {
    const rng = seeded(Math.floor(Math.random() * 1e9)), objects = [], types = ["palm", "tree", "rock", "bush", "grass", "flower", "log"];
    const groves = Array.from({ length: 20 }, () => { const a = rng() * Math.PI * 2, r = Math.sqrt(rng()) * .7; return { x: WORLD.cx + Math.cos(a) * WORLD.rx * r, y: WORLD.cy + Math.sin(a) * WORLD.ry * r }; });
    let id = 0, attempts = 0;
    while (objects.length < 260 && attempts < 4000) {
      attempts++;
      const grove = groves[Math.floor(rng() * groves.length)], clustered = rng() < .72, jitter = () => ((rng() + rng() + rng() - 1.5) * 240);
      const x = clustered ? grove.x + jitter() : 260 + rng() * (WORLD.w - 520), y = clustered ? grove.y + jitter() * .78 : 230 + rng() * (WORLD.h - 460);
      if (!onIsland(x, y, .10)) continue;
      if (Math.hypot(x - (WORLD.cx - 90), y - (WORLD.cy + 130)) < 88) continue;
      const shore = islandFactor(x, y) > .80, biome = biomeAt(x, y), forestTypes = ["palm", "tree", "bush", "tree", "palm", "grass"], meadowTypes = ["grass", "flower", "bush", "flower", "tree", "rock"], marshTypes = ["bush", "grass", "grass", "flower", "tree", "rock"], highlandTypes = ["rock", "rock", "tree", "grass", "tree", "bush"];
      const localTypes = biome.id === "jungle" ? forestTypes : biome.id === "meadow" ? meadowTypes : biome.id === "marsh" ? marshTypes : biome.id === "highlands" ? highlandTypes : types;
      const type = shore ? (rng() < .78 ? "log" : "rock") : localTypes[Math.floor(rng() * localTypes.length)];
      const min = type === "grass" || type === "flower" ? 28 : type === "bush" ? 48 : type === "rock" ? 66 : 54;
      if (objects.some(o => Math.hypot(o.x - x, o.y - y) < min)) continue;
      objects.push({ id: "o" + (++id), type, x, y, alive: true, scale: .72 + rng() * .7, phase: rng() * 7, rotation: rng() * Math.PI * 2, amount: type === "palm" || type === "tree" ? 3 : 1 });
    }
    objects.push({ id: "wreck", type: "wreck", x: WORLD.cx - 275, y: WORLD.cy + 35, alive: true, scale: 1, phase: 0, amount: 1 });
    objects.push({ id: "shrine", type: "shrine", x: WORLD.cx + 580, y: WORLD.cy - 400, alive: true, scale: 1, phase: 0, amount: 1 });
    game = new Game({ player: { x: WORLD.cx - 90, y: WORLD.cy + 130, health: 100, hunger: 88, energy: 100, stamina: 100, facing: -Math.PI / 2 }, inventory: { wood: 0, stone: 0, fiber: 0, berries: 0, leaves: 0, axe: 0, pickaxe: 0, campfire: 0, spear: 0, chest: 0, bandage: 0, torch: 0, ration: 0 }, objects, placed: [], time: .25, day: 1, crafted: 0, eventTimer: 80, walk: 0, elapsed: 0, seed: Date.now() });
    menuCanvas.style.display = "none"; showScreen(null); $("hud").style.display = "block"; notify("Ты очнулся на берегу. Осмотрись и собери припасы."); playSound(510, .12);
  }
  function loadGame() {
    try {
      const raw = localStorage.getItem(SAVE_KEY); if (!raw) return false; const parsed = JSON.parse(raw);
      const stats = ["x", "y", "health", "hunger", "energy", "stamina"];
      if (!parsed || !parsed.player || stats.some(k => !Number.isFinite(parsed.player[k])) || !parsed.inventory || Object.values(parsed.inventory).some(v => !Number.isFinite(v) || v < 0) || !Array.isArray(parsed.objects) || !Array.isArray(parsed.placed) || !Number.isFinite(parsed.time) || !Number.isFinite(parsed.day)) throw new Error("Сохранение имеет неверный формат.");
      if (!Number.isFinite(parsed.worldVersion) || parsed.worldVersion < 2) {
        const moveToExpandedIsland = point => {
          if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return;
          point.x = WORLD.cx + (point.x - OLD_WORLD.cx) * WORLD.rx / OLD_WORLD.rx;
          point.y = WORLD.cy + (point.y - OLD_WORLD.cy) * WORLD.ry / OLD_WORLD.ry;
        };
        moveToExpandedIsland(parsed.player);
        parsed.objects.forEach(moveToExpandedIsland);
        parsed.placed.forEach(moveToExpandedIsland);
        parsed.worldVersion = 2;
      }
      parsed.objects.forEach(o => { if (o && ["palm", "tree", "bush", "grass", "flower"].includes(o.type) && Number.isFinite(o.x) && Number.isFinite(o.y)) { const factor = islandFactor(o.x, o.y); if (factor > .82) { const ratio = .8 / factor; o.x = WORLD.cx + (o.x - WORLD.cx) * ratio; o.y = WORLD.cy + (o.y - WORLD.cy) * ratio; } } });
      game = new Game(parsed); menuCanvas.style.display = "none"; showScreen(null); $("hud").style.display = "block"; notify("Сохранение загружено."); return true;
    }
    catch (e) { notify("Не удалось загрузить сохранение: " + e.message, "bad"); return false; }
  }
  function saveGame(silent = false) {
    if (!game) return;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(game.serialize())); if (!silent) notify("Игра сохранена на этом устройстве."); }
    catch (e) { notify("Не удалось сохранить игру. Проверь свободное место браузера.", "bad"); }
  }
  class Game {
    constructor(data) {
      this.player = data.player; this.inventory = Object.assign({}, data.inventory); this.objects = data.objects; this.placed = data.placed;
      this.currentBiome = biomeAt(this.player.x, this.player.y).id;
      this.time = Number.isFinite(data.time) ? data.time : .25; this.day = data.day || 1; this.crafted = data.crafted || 0; this.eventTimer = data.eventTimer || 80;
      this.walk = data.walk || 0; this.elapsed = data.elapsed || 0; this.moving = false; this.camera = { x: this.player.x, y: this.player.y, snap: true };
      this.particles = []; this.toastEventTimer = 90; this.interactCd = 0; this.equipped = null; this.placing = null; this.selected = 0;
      this.lastSave = 0; this.lastHud = 0; this.mapObjects = this.objects.filter(o => !["grass", "flower"].includes(o.type));
      this.renderHUD(); this.drawMinimap();
    }
    serialize() { return { player: this.player, inventory: this.inventory, objects: this.objects, placed: this.placed, time: this.time, day: this.day, crafted: this.crafted, eventTimer: this.eventTimer, walk: this.walk, elapsed: this.elapsed, seed: Date.now(), worldVersion: 2 }; }
    update(dt) {
      if (!game || $("death").classList.contains("hidden") === false) return;
      this.elapsed += dt; this.interactCd = Math.max(0, this.interactCd - dt);
      this.time += dt / 390; if (this.time >= 1) { this.time -= 1; this.day++; notify("Наступил новый день. День " + this.day + "."); }
      const p = this.player, oldX = p.x, oldY = p.y; let dx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), dy = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
      const moving = dx !== 0 || dy !== 0, sprint = moving && (keys.ShiftLeft || keys.ShiftRight) && p.stamina > 2;
      if (moving) {
        const len = Math.hypot(dx, dy); dx /= len; dy /= len; const speed = sprint ? 245 : 155; const nx = p.x + dx * speed * dt, ny = p.y + dy * speed * dt;
        if (onIsland(nx, p.y, .018) && !this.blocked(nx, p.y, 15)) p.x = nx;
        if (onIsland(p.x, ny, .018) && !this.blocked(p.x, ny, 15)) p.y = ny;
      }
      this.moving = Math.hypot(p.x - oldX, p.y - oldY) > .01;
      if (this.moving) { p.energy = clamp(p.energy - dt * (sprint ? 1.15 : .42), 0, 100); p.stamina = clamp(p.stamina - (sprint ? 22 : -11) * dt, 0, 100); p.facing = Math.atan2(dy, dx); this.walk += dt * (sprint ? 13 : 8); }
      else { p.stamina = clamp(p.stamina + dt * 17, 0, 100); p.energy = clamp(p.energy + dt * (this.nearFire() ? 2.2 : .95), 0, 100); }
      const biome = biomeAt(p.x, p.y);
      if (biome.id !== this.currentBiome) { this.currentBiome = biome.id; notify("Обнаружен биом: " + biome.name.toLowerCase() + "."); }
      p.hunger = clamp(p.hunger - dt * .24, 0, 100);
      if (p.hunger < 12) p.health = clamp(p.health - dt * 1.25, 0, 100); else if (p.hunger > 45 && p.health < 100) p.health = clamp(p.health + dt * .12, 0, 100);
      if (this.nearFire() && !moving) p.energy = clamp(p.energy + dt * 3.4, 0, 100);
      this.eventTimer -= dt; if (this.eventTimer <= 0) { this.randomEvent(); this.eventTimer = 105 + Math.random() * 100; }
      this.toastEventTimer -= dt;
      this.updateParticles(dt); this.updateCamera(dt);
      if (p.health <= 0) this.die();
      if (this.elapsed - this.lastSave > 35) { this.lastSave = this.elapsed; saveGame(true); }
      if (this.elapsed - this.lastHud > .16) { this.lastHud = this.elapsed; this.renderHUD(); }
    }
    blocked(x, y, r) {
      for (const o of this.objects) { if (!o.alive || o.type === "grass" || o.type === "flower") continue; let rad = ({ palm: 24, tree: 21, rock: 23, bush: 17, log: 21, wreck: 50, shrine: 30 })[o.type] || 20; if (Math.hypot(o.x - x, o.y - y) < rad + r) return true; }
      for (const o of this.placed) if (Math.hypot(o.x - x, o.y - y) < (o.type === "campfire" ? 25 : 29) + r) return true; return false;
    }
    nearFire() { return this.placed.some(o => o.type === "campfire" && Math.hypot(o.x - this.player.x, o.y - this.player.y) < 125); }
    nearest() {
      let found = null, best = 74;
      for (const o of this.objects) if (o.alive && !["grass", "flower"].includes(o.type)) { const d = Math.hypot(o.x - this.player.x, o.y - this.player.y); if (d < best) { best = d; found = o; } }
      for (const o of this.placed) { const d = Math.hypot(o.x - this.player.x, o.y - this.player.y); if (d < best) { best = d; found = o; } }
      return found;
    }
    interact() {
      if (this.interactCd > 0) return;
      if (this.placing) { this.placeSelected(); return; }
      const o = this.nearest(); if (!o) { notify("Здесь нечего собирать.", "bad"); return; }
      this.interactCd = .34;
      if (o.type === "campfire") { notify("Костёр согревает тебя."); this.player.energy = clamp(this.player.energy + 9, 0, 100); playSound(620, .12); return; }
      if (o.type === "chest") { notify("Сундук закрыт, но рядом можно обустроить лагерь."); return; }
      if (o.type === "shrine") { if (o.alive) { o.alive = false; this.inventory.berries += 3; this.inventory.leaves += 5; this.player.energy = clamp(this.player.energy + 20, 0, 100); notify("Ты нашёл древнее место: +3 ягоды, +5 листьев."); this.burst(o.x, o.y, "#d4d69a", 24); playSound(760, .22); } return; }
      if (o.type === "wreck") { this.inventory.wood += 3; this.inventory.fiber += 2; this.inventory.leaves += 1; o.alive = false; notify("Из обломков корабля: +3 дерева, +2 волокна."); this.burst(o.x, o.y, "#d3a56c", 20); playSound(310, .17); this.renderHUD(); return; }
      if (o.type === "palm" || o.type === "tree") { const amount = this.inventory.axe ? 3 : 2; this.inventory.wood += amount; this.inventory.leaves += 1; this.inventory.fiber += this.inventory.axe ? 1 : 0; o.amount--; if (o.amount <= 0) o.alive = false; notify("Собрано: +" + amount + " дерева, +1 лист."); this.burst(o.x, o.y, "#d4aa70", 14); }
      else if (o.type === "rock") { const amount = this.inventory.pickaxe ? 3 : 2; this.inventory.stone += amount; o.amount--; if (o.amount <= 0) o.alive = false; notify("Собрано: +" + amount + " камня."); this.burst(o.x, o.y, "#c0d0cc", 12); }
      else if (o.type === "bush") { this.inventory.berries += 2; this.inventory.fiber += 1; o.alive = false; notify("Куст: +2 ягоды, +1 волокно."); this.burst(o.x, o.y, "#e07882", 13); }
      else if (o.type === "log") { this.inventory.wood += 2; this.inventory.fiber += 1; o.alive = false; notify("На берегу: +2 дерева, +1 волокно."); this.burst(o.x, o.y, "#d4aa70", 12); }
      this.player.energy = clamp(this.player.energy - 1.3, 0, 100); playSound(360 + Math.random() * 140, .09, "triangle"); this.renderHUD(); this.updateInventory();
    }
    burst(x, y, color, n) { for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = 25 + Math.random() * 105; this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: .45 + Math.random() * .55, max: .9, color, size: 2 + Math.random() * 3 }); } }
    updateParticles(dt) { for (let i = this.particles.length - 1; i >= 0; i--) { const p = this.particles[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .97; p.vy *= .97; p.life -= dt; if (p.life <= 0) this.particles.splice(i, 1); } }
    randomEvent() {
      const roll = Math.random();
      if (roll < .45) { const pos = this.eventLocation(), log = { id: "event" + Date.now(), type: "log", x: pos.x, y: pos.y, alive: true, scale: 1, phase: Math.random(), rotation: Math.random() * Math.PI * 2, amount: 1 }; this.objects.push(log); this.mapObjects.push(log); notify("Прибой принёс материалы на берег. Ищи выброшенное дерево."); }
      else if (roll < .82) { this.inventory.berries += 2; this.inventory.fiber += 1; notify("На пути найден небольшой тайник: +2 ягоды, +1 волокно."); this.renderHUD(); }
      else { const o = this.objects.find(x => x.type === "shrine"); if (o && o.alive) notify("Ты чувствуешь странное спокойствие с востока. Там есть древнее место."); else { this.player.energy = clamp(this.player.energy + 10, 0, 100); notify("На берегу найден запас свежих листьев. Энергия восстановлена."); } }
      playSound(690, .16, "sine");
    }
    eventLocation() { for (let i = 0; i < 100; i++) { const a = Math.random() * Math.PI * 2, x = WORLD.cx + Math.cos(a) * WORLD.rx * .83, y = WORLD.cy + Math.sin(a) * WORLD.ry * .83; if (onIsland(x, y, .02)) return { x, y }; } return { x: WORLD.cx + 700, y: WORLD.cy }; }
    placeSelected() {
      const type = this.placing, p = this.player, facing = Number.isFinite(p.facing) ? p.facing : -Math.PI / 2, wx = p.x + Math.cos(facing) * 62, wy = p.y + Math.sin(facing) * 62;
      if (!onIsland(wx, wy, .06) || this.blocked(wx, wy, type === "campfire" ? 22 : 25)) { notify("Здесь нельзя разместить предмет.", "bad"); return; }
      this.placed.push({ id: "placed" + Date.now(), type, x: wx, y: wy, phase: Math.random() }); this.inventory[type] = Math.max(0, this.inventory[type] - 1); this.placing = null; notify(type === "campfire" ? "Костёр установлен. Ночь больше не страшна." : "Сундук установлен у лагеря."); playSound(520, .16); this.renderHUD(); this.updateInventory();
    }
    updateCamera(dt) { const halfW = innerWidth / (2 * CAMERA_ZOOM), halfH = innerHeight / (2 * CAMERA_ZOOM); const targetX = clamp(this.player.x, halfW, WORLD.w - halfW), targetY = clamp(this.player.y, halfH, WORLD.h - halfH); if (this.camera.snap) { this.camera.x = targetX; this.camera.y = targetY; this.camera.snap = false; } else { const k = 1 - Math.exp(-dt * 5); this.camera.x += (targetX - this.camera.x) * k; this.camera.y += (targetY - this.camera.y) * k; } }
    renderHUD() {
      $("vitals").innerHTML = STAT_DEFS.map(s => `<div class="vital"><label>${s.name}</label><div class="bar"><i style="width:${clamp(this.player[s.id], 0, 100)}%;background:${s.color}"></i></div><b>${Math.round(this.player[s.id])}</b></div>`).join("");
      $("day-count").textContent = "ДЕНЬ " + this.day;
      $("biome-name").textContent = biomeAt(this.player.x, this.player.y).name;
      const t = this.time, phase = t > .89 || t < .03 ? "РАССВЕТ" : t > .68 ? "НОЧЬ" : t > .58 ? "ЗАКАТ" : "ДЕНЬ";
      const hour = Math.floor((t * 24 + 6) % 24), minute = Math.floor((t * 1440 + 360) % 60);
      $("phase").textContent = phase; $("clock-time").textContent = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`; $("sun").style.setProperty("--sun-y", `${Math.round(Math.sin(t * Math.PI * 2) * 9 + 3)}px`);
      $("sun").classList.toggle("night", phase === "НОЧЬ"); $("sun").classList.toggle("twilight", phase === "ЗАКАТ" || phase === "РАССВЕТ");
      $("materials").innerHTML = ["wood", "stone", "fiber", "berries", "leaves"].map(id => `<span title="${ITEMS[id].name}"><small>${ITEMS[id].hud}</small><b>${this.inventory[id] || 0}</b></span>`).join("");
      this.updateHotbar(); this.drawMinimap();
      const near = this.nearest(), text = this.placing ? "E · ПОСТАВИТЬ " + ITEMS[this.placing].name : near ? "E · " + this.interactionLabel(near) : "";
      $("prompt").textContent = text; $("prompt").classList.toggle("show", !!text);
      $("hot-label").textContent = this.equipped ? ("В РУКАХ · " + ITEMS[this.equipped].name.toUpperCase()) : this.placing ? ("РАЗМЕЩЕНИЕ · " + ITEMS[this.placing].name.toUpperCase()) : "ПУСТЫЕ РУКИ";
      $("hot-label").classList.toggle("placement", !!this.placing);
    }
    interactionLabel(o) { if (o.type === "palm" || o.type === "tree") return "СОБРАТЬ ДЕРЕВО"; if (o.type === "rock") return "ДОБЫТЬ КАМЕНЬ"; if (o.type === "bush") return "СОБРАТЬ КУСТ"; if (o.type === "log") return "СОБРАТЬ МАТЕРИАЛЫ"; if (o.type === "wreck") return "ОБЫСКАТЬ ОБЛОМКИ"; if (o.type === "shrine") return "ИССЛЕДОВАТЬ МЕСТО"; if (o.type === "campfire") return "ОБОГРЕТЬСЯ"; return "ОСМОТРЕТЬ"; }
    updateHotbar() {
      const slots = ["axe", "pickaxe", "spear", "berries"];
      $("hotbar").innerHTML = slots.map((id, i) => `<div class="hot ${this.equipped === id ? "selected" : ""}" data-item="${id}" title="${ITEMS[id].name}"><small>${i + 1}</small><canvas width="64" height="64"></canvas><b>${id === "berries" ? this.inventory.berries : (this.inventory[id] || 0)}</b></div>`).join("");
      $("hotbar").querySelectorAll(".hot").forEach(el => { icon(el.querySelector("canvas"), el.dataset.item); el.onclick = () => this.useItem(el.dataset.item); });
    }
    updateInventory() {
      if (!game) return; const grid = $("inventory-grid"), ids = Object.keys(ITEMS).filter(id => (this.inventory[id] || 0) > 0);
      grid.innerHTML = ids.map(id => { const amount = this.inventory[id] || 0; return `<div class="item" data-item="${id}" title="${ITEMS[id].name}"><span>${ITEMS[id].short}</span><canvas width="64" height="64"></canvas><b>${amount}</b></div>`; }).join("") + Array.from({ length: Math.max(0, 15 - ids.length) }, () => '<div class="item empty" aria-label="Свободный слот"><span>ПУСТО</span></div>').join("");
      grid.querySelectorAll(".item[data-item]").forEach(el => { const id = el.dataset.item; icon(el.querySelector("canvas"), id); el.onclick = () => this.useItem(id); });
    }
    useItem(id) {
      const count = this.inventory[id] || 0; if (!count) { notify("Этого предмета пока нет.", "bad"); return; }
      if (id === "berries") { this.inventory.berries--; this.player.hunger = clamp(this.player.hunger + 24, 0, 100); this.player.health = clamp(this.player.health + 2, 0, 100); notify("Ты съел ягоды. Голод немного утих."); playSound(570, .13); this.renderHUD(); this.updateInventory(); return; }
      if (id === "bandage") { this.inventory.bandage--; this.player.health = clamp(this.player.health + 28, 0, 100); notify("Ты использовал повязку. Здоровье восстановлено."); playSound(570, .13); this.renderHUD(); this.updateInventory(); return; }
      if (id === "ration") { this.inventory.ration--; this.player.hunger = clamp(this.player.hunger + 48, 0, 100); notify("Ты съел походный паёк. Силы возвращаются."); playSound(570, .13); this.renderHUD(); this.updateInventory(); return; }
      if (id === "campfire" || id === "chest") { this.placing = id; this.interactCd = 0; closeScreens(); notify("Поставь предмет перед собой и нажми E. ESC отменяет."); this.renderHUD(); return; }
      if (["axe", "pickaxe", "spear", "torch"].includes(id)) { this.equipped = this.equipped === id ? null : id; notify(this.equipped ? "Выбрано: " + ITEMS[id].name + "." : "Предмет убран."); this.renderHUD(); this.updateInventory(); return; }
      notify("Этот материал используется для крафта.");
    }
    updateCrafting() {
      $("recipes").innerHTML = RECIPES.map(r => { const can = Object.entries(r.cost).every(([k, v]) => (this.inventory[k] || 0) >= v); return `<div class="recipe"><div class="pic"><canvas width="64" height="64"></canvas></div><div class="recipe-info"><strong>${r.label}</strong><small>${r.desc}<br>Нужно: ${Object.entries(r.cost).map(([k, v]) => `${v} ${ITEMS[k].short}`).join(" · ")}</small></div><button class="craft" data-craft="${r.id}" ${can ? "" : "disabled"}>${can ? "СОЗДАТЬ" : "НЕ ХВАТАЕТ"}</button></div>`; }).join("");
      $("recipes").querySelectorAll(".recipe").forEach((el, i) => icon(el.querySelector("canvas"), RECIPES[i].id));
      $("recipes").querySelectorAll("[data-craft]").forEach(b => b.onclick = () => this.craft(b.dataset.craft));
    }
    craft(id) {
      const r = RECIPES.find(x => x.id === id); if (!r) return; if (!Object.entries(r.cost).every(([k, v]) => (this.inventory[k] || 0) >= v)) { notify("Недостаточно материалов.", "bad"); return; }
      Object.entries(r.cost).forEach(([k, v]) => this.inventory[k] -= v); this.inventory[id] = (this.inventory[id] || 0) + 1; this.crafted++; notify("Создано: " + ITEMS[id].name + "."); playSound(490, .17, "triangle"); this.updateCrafting(); this.updateInventory(); this.renderHUD();
    }
    drawMinimap() {
      const c = $("minimap"), m = c.getContext("2d"), s = c.width;
      const sea = m.createLinearGradient(0, 0, s, s); sea.addColorStop(0, "#123c48"); sea.addColorStop(.52, "#1b5960"); sea.addColorStop(1, "#0c3442"); m.fillStyle = sea; m.fillRect(0, 0, s, s);
      m.save(); m.globalAlpha = .15; m.strokeStyle = "#b9e2d0"; m.lineWidth = 1;
      for (let i = 0; i < 7; i++) { const y = 12 + i * 32; m.beginPath(); m.moveTo(0, y); m.quadraticCurveTo(s * .45, y - 5, s, y + 2); m.stroke(); } m.restore();
      m.save(); m.translate(s / 2, s / 2); m.scale(s / (WORLD.rx * 2.35), s / (WORLD.ry * 2.35)); m.translate(-WORLD.cx, -WORLD.cy);
      m.save(); m.shadowColor = "#071c1d"; m.shadowBlur = 30; m.shadowOffsetY = 16; m.fillStyle = "#c8b17b"; m.beginPath(); this.traceIsland(m, 1); m.fill(); m.restore();
      m.fillStyle = "#ddce9d"; m.beginPath(); this.traceIsland(m, .955); m.fill();
      const land = m.createLinearGradient(WORLD.cx - WORLD.rx, WORLD.cy - WORLD.ry, WORLD.cx + WORLD.rx, WORLD.cy + WORLD.ry); land.addColorStop(0, "#83a96b"); land.addColorStop(.55, "#5d915e"); land.addColorStop(1, "#3d7454"); m.fillStyle = land; m.beginPath(); this.traceIsland(m, .91); m.fill();
      m.save(); m.beginPath(); this.traceIsland(m, .91); m.clip(); m.globalAlpha = .18; m.fillStyle = terrainPattern; m.fillRect(WORLD.cx - WORLD.rx, WORLD.cy - WORLD.ry, WORLD.rx * 2, WORLD.ry * 2); m.restore();
      m.save(); m.beginPath(); this.traceIsland(m, .91); m.clip();
      for (const o of this.mapObjects) {
        if (!o.alive || o.type === "grass" || o.type === "flower") continue;
        m.fillStyle = o.type === "rock" ? "#d8dcc2" : o.type === "wreck" ? "#e6a658" : o.type === "shrine" ? "#f0d887" : o.type === "bush" ? "#d9817e" : o.type === "log" ? "#c49b67" : "#284f3e";
        const r = o.type === "wreck" ? 27 : o.type === "shrine" ? 20 : 13; m.beginPath(); m.arc(o.x, o.y, r, 0, Math.PI * 2); m.fill();
      }
      this.placed.forEach(o => { m.fillStyle = o.type === "campfire" ? "#ffb34e" : "#d4a25a"; m.strokeStyle = "#fff1bd"; m.lineWidth = 5; m.beginPath(); m.arc(o.x, o.y, 21, 0, Math.PI * 2); m.fill(); m.stroke(); });
      m.fillStyle = "rgba(255,244,194,.3)"; m.beginPath(); m.arc(this.player.x, this.player.y, 52, 0, Math.PI * 2); m.fill();
      m.fillStyle = "#fff4c2"; m.strokeStyle = "#4a5038"; m.lineWidth = 6; m.beginPath(); m.arc(this.player.x, this.player.y, 25, 0, Math.PI * 2); m.fill(); m.stroke(); m.restore(); m.restore();
    }
    traceIsland(c, factor) { c.moveTo(WORLD.cx + WORLD.rx * factor, WORLD.cy); for (let i = 1; i <= 180; i++) { const a = i / 180 * Math.PI * 2, w = 1 + .045 * Math.sin(a * 5 + .6) + .027 * Math.sin(a * 9 - 1.1) + .018 * Math.cos(a * 13); c.lineTo(WORLD.cx + Math.cos(a) * WORLD.rx * factor * w, WORLD.cy + Math.sin(a) * WORLD.ry * factor * w); } c.closePath(); }
    die() { $("death-reason").textContent = this.player.hunger <= 0 ? "Голод лишил тебя сил. В следующий раз собери ягоды пораньше." : "Твои силы закончились."; showScreen("death"); }
    draw() {
      const w = innerWidth, h = innerHeight, c = ctx, viewW = w / CAMERA_ZOOM, viewH = h / CAMERA_ZOOM, cx = this.camera.x - viewW / 2, cy = this.camera.y - viewH / 2;
      c.clearRect(0, 0, w, h); c.fillStyle = "#0a3843"; c.fillRect(0, 0, w, h);
      this.drawOcean(c, w, h, cx, cy);
      c.save(); c.translate(w / 2 - this.camera.x * CAMERA_ZOOM, h / 2 - this.camera.y * CAMERA_ZOOM); c.scale(CAMERA_ZOOM, CAMERA_ZOOM); this.drawIsland(c, cx, cy, viewW, viewH);
      const drawables = [];
      for (const o of this.objects) if (o.alive && o.x > cx - 100 && o.x < cx + viewW + 100 && o.y > cy - 120 && o.y < cy + viewH + 120) drawables.push(o);
      this.placed.forEach(o => drawables.push(o));
      drawables.push({ type: "player", x: this.player.x, y: this.player.y, phase: this.walk, scale: 1.42 });
      drawables.sort((a, b) => a.y - b.y);
      for (const o of drawables) this.drawObject(c, o);
      if (this.placing) this.drawPlacement(c);
      this.drawParticles(c);
      c.restore();
      this.drawNight(w, h, cx, cy);
    }
    drawOcean(c, w, h, cx, cy) {
      const deep = c.createLinearGradient(0, 0, w, h); deep.addColorStop(0, "#092d3b"); deep.addColorStop(.48, "#0b4650"); deep.addColorStop(1, "#07323d"); c.fillStyle = deep; c.fillRect(0, 0, w, h);
      const light = c.createRadialGradient(w * .62, h * .44, 5, w * .62, h * .44, Math.max(w, h) * .8); light.addColorStop(0, "rgba(66,145,139,.19)"); light.addColorStop(1, "rgba(4,31,43,0)"); c.fillStyle = light; c.fillRect(0, 0, w, h);
      c.save(); c.globalAlpha = .16; c.lineWidth = 1;
      const time = this.elapsed * 7, step = 66;
      for (let y = -30; y < h + 70; y += step)for (let x = -30; x < w + 70; x += step) {
        const px = x + Math.sin(y * .013 + time) * 11, py = y + Math.cos(x * .012 + time * .8) * 7;
        c.strokeStyle = (Math.floor((x + y) / step) % 3 === 0) ? "#a9d8c8" : "#3f8588";
        c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(px + 13, py - 5, px + 30, py - 1); c.quadraticCurveTo(px + 42, py + 2, px + 50, py - 2); c.stroke();
      }
      c.restore();
    }
    drawIsland(c, cx, cy, w, h) {
      c.save(); c.globalAlpha = .44; c.strokeStyle = "#49a89c"; c.lineWidth = 48; c.beginPath(); this.traceIsland(c, 1.018); c.stroke(); c.restore();
      c.save(); c.shadowColor = "#001619"; c.shadowBlur = 32; c.shadowOffsetX = 4; c.shadowOffsetY = 14; c.fillStyle = "#bcaa7c"; c.beginPath(); this.traceIsland(c, 1); c.fill(); c.restore();
      const sand = c.createLinearGradient(WORLD.cx - 850, WORLD.cy - 650, WORLD.cx + 720, WORLD.cy + 750); sand.addColorStop(0, "#dfce9b"); sand.addColorStop(.48, "#cbb77f"); sand.addColorStop(1, "#a99060"); c.fillStyle = sand; c.beginPath(); this.traceIsland(c, .955); c.fill();
      c.save(); c.beginPath(); this.traceIsland(c, .955); c.clip();
      for (const d of beachDetails) {
        if (d.x < cx - 70 || d.x > cx + w + 70 || d.y < cy - 70 || d.y > cy + h + 70) continue;
        c.save(); c.translate(d.x, d.y); c.rotate(d.turn); c.globalAlpha = .16 + d.scale * .12;
        if (d.type < .36) { c.strokeStyle = "#fff1c0"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-8 * d.scale, 0); c.quadraticCurveTo(0, -2 * d.scale, 9 * d.scale, 0); c.stroke(); }
        else if (d.type < .73) { c.fillStyle = d.type < .56 ? "#8e805e" : "#f2e3b2"; c.beginPath(); c.ellipse(0, 0, 2.4 * d.scale, 1.3 * d.scale, 0, 0, Math.PI * 2); c.fill(); }
        else if (d.type < .9) { c.fillStyle = "#d8c49b"; c.beginPath(); c.moveTo(-3 * d.scale, 1 * d.scale); c.quadraticCurveTo(-3 * d.scale, -3 * d.scale, 0, -4 * d.scale); c.quadraticCurveTo(4 * d.scale, -3 * d.scale, 3 * d.scale, 1 * d.scale); c.closePath(); c.fill(); c.strokeStyle = "#f5e6bf"; c.lineWidth = .65; c.beginPath(); c.moveTo(0, -3 * d.scale); c.lineTo(-1 * d.scale, 0); c.moveTo(0, -3 * d.scale); c.lineTo(1 * d.scale, 0); c.stroke(); }
        else { c.strokeStyle = "#856744"; c.lineWidth = 1.3; c.lineCap = "round"; c.beginPath(); c.moveTo(-6 * d.scale, 2 * d.scale); c.quadraticCurveTo(0, -1 * d.scale, 7 * d.scale, -2 * d.scale); c.moveTo(-1 * d.scale, 0); c.lineTo(-4 * d.scale, -3 * d.scale); c.moveTo(3 * d.scale, -1 * d.scale); c.lineTo(5 * d.scale, 2 * d.scale); c.stroke(); }
        c.restore();
      }
      c.restore();
      c.fillStyle = "#578a59"; c.beginPath(); this.traceIsland(c, .91); c.fill();
      c.save(); c.beginPath(); this.traceIsland(c, .91); c.clip();
      const land = c.createLinearGradient(WORLD.cx - 750, WORLD.cy - 800, WORLD.cx + 720, WORLD.cy + 800); land.addColorStop(0, "#82a662"); land.addColorStop(.34, "#668d53"); land.addColorStop(.7, "#47794d"); land.addColorStop(1, "#315f47"); c.fillStyle = land; c.fillRect(WORLD.cx - WORLD.rx, WORLD.cy - WORLD.ry, WORLD.rx * 2, WORLD.ry * 2);
      c.save(); c.globalAlpha = .72; c.fillStyle = terrainPattern; c.fillRect(WORLD.cx - WORLD.rx, WORLD.cy - WORLD.ry, WORLD.rx * 2, WORLD.ry * 2); c.restore();
      this.drawBiomes(c, cx, cy, w, h);
      for (const p of terrainPatches) {
        if (p.x + p.r < cx || p.x - p.r > cx + w || p.y + p.r < cy || p.y - p.r > cy + h) continue;
        const colors = p.type < .35 ? ["rgba(22,59,39,.19)", "rgba(31,73,48,.08)"] : p.type < .68 ? ["rgba(181,183,96,.17)", "rgba(146,153,87,.07)"] : ["rgba(190,151,87,.16)", "rgba(158,137,87,.07)"];
        c.save(); c.translate(p.x, p.y); c.rotate(p.turn); const shade = c.createRadialGradient(0, 0, p.r * .06, 0, 0, p.r); shade.addColorStop(0, colors[0]); shade.addColorStop(.58, colors[1]); shade.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = shade; c.beginPath(); c.ellipse(0, 0, p.r, p.r * .55, 0, 0, Math.PI * 2); c.fill(); c.restore();
      }
      this.drawTrail(c);
      this.drawTerrainDetails(c, cx, cy, w, h);
      c.restore();
      c.save(); c.globalAlpha = .4; c.strokeStyle = "#eddda7"; c.lineWidth = 2; c.beginPath(); this.traceIsland(c, .957); c.stroke();
      c.globalAlpha = .31; c.strokeStyle = "#dce8b6"; c.lineWidth = 1.5; c.setLineDash([9, 13]); c.lineDashOffset = -this.elapsed * 4; c.beginPath(); this.traceIsland(c, .958); c.stroke(); c.setLineDash([]); c.restore();
    }
    drawBiomes(c, cx, cy, w, h) {
      for (const b of BIOMES) {
        if (b.x + b.rx < cx || b.x - b.rx > cx + w || b.y + b.ry < cy || b.y - b.ry > cy + h) continue;
        const tint = b.id === "jungle" ? ["rgba(18,55,37,.48)", "rgba(25,65,42,.27)"] : b.id === "meadow" ? ["rgba(198,190,103,.34)", "rgba(173,174,94,.18)"] : b.id === "marsh" ? ["rgba(54,130,119,.4)", "rgba(61,131,114,.2)"] : ["rgba(163,102,70,.38)", "rgba(145,99,69,.19)"];
        c.save(); c.translate(b.x, b.y); c.scale(b.rx, b.ry);
        const shade = c.createRadialGradient(0, 0, .08, 0, 0, 1); shade.addColorStop(0, tint[0]); shade.addColorStop(.68, tint[1]); shade.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = shade; c.beginPath(); c.ellipse(0, 0, 1, 1, 0, 0, Math.PI * 2); c.fill();
        if (b.id === "marsh") {
          c.fillStyle = "rgba(113,181,160,.17)";
          c.beginPath(); c.ellipse(-.18, .12, .32, .11, -.28, 0, Math.PI * 2); c.ellipse(.28, -.17, .24, .085, .2, 0, Math.PI * 2); c.fill();
          c.strokeStyle = "rgba(199,206,143,.42)"; c.lineWidth = .006; c.beginPath(); c.ellipse(-.18, .12, .32, .11, -.28, 0, Math.PI * 2); c.stroke();
        } else if (b.id === "highlands") {
          c.strokeStyle = "rgba(224,188,135,.28)"; c.lineWidth = .006;
          for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(-.06, -.06, .48 - i * .12, .28 - i * .07, -.25, 0, Math.PI * 2); c.stroke(); }
        }
        c.restore();
      }
    }
    drawTrail(c) {
      const paths = [
        [[WORLD.cx - 335, WORLD.cy + 34], [WORLD.cx - 210, WORLD.cy + 126], [WORLD.cx - 90, WORLD.cy + 95], [WORLD.cx + 5, WORLD.cy + 135], [WORLD.cx + 176, WORLD.cy + 48], [WORLD.cx + 325, WORLD.cy - 95], [WORLD.cx + 565, WORLD.cy - 370]],
        [[WORLD.cx - 90, WORLD.cy + 95], [WORLD.cx - 8, WORLD.cy - 30], [WORLD.cx + 110, WORLD.cy - 75], [WORLD.cx + 230, WORLD.cy - 170]]
      ];
      paths.forEach((p, index) => { c.save(); c.lineCap = "round"; c.lineJoin = "round"; c.beginPath(); c.moveTo(p[0][0], p[0][1]); c.bezierCurveTo(p[1][0], p[1][1], p[2][0], p[2][1], p[3][0], p[3][1]); if (p[4]) c.bezierCurveTo(p[4][0], p[4][1], p[5][0], p[5][1], p[6][0], p[6][1]); c.strokeStyle = "rgba(41,63,42,.12)"; c.lineWidth = index ? 14 : 20; c.stroke(); c.strokeStyle = "rgba(191,157,99,.16)"; c.lineWidth = index ? 7 : 11; c.stroke(); c.setLineDash([5, 12]); c.lineDashOffset = -this.elapsed * 1.6; c.strokeStyle = "rgba(218,187,127,.13)"; c.lineWidth = 1.4; c.stroke(); c.restore(); });
    }
    drawTerrainDetails(c, cx, cy, w, h) {
      for (const d of terrainDetails) {
        if (d.x < cx - 30 || d.x > cx + w + 30 || d.y < cy - 35 || d.y > cy + h + 35) continue;
        c.save(); c.translate(d.x, d.y); c.rotate(d.turn); c.scale(d.scale, d.scale);
        if (d.type < .4) {
          const shades = ["#b6c77d", "#a5ba72", "#78985f"], color = shades[Math.floor(d.turn * 10) % shades.length];
          c.strokeStyle = color; c.lineWidth = 1.2; c.lineCap = "round";
          for (let i = 0; i < 5; i++) { const x = (i - 2) * 2.6 + Math.sin(d.turn + i * 2.7), height = 4 + (i % 3) * 2 + Math.cos(d.turn + i) * 1.3; c.beginPath(); c.moveTo(x, 2); c.quadraticCurveTo(x - 2, -height * .48, x - 3, -height); c.stroke(); }
        } else if (d.type < .63) {
          c.fillStyle = "#3d704a"; c.beginPath(); c.ellipse(-2, 0, 3.8, 1.7, -.45, 0, Math.PI * 2); c.fill(); c.fillStyle = "#88a96b"; c.beginPath(); c.ellipse(2, -1.3, 3, 1.25, .4, 0, Math.PI * 2); c.fill(); c.strokeStyle = "#c0c986"; c.lineWidth = .6; c.beginPath(); c.moveTo(-4, 1); c.lineTo(4, -2); c.stroke();
        } else if (d.type < .74) {
          c.fillStyle = "#b89f70"; c.beginPath(); c.ellipse(0, 0, 2.3, 1.4, .2, 0, Math.PI * 2); c.fill(); c.fillStyle = "#d9c596"; c.beginPath(); c.arc(-.7, -.5, .65, 0, Math.PI * 2); c.fill();
        } else if (d.type < .81) {
          c.fillStyle = "#d5bd8b"; c.beginPath(); c.moveTo(-3, 1); c.quadraticCurveTo(-3, -3, 0, -4); c.quadraticCurveTo(4, -3, 3, 1); c.quadraticCurveTo(0, 3, -3, 1); c.fill(); c.strokeStyle = "#f0dfb8"; c.lineWidth = .65; c.beginPath(); c.moveTo(0, -3); c.lineTo(-1, -1); c.lineTo(0, 1); c.stroke();
        } else if (d.type < .89) {
          c.strokeStyle = "#765a3c"; c.lineWidth = 1.05; c.lineCap = "round"; c.beginPath(); c.moveTo(-5, 2); c.quadraticCurveTo(-1, -1, 5, -3); c.moveTo(-1, 0); c.lineTo(-3, -3); c.moveTo(2, -2); c.lineTo(4, 1); c.stroke(); c.strokeStyle = "rgba(201,165,112,.7)"; c.lineWidth = .55; c.beginPath(); c.moveTo(-4, 1); c.quadraticCurveTo(0, -1, 4, -3); c.stroke();
        } else {
          c.strokeStyle = "#93aa66"; c.lineWidth = 1; c.beginPath(); c.moveTo(0, 3); c.lineTo(0, -4); c.moveTo(0, 0); c.lineTo(-3, -2); c.moveTo(0, -1); c.lineTo(3, -3); c.stroke();
          c.fillStyle = d.type > .95 ? "#e9c987" : d.type > .92 ? "#d98d8a" : "#e7d598"; c.beginPath(); c.arc(0, -4, 1.8, 0, Math.PI * 2); c.arc(-3, -2, 1.35, 0, Math.PI * 2); c.arc(3, -3, 1.25, 0, Math.PI * 2); c.fill();
        }
        c.restore();
      }
    }
    drawGroundShadow(c, o) {
      const type = o.type;
      if (["grass", "flower"].includes(type)) return;
      const size = { palm: [28, 9], tree: [32, 11], rock: [23, 8], bush: [20, 7], log: [26, 7], wreck: [52, 13], shrine: [28, 9], campfire: [21, 7], chest: [22, 8] }[type] || [14, 6], rx = size[0], ry = size[1];
      c.save(); c.fillStyle = "rgba(18,35,27,.15)"; c.shadowColor = "rgba(9,24,20,.25)"; c.shadowBlur = 6; c.shadowOffsetX = 3; c.shadowOffsetY = 4;
      c.beginPath(); c.moveTo(-rx * .82, -ry * .1); c.bezierCurveTo(-rx * 1.05, -ry * .65, -rx * .55, -ry * 1.05, -rx * .12, -ry * .64); c.bezierCurveTo(rx * .14, -ry * 1.04, rx * 1.02, -ry * .68, rx * .83, -ry * .08); c.bezierCurveTo(rx * 1.08, ry * .38, rx * .46, ry * .91, rx * .08, ry * .62); c.bezierCurveTo(-rx * .38, ry * 1.02, -rx * .98, ry * .55, -rx * .82, -ry * .1); c.fill(); c.restore();
    }
    drawPalmFrond(c, length, color) {
      c.strokeStyle = color; c.lineCap = "round"; c.lineWidth = 3.1; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(length * .38, -length * .28, length, 0); c.stroke();
      for (let i = 1; i <= 7; i++) {
        const t = i / 8, x = length * t, y = -length * .28 * Math.sin(Math.PI * t), leaf = 24 * (1 - t * .32);
        for (const side of [-1, 1]) {
          c.fillStyle = side < 0 ? "#73a75c" : color; c.beginPath(); c.moveTo(x, y);
          c.quadraticCurveTo(x - leaf * .12, y + side * leaf * .36, x - leaf * .53, y + side * leaf * .72);
          c.quadraticCurveTo(x - leaf * .34, y + side * leaf * .18, x, y); c.closePath(); c.fill();
        }
      }
    }
    drawLeafCanopy(c, x, y, rx, ry, shade, light, phase) {
      c.save(); c.translate(x, y); c.rotate(phase);
      c.fillStyle = shade; c.beginPath(); c.moveTo(-rx, -ry * .08); c.bezierCurveTo(-rx * 1.13, -ry * .48, -rx * .72, -ry * 1.12, -rx * .28, -ry * .82); c.bezierCurveTo(-rx * .12, -ry * 1.18, rx * .34, -ry * 1.05, rx * .39, -ry * .72); c.bezierCurveTo(rx * .92, -ry * .9, rx * 1.12, -ry * .34, rx * .72, -ry * .12); c.bezierCurveTo(rx * 1.11, ry * .22, rx * .72, ry * .72, rx * .34, ry * .56); c.bezierCurveTo(rx * .02, ry * 1.03, -rx * .42, ry * .85, -rx * .48, ry * .49); c.bezierCurveTo(-rx * 1.02, ry * .48, -rx * 1.15, ry * .12, -rx, -ry * .08); c.fill();
      c.globalAlpha = .28; c.fillStyle = light; c.beginPath(); c.moveTo(-rx * .7, -ry * .17); c.quadraticCurveTo(-rx * .43, -ry * .73, rx * .02, -ry * .68); c.quadraticCurveTo(rx * .35, -ry * .73, rx * .49, -ry * .43); c.quadraticCurveTo(rx * .13, -ry * .52, -rx * .12, -ry * .28); c.closePath(); c.fill();
      c.strokeStyle = light; c.lineWidth = 1.25; c.globalAlpha = .75; c.lineCap = "round"; c.beginPath(); c.moveTo(-rx * .67, ry * .12); c.quadraticCurveTo(-rx * .1, -ry * .43, rx * .48, -ry * .26); c.moveTo(-rx * .31, ry * .38); c.quadraticCurveTo(rx * .05, -ry * .05, rx * .48, -ry * .02); c.moveTo(-rx * .08, -ry * .55); c.quadraticCurveTo(rx * .2, -ry * .16, rx * .34, ry * .26); c.stroke(); c.restore();
    }
    drawObject(c, o) {
      const x = o.x, y = o.y, scale = o.scale || 1, turn = ["rock", "bush", "log"].includes(o.type) ? (Number.isFinite(o.rotation) ? o.rotation : o.type === "log" ? -.25 : 0) : 0;
      c.save(); c.translate(x, y); c.scale(scale, scale);
      if (o.type === "player") { this.drawPlayer(c, o); c.restore(); return; }
      c.rotate(turn); this.drawGroundShadow(c, o);
      if (o.type === "palm") {
        c.fillStyle = "#745139"; c.beginPath(); c.moveTo(-9, 8); c.quadraticCurveTo(-2, -17, -2, -52); c.lineTo(7, -55); c.quadraticCurveTo(5, -18, 12, 8); c.closePath(); c.fill();
        c.strokeStyle = "#c18d59"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-2, -2); c.quadraticCurveTo(4, -24, 2, -48); c.stroke();
        c.strokeStyle = "#aa794e"; c.lineWidth = 1.2; for (let i = 0; i < 4; i++) { const yy = -8 - i * 10; c.beginPath(); c.moveTo(-5, yy); c.lineTo(8, yy - 2); c.stroke(); }
        c.save(); c.translate(2, -52); const sway = Math.sin(this.elapsed * .9 + o.phase) * .035;
        for (let i = 0; i < 7; i++) { c.save(); c.rotate(i * Math.PI * 2 / 7 + sway); this.drawPalmFrond(c, 42 + (i % 3) * 7, i % 2 ? "#39764b" : "#4b8a54"); c.restore(); }
        c.fillStyle = "#356c43"; c.beginPath(); c.arc(0, 0, 6, 0, Math.PI * 2); c.fill();
        [[-5, -3], [4, -2], [0, 5]].forEach(([cx, cy]) => { c.fillStyle = "#b8874c"; c.beginPath(); c.arc(cx, cy, 3.8, 0, Math.PI * 2); c.fill(); c.fillStyle = "#e0b46a"; c.beginPath(); c.arc(cx - 1, cy - 1, 1.4, 0, Math.PI * 2); c.fill(); }); c.restore();
      } else if (o.type === "tree") {
        c.fillStyle = "#684a35"; c.beginPath(); c.moveTo(-15, 8); c.lineTo(-8, -29); c.quadraticCurveTo(-5, -43, -17, -57); c.lineTo(-10, -60); c.lineTo(0, -45); c.lineTo(7, -66); c.lineTo(13, -63); c.lineTo(6, -41); c.quadraticCurveTo(4, -19, 15, 8); c.closePath(); c.fill();
        c.strokeStyle = "#a77a4e"; c.lineWidth = 2; c.beginPath(); c.moveTo(-7, 2); c.quadraticCurveTo(-1, -30, -4, -48); c.moveTo(8, -10); c.lineTo(1, -31); c.stroke();
        const clusters = [[-17, -52, 25, 18, "#386d48", "#78a366"], [7, -60, 27, 19, "#3d774a", "#86a96a"], [24, -45, 23, 17, "#326843", "#78a263"], [-8, -39, 29, 18, "#447e4d", "#91ae6e"]];
        clusters.forEach((v, i) => this.drawLeafCanopy(c, v[0], v[1], v[2], v[3], v[4], v[5], o.phase + i * .7));
      } else if (o.type === "rock") {
        const rockGrad = c.createLinearGradient(-18, -23, 18, 12); rockGrad.addColorStop(0, "#c0c5ae"); rockGrad.addColorStop(.38, "#87968a"); rockGrad.addColorStop(1, "#4e665f");
        c.fillStyle = rockGrad; c.beginPath(); c.moveTo(-23, 6); c.lineTo(-21, -7); c.lineTo(-14, -16); c.lineTo(-7, -22); c.lineTo(5, -25); c.lineTo(15, -20); c.lineTo(22, -12); c.lineTo(25, 1); c.lineTo(17, 9); c.lineTo(3, 12); c.lineTo(-13, 11); c.closePath(); c.fill();
        c.fillStyle = "#b5bea8"; c.beginPath(); c.moveTo(-21, -7); c.lineTo(-14, -16); c.lineTo(-7, -22); c.lineTo(1, -19); c.lineTo(-1, -9); c.lineTo(-12, -2); c.closePath(); c.fill();
        c.fillStyle = "#d8d5b9"; c.beginPath(); c.moveTo(-7, -22); c.lineTo(5, -25); c.lineTo(15, -20); c.lineTo(19, -13); c.lineTo(7, -9); c.lineTo(-1, -9); c.closePath(); c.fill();
        c.fillStyle = "#647a72"; c.beginPath(); c.moveTo(7, -9); c.lineTo(19, -13); c.lineTo(25, 1); c.lineTo(17, 9); c.lineTo(5, 5); c.closePath(); c.fill();
        c.fillStyle = "rgba(226,224,198,.65)"; c.beginPath(); c.moveTo(-19, -8); c.lineTo(-13, -15); c.lineTo(-9, -17); c.lineTo(-12, -9); c.closePath(); c.fill();
        c.strokeStyle = "rgba(54,70,65,.8)"; c.lineWidth = 1.15; c.lineCap = "round"; c.beginPath(); c.moveTo(-3, -18); c.lineTo(-1, -12); c.lineTo(-5, -7); c.lineTo(-3, -2); c.moveTo(13, -8); c.lineTo(10, -3); c.lineTo(13, 1); c.stroke();
        for (let i = 0; i < 9; i++) { const a = o.phase + i * 2.399, rr = 5 + (i % 3) * 3, px = Math.cos(a) * rr, py = Math.sin(a) * rr * .55 - 2; c.fillStyle = i % 3 === 0 ? "rgba(239,231,202,.62)" : "rgba(42,59,55,.38)"; c.beginPath(); c.ellipse(px, py, .7 + (i % 2) * .45, .45, 0, 0, Math.PI * 2); c.fill(); }
      } else if (o.type === "bush") {
        c.strokeStyle = "#456b43"; c.lineWidth = 2.4; c.lineCap = "round"; c.beginPath(); c.moveTo(0, 6); c.quadraticCurveTo(-7, -3, -9, -17); c.moveTo(0, 6); c.quadraticCurveTo(7, -5, 9, -20); c.moveTo(0, 6); c.quadraticCurveTo(-1, -3, 1, -25); c.moveTo(-2, 1); c.quadraticCurveTo(-12, -4, -20, -10); c.moveTo(2, 0); c.quadraticCurveTo(13, -4, 20, -10); c.stroke();
        const leaves = [[-12, -13, -.7], [-5, -20, .4], [4, -23, -.2], [12, -16, .6], [-18, -7, .2], [18, -8, -.4], [-1, -13, .5], [-10, -4, .8], [9, -7, -.6]];
        leaves.forEach((v, i) => { c.save(); c.translate(v[0], v[1]); c.rotate(v[2]); c.fillStyle = i % 3 === 0 ? "#719e59" : i % 2 ? "#4c8350" : "#659458"; c.beginPath(); c.moveTo(-9, 0); c.quadraticCurveTo(-6, -5, -1, -5); c.quadraticCurveTo(5, -7, 9, -1); c.quadraticCurveTo(5, 3, 0, 4); c.quadraticCurveTo(-5, 3, -9, 0); c.closePath(); c.fill(); c.strokeStyle = "#a9c77a"; c.lineWidth = .75; c.beginPath(); c.moveTo(-7, 0); c.quadraticCurveTo(0, -1, 7, -2); c.stroke(); c.strokeStyle = "rgba(218,234,160,.55)"; c.lineWidth = .65; c.beginPath(); c.moveTo(-3, -2); c.lineTo(-1, -3); c.moveTo(3, -1); c.lineTo(5, -2); c.stroke(); c.restore(); });
        for (let i = 0; i < 5; i++) { const bx = -10 + (i * 11) % 23, by = -11 + (i * 7) % 11; c.fillStyle = "#b84f5c"; c.beginPath(); c.arc(bx, by, 2.4, 0, Math.PI * 2); c.fill(); c.fillStyle = "#f09a91"; c.beginPath(); c.arc(bx - .7, by - .8, .75, 0, Math.PI * 2); c.fill(); }
      } else if (o.type === "grass" || o.type === "flower") {
        c.strokeStyle = "#79975a"; c.lineWidth = 1.6; c.lineCap = "round";
        for (let i = 0; i < 5; i++) { const bx = -4 + i * 2, tx = -10 + i * 5, height = 9 + (i % 3) * 3; c.beginPath(); c.moveTo(bx, 4); c.quadraticCurveTo(bx - 1, -height * .55, tx, -height); c.stroke(); }
        if (o.type === "flower") { const petal = o.phase > .5 ? "#f0d18a" : "#e89c98"; for (let i = 0; i < 5; i++) { c.fillStyle = petal; c.beginPath(); c.ellipse(Math.cos(i * 1.256) * 2, -11 + Math.sin(i * 1.256) * 2, 1.8, 1.2, i * 1.256, 0, Math.PI * 2); c.fill(); } c.fillStyle = "#e2bb62"; c.beginPath(); c.arc(0, -11, 1.5, 0, Math.PI * 2); c.fill(); }
      } else if (o.type === "log") {
        const bark = c.createLinearGradient(0, -8, 0, 9); bark.addColorStop(0, "#98704a"); bark.addColorStop(.28, "#80583a"); bark.addColorStop(.72, "#62452f"); bark.addColorStop(1, "#43372b");
        c.fillStyle = bark; c.beginPath(); c.moveTo(-24, -6); c.quadraticCurveTo(0, -10, 22, -6); c.lineTo(23, 5); c.quadraticCurveTo(0, 10, -23, 6); c.closePath(); c.fill(); c.strokeStyle = "#493829"; c.lineWidth = 1; c.stroke();
        c.strokeStyle = "rgba(48,34,25,.58)"; c.lineWidth = .85; c.lineCap = "round"; c.beginPath(); c.moveTo(-17, 2); c.quadraticCurveTo(-5, -1, 7, 1); c.moveTo(-12, 4); c.quadraticCurveTo(1, 2, 16, 3); c.moveTo(-18, -3); c.quadraticCurveTo(-7, -5, 3, -4); c.stroke();
        c.strokeStyle = "rgba(212,168,112,.45)"; c.lineWidth = .75; c.beginPath(); c.moveTo(-16, -5); c.quadraticCurveTo(-4, -7, 8, -5); c.moveTo(-6, -2); c.quadraticCurveTo(5, -3, 15, -2); c.stroke();
        c.fillStyle = "#4a3729"; c.beginPath(); c.ellipse(21, 0, 4.7, 6, 0, 0, Math.PI * 2); c.fill();
        const endgrain = c.createLinearGradient(18, -5, 24, 5); endgrain.addColorStop(0, "#d1ad79"); endgrain.addColorStop(.48, "#a77b4e"); endgrain.addColorStop(1, "#694a33");
        c.fillStyle = endgrain; c.beginPath(); c.ellipse(21, 0, 3.8, 5.1, 0, 0, Math.PI * 2); c.fill(); c.strokeStyle = "rgba(79,54,35,.75)"; c.lineWidth = .8; c.beginPath(); c.ellipse(21, 0, 2.1, 3.2, 0, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.ellipse(21, 0, 1, 1.7, 0, 0, Math.PI * 2); c.stroke();
        c.fillStyle = "#627e4a"; c.beginPath(); c.ellipse(-7, -5, 4.8, 1.6, -.18, 0, Math.PI * 2); c.ellipse(-3, -5.7, 3.4, 1.1, .12, 0, Math.PI * 2); c.fill();
      } else if (o.type === "wreck") {
        c.rotate(-.12); c.fillStyle = "#654832"; c.beginPath(); c.moveTo(-55, 3); c.lineTo(-43, -14); c.lineTo(27, -18); c.lineTo(52, -5); c.lineTo(44, 13); c.lineTo(-45, 16); c.closePath(); c.fill();
        c.strokeStyle = "#bc9565"; c.lineWidth = 4; c.lineCap = "round"; c.beginPath(); c.moveTo(-37, -10); c.lineTo(31, 8); c.moveTo(-15, -15); c.lineTo(10, 12); c.moveTo(41, -10); c.lineTo(-24, 12); c.stroke();
        c.strokeStyle = "#d0ae7d"; c.lineWidth = 2; c.beginPath(); c.moveTo(-5, -49); c.lineTo(-4, -11); c.moveTo(-3, -46); c.lineTo(24, -28); c.lineTo(-3, -29); c.stroke();
      } else if (o.type === "shrine") {
        c.fillStyle = "#787e68"; c.beginPath(); c.moveTo(-25, 7); c.lineTo(-21, -3); c.lineTo(19, -3); c.lineTo(25, 7); c.closePath(); c.fill();
        c.fillStyle = "#aaa77e"; c.beginPath(); c.moveTo(-18, -4); c.lineTo(-14, -16); c.lineTo(14, -16); c.lineTo(19, -4); c.closePath(); c.fill();
        c.strokeStyle = "#d1c79a"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-13, -12); c.lineTo(12, -12); c.moveTo(-9, -2); c.lineTo(-9, 3); c.moveTo(9, -2); c.lineTo(9, 3); c.stroke();
        c.globalAlpha = .4 + .2 * Math.sin(this.elapsed * 2.4); c.fillStyle = "#eff0b3"; c.beginPath(); c.arc(0, -21, 10, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1; c.fillStyle = "#ddd59a"; c.beginPath(); c.arc(0, -21, 4, 0, Math.PI * 2); c.fill();
      } else if (o.type === "campfire") {
        c.strokeStyle = "#795538"; c.lineWidth = 5; c.lineCap = "round"; c.beginPath(); c.moveTo(-15, 6); c.lineTo(16, -5); c.moveTo(-14, -5); c.lineTo(15, 7); c.stroke();
        const flicker = .86 + Math.sin(this.elapsed * 14 + o.phase) * .14; c.save(); c.translate(0, -2); c.scale(1, flicker); c.fillStyle = "#f18c42"; c.beginPath(); c.moveTo(0, 7); c.bezierCurveTo(-16, -4, -4, -14, -2, -29); c.bezierCurveTo(12, -17, 17, -7, 0, 7); c.fill(); c.fillStyle = "#ffe293"; c.beginPath(); c.moveTo(0, 5); c.quadraticCurveTo(-7, -5, 1, -18); c.quadraticCurveTo(10, -6, 0, 5); c.fill(); c.restore();
      } else if (o.type === "chest") {
        c.fillStyle = "#67452f"; c.beginPath(); c.moveTo(-21, 1); c.lineTo(-21, -9); c.quadraticCurveTo(-19, -17, 0, -17); c.quadraticCurveTo(19, -17, 21, -9); c.lineTo(21, 1); c.closePath(); c.fill();
        c.fillStyle = "#b77940"; c.fillRect(-21, -3, 42, 17); c.strokeStyle = "#e0b874"; c.lineWidth = 1.5; c.strokeRect(-21, -3, 42, 17); c.fillStyle = "#e4c078"; c.fillRect(-3, -4, 6, 9); c.strokeStyle = "#5c4935"; c.beginPath(); c.arc(0, 0, 1.4, 0, Math.PI * 2); c.stroke();
      }
      c.restore();
    }
    drawPlayer(c, o) {
      const moving = this.moving && !screens.some(s => !$(s).classList.contains("hidden")), gait = moving ? Math.sin(this.walk) : 0, bob = moving ? Math.abs(gait) * 1.2 : 0, step = gait * 3.1;
      c.save(); c.fillStyle = "rgba(13,27,24,.3)"; c.shadowColor = "rgba(5,17,15,.32)"; c.shadowBlur = 7; c.shadowOffsetX = 3; c.shadowOffsetY = 4; c.beginPath(); c.ellipse(0, 7, 12, 5, 0, 0, Math.PI * 2); c.fill(); c.restore();
      c.save(); c.translate(0, bob); c.lineJoin = "round"; c.lineCap = "round";
      c.strokeStyle = "#182a27"; c.lineWidth = 6; c.beginPath(); c.moveTo(-3, 6); c.lineTo(-4 + step * .45, 11); c.lineTo(-4 + step, 16); c.moveTo(3, 6); c.lineTo(4 - step * .45, 11); c.lineTo(4 - step, 16); c.stroke();
      c.strokeStyle = "#445b51"; c.lineWidth = 3.5; c.beginPath(); c.moveTo(-3, 7); c.lineTo(-4 + step * .45, 11); c.lineTo(-4 + step, 15); c.moveTo(3, 7); c.lineTo(4 - step * .45, 11); c.lineTo(4 - step, 15); c.stroke();
      c.fillStyle = "#493b30"; c.beginPath(); c.roundRect(-8 + step, 14, 7, 4, 2); c.roundRect(1 - step, 14, 7, 4, 2); c.fill(); c.strokeStyle = "#202d29"; c.lineWidth = 1.1; c.stroke();
      c.fillStyle = "#765536"; c.beginPath(); c.roundRect(-9, -10, 18, 14, 4); c.fill(); c.strokeStyle = "#302e25"; c.lineWidth = 1.4; c.stroke();
      c.fillStyle = "#a27a4d"; c.fillRect(-6, -7, 12, 8); c.strokeStyle = "#d4ae72"; c.lineWidth = 1; c.beginPath(); c.moveTo(-3, -6); c.lineTo(-3, -1); c.moveTo(3, -6); c.lineTo(3, -1); c.stroke();
      c.strokeStyle = "#1c2c29"; c.lineWidth = 6; c.beginPath(); c.moveTo(-7, -7); c.lineTo(-10, -2 + step); c.moveTo(7, -7); c.lineTo(10, -2 - step); c.stroke();
      c.strokeStyle = "#c49869"; c.lineWidth = 3.4; c.beginPath(); c.moveTo(-7, -7); c.lineTo(-10, -2 + step); c.moveTo(7, -7); c.lineTo(10, -2 - step); c.stroke();
      c.fillStyle = "#c99d70"; c.beginPath(); c.arc(-10, -1 + step, 2.1, 0, Math.PI * 2); c.arc(10, -1 - step, 2.1, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#314a42"; c.beginPath(); c.roundRect(-8, -11, 16, 17, 5); c.fill(); c.strokeStyle = "#192d2a"; c.lineWidth = 1.5; c.stroke();
      c.fillStyle = "#597266"; c.beginPath(); c.moveTo(-6, -8); c.lineTo(-3, -10); c.lineTo(0, -8); c.lineTo(3, -10); c.lineTo(6, -8); c.lineTo(6, -1); c.lineTo(0, 2); c.lineTo(-6, -1); c.closePath(); c.fill(); c.strokeStyle = "#253933"; c.lineWidth = 1; c.stroke();
      c.strokeStyle = "#d0b38b"; c.lineWidth = 1; c.beginPath(); c.moveTo(-3, -8); c.lineTo(0, -5); c.lineTo(3, -8); c.moveTo(0, -5); c.lineTo(0, 1); c.stroke();
      c.fillStyle = "#c99d70"; c.beginPath(); c.roundRect(-3, -13, 6, 5, 2); c.fill();
      c.fillStyle = "#c99d70"; c.beginPath(); c.ellipse(0, -19, 5.2, 6.2, 0, 0, Math.PI * 2); c.fill(); c.strokeStyle = "#744f37"; c.lineWidth = 1; c.stroke();
      c.fillStyle = "#594633"; c.beginPath(); c.moveTo(-5, -20); c.quadraticCurveTo(-8, -28, 0, -27); c.quadraticCurveTo(8, -26, 5, -19); c.lineTo(3, -21); c.lineTo(-3, -21); c.closePath(); c.fill(); c.strokeStyle = "#322c25"; c.lineWidth = 1; c.stroke();
      c.fillStyle = "#513e31"; c.beginPath(); c.ellipse(0, -22, 5.4, 2.6, 0, Math.PI, Math.PI * 2); c.fill();
      c.fillStyle = "#26342e"; c.beginPath(); c.arc(-2, -18, 0.75, 0, Math.PI * 2); c.arc(2, -18, 0.75, 0, Math.PI * 2); c.fill(); c.strokeStyle = "#956b50"; c.lineWidth = .9; c.beginPath(); c.moveTo(-1, -15); c.lineTo(1, -15); c.stroke();
      c.restore();
    }
    drawPlacement(c) {
      const aim = Number.isFinite(this.player.facing) ? this.player.facing : -Math.PI / 2, x = this.player.x + Math.cos(aim) * 62, y = this.player.y + Math.sin(aim) * 62, valid = onIsland(x, y, .06) && !this.blocked(x, y, this.placing === "campfire" ? 22 : 25);
      c.save(); c.globalAlpha = .58; c.translate(x, y); c.fillStyle = valid ? "#a6efb0" : "#ff7770"; c.beginPath(); c.arc(0, 0, 23, 0, 7); c.fill(); c.scale(.7, .7); this.drawObject(c, { type: this.placing, x: 0, y: 0, phase: 0 }); c.restore();
    }
    drawParticles(c) { for (const p of this.particles) { c.globalAlpha = clamp(p.life / p.max, 0, 1); c.fillStyle = p.color; c.beginPath(); c.arc(p.x, p.y, p.size, 0, 7); c.fill(); } c.globalAlpha = 1; }
    drawFireReflections(w, h, fire, night) {
      const radius = 260;
      for (const o of this.objects) {
        if (!o.alive || o.type === "grass" || o.type === "flower") continue;
        const dx = fire.x - o.x, dy = fire.y - o.y, distance = Math.hypot(dx, dy); if (distance > radius || distance < 1) continue;
        const power = Math.pow(clamp(1 - distance / radius, 0, 1), .7), x = w / 2 + (o.x - this.camera.x) * CAMERA_ZOOM, y = h / 2 + (o.y - this.camera.y) * CAMERA_ZOOM;
        if (x < -50 || x > w + 50 || y < -90 || y > h + 50) continue;
        const ux = dx / distance, uy = dy / distance, angle = Math.atan2(dy, dx);
        ctx.save(); ctx.globalCompositeOperation = "screen"; ctx.globalAlpha = night * power * .68; ctx.fillStyle = "#ffb45e"; ctx.strokeStyle = "#ffd08a"; ctx.lineCap = "round";
        const sheen = (ox, oy, rx, ry) => { ctx.save(); ctx.translate(x + ux * ox, y + oy + uy * ox * .45); ctx.rotate(angle); ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); };
        if (o.type === "rock") { sheen(9, -5, 11, 3); ctx.save(); ctx.translate(x + ux * 9, y - 5 + uy * 4); ctx.rotate(angle); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-5, -2); ctx.lineTo(5, -3); ctx.stroke(); ctx.restore(); }
        else if (o.type === "bush") { sheen(6, -13, 9, 2.6); ctx.save(); ctx.translate(x + ux * 6, y - 14 + uy * 3); ctx.rotate(angle); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-4, 0); ctx.quadraticCurveTo(1, -3, 6, -1); ctx.stroke(); ctx.restore(); }
        else if (o.type === "tree") { sheen(12, -46, 15, 3.8); ctx.save(); ctx.translate(x + ux * 12, y - 47 + uy * 5); ctx.rotate(angle); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-7, 0); ctx.quadraticCurveTo(1, -3, 8, 0); ctx.stroke(); ctx.restore(); }
        else if (o.type === "palm") { ctx.save(); ctx.translate(x + ux * 12, y - 50 + uy * 5); ctx.rotate(angle); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-10, 1); ctx.quadraticCurveTo(0, -3, 10, 0); ctx.moveTo(-6, 4); ctx.quadraticCurveTo(3, 1, 11, 3); ctx.stroke(); ctx.restore(); }
        else if (o.type === "log") { ctx.save(); ctx.translate(x + ux * 8, y + uy * 3); ctx.rotate(angle); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-8, -2); ctx.quadraticCurveTo(3, -5, 13, -1); ctx.stroke(); ctx.restore(); }
        else if (o.type === "chest") { ctx.save(); ctx.translate(x + ux * 8, y - 13 + uy * 3); ctx.rotate(angle); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-8, 0); ctx.quadraticCurveTo(1, -4, 9, 0); ctx.stroke(); ctx.restore(); }
        else if (o.type === "shrine") sheen(5, -19, 9, 2.6);
        ctx.restore();
      }
    }
    drawNight(w, h, cx, cy) {
      const t = this.time, night = clamp((-Math.sin(t * Math.PI * 2) - .12) / .88, 0, 1); if (night > .01) {
        ctx.fillStyle = `rgba(5,13,35,${night * .57})`; ctx.fillRect(0, 0, w, h);
        ctx.save(); ctx.globalCompositeOperation = "lighter";
        const px = w / 2 + (this.player.x - this.camera.x) * CAMERA_ZOOM, py = h / 2 + (this.player.y - this.camera.y) * CAMERA_ZOOM, playerRadius = this.equipped === "torch" ? 245 : 150, playerGlow = ctx.createRadialGradient(px, py, 4, px, py, playerRadius * CAMERA_ZOOM); playerGlow.addColorStop(0, `rgba(255,209,139,${night * (this.equipped === "torch" ? .42 : .27)})`); playerGlow.addColorStop(.4, `rgba(255,193,115,${night * (this.equipped === "torch" ? .2 : .12)})`); playerGlow.addColorStop(1, "rgba(255,193,115,0)"); ctx.fillStyle = playerGlow; ctx.beginPath(); ctx.arc(px, py, playerRadius * CAMERA_ZOOM, 0, 7); ctx.fill();
        this.placed.filter(o => o.type === "campfire").forEach(o => { const x = w / 2 + (o.x - this.camera.x) * CAMERA_ZOOM, y = h / 2 + (o.y - this.camera.y) * CAMERA_ZOOM, radius = 220 * CAMERA_ZOOM, g = ctx.createRadialGradient(x, y, 3, x, y, radius); g.addColorStop(0, `rgba(255,175,76,${night * .57})`); g.addColorStop(.35, `rgba(255,147,58,${night * .22})`); g.addColorStop(1, "rgba(255,147,58,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, radius, 0, 7); ctx.fill(); });
        ctx.restore();
        this.placed.filter(o => o.type === "campfire").forEach(o => this.drawFireReflections(w, h, o, night));
      }
    }
  }
  function drawMenu() {
    const w = innerWidth, h = innerHeight, c = menuCtx; c.clearRect(0, 0, w, h); const t = menuTick;
    const sea = c.createLinearGradient(0, 0, w, h); sea.addColorStop(0, "#092a37"); sea.addColorStop(.52, "#15515b"); sea.addColorStop(1, "#092f40"); c.fillStyle = sea; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 25; i++) { const y = (i * 73 + t * 7) % h; c.globalAlpha = .13 + (i % 3) * .035; c.strokeStyle = i % 2 ? "#9acbb9" : "#d4d7ad"; c.lineWidth = i % 4 === 0 ? 2 : 1; c.beginPath(); c.moveTo(w * .38 + (i % 5) * 61, y); c.bezierCurveTo(w * .57, y - 9, w * .77, y + 7, w + 12, y + Math.sin(t + i) * 5); c.stroke(); } c.globalAlpha = 1;
    const cx = w * .72, cy = h * .59, rx = Math.min(w * .32, 390), ry = Math.min(h * .37, 275);
    const coast = (factor) => { c.beginPath(); for (let i = 0; i <= 96; i++) { const a = i / 96 * Math.PI * 2, n = 1 + .035 * Math.sin(a * 5 + .6) + .02 * Math.sin(a * 9 - 1.1) + .012 * Math.cos(a * 13), x = cx + Math.cos(a) * rx * factor * n, y = cy + Math.sin(a) * ry * factor * n; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.closePath(); };
    c.save(); c.shadowColor = "#001c22"; c.shadowBlur = 40; c.shadowOffsetY = 17; c.fillStyle = "#c6a86e"; coast(1.13); c.fill(); c.restore();
    c.fillStyle = "#e0c98e"; coast(1.075); c.fill();
    c.save(); c.strokeStyle = "#d8e6c0"; c.globalAlpha = .62; c.lineWidth = 3; c.setLineDash([11, 9]); c.lineDashOffset = -t * 13; coast(1.045); c.stroke(); c.restore();
    const land = c.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry); land.addColorStop(0, "#9ab875"); land.addColorStop(.43, "#6e9a61"); land.addColorStop(1, "#397451"); c.fillStyle = land; coast(.99); c.fill();
    c.save(); coast(.99); c.clip();
    for (let i = 0; i < 120; i++) { const a = i * 2.399, r = .12 + (i % 13) / 17, x = cx + Math.cos(a) * rx * r, y = cy + Math.sin(a * 1.37) * ry * r, s = 1 + (i % 4) * .6; c.fillStyle = i % 4 === 0 ? "#d6ce91" : "#385f43"; c.globalAlpha = .18 + (i % 4) * .04; c.beginPath(); c.ellipse(x, y, s * 2, s, .3, 0, 7); c.fill(); }
    c.globalAlpha = 1;
    c.strokeStyle = "rgba(210,179,119,.34)"; c.lineWidth = Math.max(2, rx * .018); c.lineCap = "round"; c.beginPath(); c.moveTo(cx - rx * .63, cy + ry * .47); c.quadraticCurveTo(cx - rx * .05, cy + ry * .21, cx + rx * .12, cy + ry * .35); c.quadraticCurveTo(cx + rx * .33, cy + ry * .47, cx + rx * .53, cy + ry * .05); c.stroke();
    c.restore();
    const palm = (x, y, s, phase) => { const sway = Math.sin(t * 1.3 + phase) * .07; c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = "#193c32"; c.beginPath(); c.ellipse(4, 4, 19, 7, .2, 0, 7); c.fill(); c.strokeStyle = "#75533a"; c.lineWidth = 8; c.lineCap = "round"; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-3, -25, 2, -54); c.stroke(); c.strokeStyle = "#bd9561"; c.lineWidth = 2; c.beginPath(); c.moveTo(-1, -18); c.lineTo(1, -49); c.stroke(); c.translate(2, -53); for (let i = 0; i < 7; i++) { const a = i * Math.PI * 2 / 7 + sway; c.save(); c.rotate(a); c.strokeStyle = i % 2 ? "#39764b" : "#4f8d54"; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(16, -9, 34, 2); c.stroke(); for (let k = 1; k <= 5; k++) { const q = k / 6, px = 34 * q, py = -9 * Math.sin(q * Math.PI); c.fillStyle = k % 2 ? "#5b9955" : "#77a85c"; c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(px - 3, py + 5, px - 9, py + 11); c.quadraticCurveTo(px - 5, py + 2, px, py); c.quadraticCurveTo(px + 3, py + 5, px + 9, py + 10); c.quadraticCurveTo(px + 5, py + 1, px, py); c.fill(); } c.restore(); } c.fillStyle = "#417449"; c.beginPath(); c.arc(0, 0, 6, 0, 7); c.fill(); c.restore(); };
    const trees = [[-.48, -.23, .9], [-.17, -.37, .72], [.34, -.3, 1.02], [.49, .02, .78], [-.31, .2, .9], [.16, .16, 1.08], [-.62, .28, .7]];
    trees.forEach((v, i) => { if (i % 3 === 0) { palm(cx + rx * v[0], cy + ry * v[1], v[2], i); } else { const x = cx + rx * v[0], y = cy + ry * v[1], s = v[2]; c.fillStyle = "#244c37"; c.beginPath(); c.ellipse(x + 3, y + 5, 22 * s, 8 * s, .2, 0, 7); c.fill(); c.fillStyle = "#76533a"; c.beginPath(); c.moveTo(x - 7 * s, y + 3); c.lineTo(x - 4 * s, y - 27 * s); c.lineTo(x + 5 * s, y - 30 * s); c.lineTo(x + 10 * s, y + 4); c.fill();[[-10, -31], [7, -37], [21, -27], [-1, -20]].forEach((q, j) => { c.fillStyle = ["#356c48", "#47804d", "#3b7547", "#5b8c54"][j]; c.beginPath(); c.ellipse(x + q[0] * s, y + q[1] * s, 17 * s, 12 * s, q[0] * .02, 0, 7); c.fill(); c.strokeStyle = "rgba(176,199,124,.6)"; c.lineWidth = 1; c.beginPath(); c.moveTo(x + q[0] * s - 7 * s, y + q[1] * s); c.quadraticCurveTo(x + q[0] * s, y + (q[1] - 3) * s, x + (q[0] + 7) * s, y + (q[1] + 1) * s); c.stroke(); }); } });
    const shoreLog = (x, y, a) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = "#493a2d"; c.beginPath(); c.roundRect(-26, -6, 52, 12, 5); c.fill(); c.strokeStyle = "#bd9361"; c.lineWidth = 2; c.beginPath(); c.moveTo(-19, -1); c.lineTo(13, 2); c.stroke(); c.restore(); };
    shoreLog(cx - rx * .69, cy + ry * .55, -.4); shoreLog(cx + rx * .52, cy - ry * .63, .5);
    for (let i = 0; i < 7; i++) { const x = cx - rx * .32 + i * rx * .12, y = cy + ry * .55 + Math.sin(i * 2.1) * 9; c.fillStyle = i % 2 ? "#efb1a0" : "#ecd995"; c.beginPath(); c.arc(x, y, 2.4, 0, 7); c.fill(); c.fillStyle = "#e56d7e"; c.beginPath(); c.arc(x - 3, y - 2, 1.5, 0, 7); c.arc(x + 3, y - 2, 1.5, 0, 7); c.fill(); }
    const trailX = cx + rx * .2, trailY = cy + ry * .05, fireY = trailY + ry * .18;
    c.fillStyle = "#172b28"; c.beginPath(); c.ellipse(trailX, fireY + 7, 27, 8, -.25, 0, 7); c.fill(); c.strokeStyle = "#725136"; c.lineWidth = 7; c.lineCap = "round"; c.beginPath(); c.moveTo(trailX - 20, fireY + 2); c.lineTo(trailX + 20, fireY - 2); c.moveTo(trailX - 18, fireY - 3); c.lineTo(trailX + 17, fireY + 5); c.stroke();
    const flame = .92 + Math.sin(t * 10) * .08, glow = c.createRadialGradient(trailX, fireY, 1, trailX, fireY, rx * .3); glow.addColorStop(0, "#ffbb5970"); glow.addColorStop(1, "#ffbb5900"); c.fillStyle = glow; c.fillRect(trailX - rx * .3, fireY - rx * .3, rx * .6, rx * .6);
    c.save(); c.translate(trailX, fireY); c.scale(1, flame); c.fillStyle = "#f58b3e"; c.beginPath(); c.moveTo(0, 8); c.quadraticCurveTo(-20, -8, -2, -29); c.quadraticCurveTo(4, -17, 9, -14); c.quadraticCurveTo(19, 1, 0, 8); c.fill(); c.fillStyle = "#ffe293"; c.beginPath(); c.moveTo(0, 5); c.quadraticCurveTo(-7, -6, 2, -18); c.quadraticCurveTo(10, -6, 0, 5); c.fill(); c.restore();
    const walker = cx - rx * .12 + Math.sin(t * .65) * rx * .035, walk = Math.sin(t * 8), walkBob = Math.abs(walk) * 1.5;
    c.fillStyle = "rgba(16,35,29,.45)"; c.beginPath(); c.ellipse(walker, trailY + 15, 11, 4, 0, 0, 7); c.fill();
    c.save(); c.translate(walker, trailY + walkBob); c.lineCap = "round"; c.strokeStyle = "#26352f"; c.lineWidth = 5; c.beginPath(); c.moveTo(-3, 4); c.lineTo(-4 + walk * 3, 13); c.moveTo(3, 4); c.lineTo(4 - walk * 3, 13); c.stroke(); c.strokeStyle = "#c39868"; c.lineWidth = 2; c.beginPath(); c.moveTo(-4, 5); c.lineTo(-4 + walk * 3, 12); c.moveTo(4, 5); c.lineTo(4 - walk * 3, 12); c.stroke(); c.fillStyle = "#426052"; c.beginPath(); c.roundRect(-7, -8, 14, 15, 4); c.fill(); c.strokeStyle = "#1d302b"; c.lineWidth = 1.5; c.stroke(); c.fillStyle = "#c99d70"; c.beginPath(); c.arc(0, -14, 4.7, 0, 7); c.fill(); c.fillStyle = "#594633"; c.beginPath(); c.ellipse(0, -17, 5, 2.7, 0, Math.PI, 7); c.fill(); c.restore();
    const shade = c.createLinearGradient(0, 0, w, 0); shade.addColorStop(0, "rgba(3,16,21,.78)"); shade.addColorStop(.46, "rgba(3,16,21,.32)"); shade.addColorStop(.76, "rgba(3,16,21,0)"); c.fillStyle = shade; c.fillRect(0, 0, w, h);
    const vignette = c.createRadialGradient(w * .62, h * .48, h * .12, w * .62, h * .48, h * .78); vignette.addColorStop(0, "rgba(0,0,0,0)"); vignette.addColorStop(1, "rgba(0,15,20,.36)"); c.fillStyle = vignette; c.fillRect(0, 0, w, h);
    if (menuCanvas.style.display !== "none") requestAnimationFrame(() => { menuTick += .016; drawMenu(); });
  }
  function openPanel(id) { if (!game) return; game.placing = null; if (id === "inventory") game.updateInventory(); if (id === "crafting") game.updateCrafting(); showScreen(id); }
  $("new-game").onclick = () => { let existing = false; try { existing = !!localStorage.getItem(SAVE_KEY); } catch (e) { notify("Браузер ограничил доступ к сохранениям.", "bad"); } if (existing && !confirm("Начать новую игру? Текущее сохранение будет заменено.")) return; freshGame(); };
  $("continue-game").onclick = () => loadGame();
  $("settings-open").onclick = () => { settingsReturn = "menu"; showScreen("settings"); }; $("how-open").onclick = () => showScreen("howto");
  $("resume").onclick = () => closeScreens(); $("save").onclick = () => saveGame(false);
  $("open-pause").onclick = () => showScreen("pause"); $("open-inv").onclick = () => openPanel("inventory"); $("open-craft").onclick = () => openPanel("crafting");
  $("pause-settings").onclick = () => { settingsReturn = "pause"; showScreen("settings"); };
  $("to-menu").onclick = () => { saveGame(true); $("hud").style.display = "none"; game = null; menuCanvas.style.display = "block"; drawMenu(); showScreen("menu"); };
  $("retry").onclick = () => { freshGame(); }; $("death-menu").onclick = () => { $("hud").style.display = "none"; game = null; menuCanvas.style.display = "block"; drawMenu(); showScreen("menu"); };
  $("fullscreen").onclick = () => { if (!document.fullscreenElement) { document.documentElement.requestFullscreen?.().catch(() => notify("Полный экран недоступен.", "bad")); } else document.exitFullscreen?.(); };
  document.querySelectorAll("[data-close]").forEach(b => b.onclick = () => { if (b.dataset.close === "settings") showScreen(settingsReturn); else if (b.dataset.close === "howto") showScreen("menu"); else closeScreens(); });
  $("volume").oninput = e => { volume = Number(e.target.value) / 100; saveSettings(); };
  $("sound-toggle").onchange = e => { soundOn = e.target.checked; saveSettings(); };
  function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify({ volume, soundOn })); } catch (e) { } }
  try { const settings = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}"); if (Number.isFinite(settings.volume)) volume = clamp(settings.volume, 0, 1); if (typeof settings.soundOn === "boolean") soundOn = settings.soundOn; $("volume").value = Math.round(volume * 100); $("sound-toggle").checked = soundOn; } catch (e) { }
  function refreshContinue() { let available = false; try { available = !!localStorage.getItem(SAVE_KEY); } catch (e) { } $("continue-game").disabled = !available; }
  refreshContinue();
  window.addEventListener("keydown", e => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Tab"].includes(e.code)) e.preventDefault();
    keys[e.code] = true;
    if (e.repeat) return;
    if (e.code === "Escape") {
      if (game && game.placing) { game.placing = null; game.renderHUD(); notify("Размещение отменено."); }
      else if (!$("inventory").classList.contains("hidden") || !$("crafting").classList.contains("hidden")) closeScreens();
      else if (!$("pause").classList.contains("hidden")) closeScreens();
      else if (game && !$("death").classList.contains("hidden")) return;
      else if (game) showScreen("pause"); else if (!$("settings").classList.contains("hidden") || !$("howto").classList.contains("hidden")) showScreen("menu");
    }
    if ((e.code === "Tab" || e.code === "KeyI") && game && $("death").classList.contains("hidden")) {
      if (!$("inventory").classList.contains("hidden")) closeScreens();
      else if (e.code === "Tab" && !$("crafting").classList.contains("hidden")) openPanel("inventory");
      else if (!screens.some(s => !$(s).classList.contains("hidden"))) openPanel("inventory");
      return;
    }
    if (!game || screens.some(s => !$(s).classList.contains("hidden"))) return;
    if (e.code === "KeyE") game.interact();
    if (e.code === "KeyC") openPanel("crafting");
    if (e.code === "Digit1") game.useItem("axe"); if (e.code === "Digit2") game.useItem("pickaxe"); if (e.code === "Digit3") game.useItem("spear"); if (e.code === "Digit4") game.useItem("berries");
  });
  window.addEventListener("keyup", e => { keys[e.code] = false; });
  window.addEventListener("blur", () => { keys = Object.create(null); if (game) saveGame(true); });
  document.addEventListener("visibilitychange", () => { if (document.hidden && game) saveGame(true); });
  function frame(now) { const dt = Math.min(.05, (now - lastFrame) / 1000 || 0); lastFrame = now; if (game && !screens.some(s => !$(s).classList.contains("hidden"))) { game.update(dt); game.draw(); } else if (game && $("death").classList.contains("hidden")) game.draw(); requestAnimationFrame(frame); }
  drawMenu(); requestAnimationFrame(frame);
})();
