import * as THREE from 'three';
import { Race, noInput, type Entrant, type Kart } from './sim/race.ts';
import { DRIFT_T, NITRO_T } from './sim/race.ts';
import { cupById, CUPS, TRACKS, trackById, type CupId } from './sim/track.ts';
import { ART } from './render/maps/index.ts';
import { MINOR, PENTA, SONGS } from './audio.ts';
for (const [k, a] of Object.entries(ART)) SONGS[k] = { ...a.song, scale: a.song.scale === 'penta' ? PENTA : MINOR };
import { CHARACTERS, charById, type CharId } from './sim/characters.ts';
import { KARTS, type KartId } from './sim/karts.ts';
import { HERD, ITEMS } from './sim/items.ts';
import { Stage } from './render/stage.ts';
import { View, FLY_T } from './render/view.ts';
import { GRADES } from './render/world.ts';
import { NEUTRAL, Post, type Shot } from './render/soft.ts';
import { makeKart } from './render/animals.ts';
import { Actor } from './render/actor.ts';
import { MODELS } from './render/items.ts';
import { matte } from './render/mesher.ts';
import { Audio } from './audio.ts';
import { ONLINE, hostSock, type Sock } from './net.ts';
import { startGa, track as stat } from './ga.ts';
startGa();
import { BIT, DIFFS, MODES, SLOT_COLORS, type Cfg, type PubState } from './proto.ts';
import { load, save } from './storage.ts';
import { TOUCH, keyName, saveSettings, settings, type KeyAct, type Settings } from './settings.ts';
import { progress, record, saveProgress, starsFor, totalStars } from './progress.ts';
import { act, holes, ui, type Racer, type Result, type TrackInfo } from './ui/store.ts';
import { huds, spare, touch, type Tone } from './ui/hud/bus.ts';
import { rects } from './ui/hud/Hud.tsx';
import { drawMap } from './ui/hud/minimap.ts';
import { navigate } from './ui/nav.ts';
import { fmt } from './ui/format.ts';
import { mount } from './ui/App.tsx';

// Tệp này chạy trận đấu, mạng và khung hình 3D. Giao diện nằm trong ui/, nhận trạng thái qua `ui.set` và gọi ngược lại qua `act`.
const canvas = document.querySelector<HTMLCanvasElement>('#view')!, snd = new Audio();
function noGpu(): never { document.querySelector('#ui')!.innerHTML = '<div class="nogpu"><h1>Máy này chưa mở được đồ họa 3D</h1><p>Hãy cập nhật trình duyệt, hoặc bật tăng tốc phần cứng trong phần cài đặt của trình duyệt rồi tải lại trang.</p></div>'; throw new Error('Không có WebGL 2'); }
const renderer = (() => { try { return new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch { return noGpu(); } })();
/* Hệ điều hành có thể thu hồi card đồ họa (máy ngủ, thiếu bộ nhớ). Dừng trận, rồi dựng lại cảnh từ đúng trận đang chạy */
let lost = false; canvas.addEventListener('webglcontextlost', () => { lost = true; if (phase === 'race' && !loading) setPause(true); view?.dispose(); /* dọn ngay lúc này, card mới không nhận đồ của card cũ */ }); canvas.addEventListener('webglcontextrestored', () => { lost = false; still = 0; if (race) build(race, true); });
renderer.toneMapping = THREE.NeutralToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
const post = new Post(renderer);

interface Player { slot: number; id: string; name: string; char: CharId; kart: KartId; /** 0 chọn tay đua, 1 chọn xe, 2 xong */ step: number; conn: boolean; x: number; b: number; latch: number; last: number; ping: number; sent: string }
const KB = 4, players = new Map<number, Player>();
const cfg: Cfg = load('duaxega:cfg', { mode: 'quick', cup: 'vung', track: 'saigon', diff: 'normal' }); cfg.cup = cupById(cfg.cup).id; if (!TRACKS.some((t) => t.id === cfg.track)) cfg.track = TRACKS[0].id;
let fly = 0; // số giây còn lại của phim giới thiệu đường đua, trận chưa chạy
const saveCfg = () => save('duaxega:cfg', cfg);
const list = () => [...players.values()].sort((a, b) => a.slot - b.slot);
const nameOf = (p: Player) => p.name || (p.slot === KB ? (TOUCH ? 'Bạn' : 'Bàn phím') : `Người chơi ${p.slot + 1}`);
let phase: PubState['phase'] = 'lobby', race: Race, view: View, demo = true, room = { code: '', url: '' }, acc = 0;
let loading = false; // đang dựng đường mới: không được bước tiếp trận cũ
let cup: { id: CupId; i: number; pts: Map<string, number> } | null = null, resume: number | null = null; // resume: chặng sẽ đua tiếp của giải đang dở
 const PTS = [10, 8, 6, 5, 4, 3, 2, 1];


// ---------- Trạng thái cho giao diện ----------
let at: 'home' | 'play' | 'tracks' = 'home', info: TrackInfo | null = null;
const tagOf = (p: Player) => (p.slot === KB ? (TOUCH ? 'TĐ' : 'BP') : `P${p.slot + 1}`);
/** Đẩy những gì có thể đã đổi sang giao diện; gọi sau mỗi lệnh, không gọi theo khung hình */
function sync() {
  ui.set({ phase, at, cfg: { ...cfg }, resume, room: { ...room }, track: info, settings: { ...settings }, progress: { ...progress },
    players: list().map((p) => ({ slot: p.slot, tag: tagOf(p), name: nameOf(p), char: p.char, kart: p.kart, step: p.step, ping: p.ping, color: SLOT_COLORS[p.slot], keyboard: p.slot === KB })) });
}
const curtain = () => ({ curtain: ui.now.curtain + 1 });

// ---------- Mạng ----------
let ws: Sock;
const tx = (m: unknown) => ws?.send(m);
const to = (s: number, m: unknown) => { if (s !== KB) tx({ t: 'to', s, m }); };
function publish() {
  const hs = list().find((p) => p.conn && p.slot !== KB)?.slot ?? -1;
  const m: PubState = { t: 's', phase, host: hs, cfg, more: !!cup && cup.i < stages().length - 1, players: list().map((p) => ({ s: p.slot, name: nameOf(p), char: p.char, kart: p.kart, step: p.step, ready: p.step === 2, conn: p.conn })) };
  tx({ t: 'all', m });
}
function connect() {
  ws = hostSock({ open: () => tx({ t: 'host', ...JSON.parse(sessionStorage.getItem('duaxega:room') ?? '{}') }), msg: onMsg, close: (c) => { if (c !== 4001) setTimeout(connect, 1000); } });
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function onMsg(m: any) {
  if (m.t === 'room') { room = m; sessionStorage.setItem('duaxega:room', JSON.stringify({ code: m.code, key: m.key })); sync(); return; }
  if (m.t === 'join') {
    let p = players.get(m.s);
    if (!p || p.id !== m.id) { const used = new Set(list().map((q) => q.char)); p = { slot: m.s, id: m.id, name: m.name ?? '', char: CHARACTERS.find((c) => !used.has(c.id))!.id, kart: KARTS[(m.s * 3) % KARTS.length].id, step: 0, conn: true, x: 0, b: 0, latch: 0, last: 0, ping: 0, sent: '' }; players.set(m.s, p); restorePick(p); }
    if (phase === 'lobby') at = 'play'; // vừa quét mã là vào thẳng chỗ chọn
    p.conn = true; p.sent = ''; p.last = performance.now(); if (m.name) p.name = m.name; const k = kartOf(p); if (k) k.auto = false; refresh(); return;
  }
  const p = players.get(m.s); if (!p) return;
  if (m.t === 'i') { p.x = Math.max(-1, Math.min(1, Number(m.x) || 0)); p.b = m.b | 0; p.latch |= p.b; p.last = performance.now(); }
  else if (m.t === 'p') { to(p.slot, { t: 'p', ts: m.ts }); if (m.l) p.ping = m.l | 0; }
  else if (m.t === 'left') { p.conn = false; p.x = p.b = 0; const k = kartOf(p); if (k && phase !== 'lobby') k.auto = true; else { players.delete(p.slot); tx({ t: 'drop', s: p.slot }); } refresh(); }
  else if (m.t === 'c') command(p, m.k, m.v);
}
function command(p: Player, k: string, v: string) {
  const host = p.slot === KB || p.slot === list().find((q) => q.conn && q.slot !== KB)?.slot;
  if (k === 'name') p.name = String(v).trim().slice(0, 14);
  else if (k === 'char' && phase === 'lobby' && CHARACTERS.some((c) => c.id === v) && !list().some((q) => q !== p && q.char === v)) p.char = v as CharId;
  else if (k === 'kart' && phase === 'lobby' && KARTS.some((c) => c.id === v)) p.kart = v as KartId;
  else if (k === 'ok' && phase === 'lobby') { p.step = Math.min(2, p.step + 1); at = 'play'; snd.blip(true); } else if (k === 'back' && phase === 'lobby') { p.step = Math.max(0, p.step - 1); snd.blip(false); }
  else if (k === 'pause' && phase === 'race' && !loading) return setPause(true);
  else if (host) {
    if (k === 'mode' && MODES.some(([i]) => i === v)) { const was = demoKey(); cfg.mode = v as Cfg['mode']; resume = null; if (phase === 'lobby' && was !== demoKey()) demoSoon(); } else if (k === 'cup' && CUPS.some((c) => c.id === v)) act.choose({ cup: v as CupId }); else if (k === 'track' && TRACKS.some((t) => t.id === v)) { cfg.track = v; if (phase === 'lobby') demoSoon(); } else if (k === 'diff' && DIFFS.some(([i]) => i === v)) cfg.diff = v as Cfg['diff'];
    else if (k === 'start' && phase === 'lobby') return begin(); else if (k === 'resume' && phase === 'pause') return setPause(false); else if (k === 'next' && phase === 'results') return next(); else if (k === 'lobby') return toLobby(); else if (k === 'restart' && phase === 'pause') return startRace(false);
    saveCfg();
  }
  refresh();
}
const refresh = () => { sync(); publish(); };
setInterval(publish, 2000);

// ---------- Bàn phím và màn cảm ứng ----------
const keys = new Set<string>(), typing = () => document.activeElement instanceof HTMLButtonElement || document.activeElement instanceof HTMLInputElement;
addEventListener('keydown', (e) => {
  snd.unlock(); if (e.repeat && phase === 'race') return e.preventDefault(); if (e.metaKey || e.ctrlKey || e.altKey) { if (phase === 'race') keys.add(e.code); return; }
  if (e.code === 'KeyM') act.set({ muted: !settings.muted }); if (e.code === 'KeyF') act.fullscreen();
  if (e.code === 'Escape' || (e.code === 'KeyP' && !ui.now.dialog)) { if (e.code === 'KeyP' && phase !== 'race' && phase !== 'pause') return; e.preventDefault(); return back(); }
  if (ui.now.dialog) { if (navigate(e.code)) e.preventDefault(); return; }
  if (phase === 'race') { keys.add(e.code); if (/^(Arrow|Space|Enter|Tab)/.test(e.code)) e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); if (e.code === 'Enter' && fly > 0) skipFly(); return; }
  if (e.code === 'KeyK' && phase === 'lobby') return toggleKb();
  const kb = players.get(KB); if (phase === 'lobby' && at === 'play' && kb && kbPick(kb, e.code)) return e.preventDefault();
  if (navigate(e.code)) return e.preventDefault();
  if (e.code === 'Enter' && !typing()) { if (phase === 'lobby' && at === 'play') begin(); else if (phase === 'results') next(); }
});
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear()); addEventListener('pointerdown', () => snd.unlock());
/** Lùi một bước: đóng cài đặt, tạm dừng hoặc chơi tiếp, về màn chính */
function back() {
  if (ui.now.dialog) act.settings(false); else if (phase === 'race') { if (!loading) setPause(true); } else if (phase === 'pause') setPause(false); else if (phase === 'results') toLobby();
  else { const kb = players.get(KB); if (at === 'play' && kb?.step) command(kb, 'back', ''); else if (at !== 'home') act.home(); }
}
function toggleKb() { at = 'play'; if (players.has(KB)) players.delete(KB); else if (players.size < 4) { const used = new Set(list().map((q) => q.char)); players.set(KB, { slot: KB, id: 'kb', name: '', char: CHARACTERS.find((c) => !used.has(c.id))!.id, kart: 'guoc', step: 0, conn: true, x: 0, b: 0, latch: 0, last: 0, ping: 0, sent: '' }); restorePick(players.get(KB)!); } refresh(); }
/** Người chơi bàn phím di chuyển con trỏ; lưới 4 cột, riêng chọn thú khi 2 người là 6 cột */
function kbPick(p: Player, c: string) {
  if (c === 'Backspace') { if (p.step) command(p, 'back', ''); return true; } if (p.step === 2) return false; if (c === 'Enter' || c === 'Space') { command(p, 'ok', ''); return true; }
  const col = !p.step && players.size === 2 && innerWidth > innerHeight ? 6 : 4, d = ({ ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1, ArrowUp: -col, KeyW: -col, ArrowDown: col, KeyS: col } as Record<string, number>)[c]; if (!d) return false; const L: { id: string }[] = p.step ? KARTS : CHARACTERS; let i = L.findIndex((q) => q.id === (p.step ? p.kart : p.char));
  const used = new Set(p.step ? [] : list().filter((q) => q !== p).map((q) => q.char as string)); for (let n = 0; n < L.length; n++) { i = (i + (n ? Math.sign(d) : d) + L.length) % L.length; if (!used.has(L[i].id)) break; } command(p, p.step ? 'kart' : 'char', L[i].id); snd.blip(true); return true;
}
function readKb() {
  const p = players.get(KB); if (!p) return; const on = (a: KeyAct) => settings.keys[a].some((k) => keys.has(k)), bit = (a: KeyAct, b: number) => (on(a) ? b : 0);
  p.x = Math.max(-1, Math.min(1, +on('right') - +on('left') + touch.x)); p.b = bit('brake', BIT.brake) | bit('drift', BIT.drift) | bit('item', BIT.item) | bit('look', BIT.look) | bit('nitro', BIT.nitro) | touch.bits; p.latch |= p.b;
}

// ---------- Cài đặt ----------
/* detail: tầm nhìn và độ chi tiết của vật ở xa. Điện thoại, máy tính bảng ở mức tự động khởi đầu nhẹ hơn cho đỡ nóng máy */
const QUALITY = { auto: TOUCH ? { ratio: 1.75, pixels: 1.9e6, samples: 2, shadow: 2048, detail: 0.85 } : { ratio: 1.75, pixels: 3.6e6, samples: 4, shadow: 4096, detail: 1 }, high: { ratio: 2, pixels: 6.5e6, samples: 4, shadow: 4096, detail: 1.25 }, mid: { ratio: 1.25, pixels: 2.1e6, samples: 2, shadow: 2048, detail: 0.85 }, low: { ratio: 1, pixels: 1e6, samples: 0, shadow: 1024, detail: 0.6 } };
function applyView() { if (!view) return; view.tilt = settings.tilt && !settings.calm; view.calm = settings.calm; if (view.world.phao) view.world.phao.visible = !settings.calm; }
function applyShadow() { view.world.detail = QUALITY[settings.quality].detail * (weak ? 0.7 : 1); const s = view.world.sun.shadow, n = QUALITY[settings.quality].shadow; if (s.mapSize.x === n) return; s.mapSize.set(n, n); s.map?.dispose(); s.map = null; renderer.shadowMap.needsUpdate = true; }
function applyQuality() { scale = 1; weak = false; slow = 0; avg = 1 / 60; post.samples = QUALITY[settings.quality].samples; post.bloom.enabled = settings.quality !== 'low'; if (view) applyShadow(); size(); }
const applySound = () => snd.levels(settings.music / 100, settings.sfx / 100, settings.muted);
const root = document.documentElement, canFullscreen = !!root.requestFullscreen && document.fullscreenEnabled;
document.addEventListener('fullscreenchange', () => ui.set({ fullscreen: !!document.fullscreenElement }));

// ---------- Cuộc đua ----------
const kartOf = (p: Player): Kart | undefined => (demo ? undefined : race?.karts.find((k) => k.e.human && k.e.slot === p.slot));
let demoT = 0;
/** Đổi đường đang xem: giao diện phản hồi ngay, cảnh 3D dựng sau một nhịp; bấm liên tục thì chỉ dựng đường cuối */
function demoSoon() { clearTimeout(demoT); demoT = window.setTimeout(() => { if (phase === 'lobby') { startDemo(); sync(); } }, 140); }
function build(r: Race, again = false) { clearTimeout(demoT); view?.dispose(); race = r; view = new View(r, renderer); applyView(); applyShadow(); post.bloom.strength = view.world.art?.bloom ?? (view.world.th === 'hoian' || view.world.art?.night ? 0.2 : 0.3); renderer.toneMappingExposure = view.world.look.exposure; renderer.shadowMap.needsUpdate = true; acc = 0; if (again) return; const t = r.track, y = t?.samples.map((q) => q.y) ?? [0]; info = t && { len: Math.round(t.len / 10) * 10, climb: Math.round(Math.max(...y) - Math.min(...y)), ...view.world.mini }; }
let botOff = 0; // đổi dàn máy mỗi lần xuất phát, giữ nguyên trong một giải đấu
const bots = (used: Set<string>, n: number): Entrant[] => CHARACTERS.map((_, i) => CHARACTERS[(i + botOff) % 12]).filter((c) => !used.has(c.id)).slice(0, n).map((c) => ({ char: c.id, kart: KARTS[(CHARACTERS.indexOf(c) * 3 + 1) % KARTS.length].id, human: false, slot: -1, name: c.name }));
const demoKey = () => (cfg.mode === 'rice' ? 'rice' : cfg.track);
let hero = 0; // xe máy quay bám theo ở màn chính: chú gà, linh hồn của game
function startDemo() { demo = true; const cast = bots(new Set(['ga']), 7); cast.splice(3, 0, { char: 'ga', kart: 'guoc', human: false, slot: -1, name: charById('ga').name }); build(new Race({ mode: cfg.mode === 'rice' ? 'rice' : 'race', track: trackById(cfg.track), laps: 99, diff: 'normal', seed: 5, entrants: cast }));
  hero = race.karts.find((k) => k.e.char === 'ga')!.id; race.time = -0.05; live = []; snd.play('menu'); }
const allReady = () => players.size > 0 && list().every((p) => p.step === 2);
function begin() {
  if (!allReady() || loading) return; const saved = resume !== null ? progress.saves[cfg.cup] : null; botOff = saved?.bots ?? Math.floor(Math.random() * 12);
  if (saved) cfg.diff = saved.diff; cup = cfg.mode === 'cup' ? { id: cfg.cup, i: saved?.next ?? 0, pts: new Map(saved?.points) } : null; resume = null; startRace();
}
/** Điểm giải: người chơi tính theo chỗ ngồi vì có thể đổi thú giữa chừng, máy tính theo con thú */
/** Các chặng của giải đang đua */
const stages = () => cupById(cup?.id ?? cfg.cup).tracks;
const cupKey = (e: Entrant) => (e.human ? `s${e.slot}` : e.char);
/** Đua tiếp giải cũ mà đội hình đã khác: điểm của người vắng chuyển cho tay đua thế chỗ */
function fillCup(es: Entrant[]) { if (!cup) return; const now = new Set(es.map(cupKey)), spareKeys = [...cup.pts.keys()].filter((k) => !now.has(k)); for (const e of es) if (!cup.pts.has(cupKey(e))) { const k = spareKeys.shift(); cup.pts.set(cupKey(e), k ? cup.pts.get(k)! : 0); if (k) cup.pts.delete(k); } }
/** Mở lại giải dở thì trả đúng tay đua và xe của lần trước */
function restorePick(p: Player) { const q = resume !== null && progress.saves[cfg.cup]?.picks[p.slot]; if (!q) return; if (!list().some((o) => o !== p && o.char === q[0])) p.char = q[0] as CharId; p.kart = q[1] as KartId; }
const raceName = () => (cfg.mode === 'rice' ? { name: 'Giành Lúa', desc: 'Hai phút trong sân rơm, ai giữ nhiều bông lúa vàng nhất thì thắng' } : cup ? stages()[cup.i] : trackById(cfg.track));
const stageName = () => (cup ? `Chặng ${cup.i + 1}/${stages().length}` : '');
function skipFly() { fly = 0; ui.set({ intro: null, ...curtain() }); }
function startFly() { fly = FLY_T; const n = raceName(); ui.set({ intro: { stage: stageName(), name: n.name, desc: n.desc } }); }
interface Tally { drift: number; hits: number; items: number; top: number; from: number; lap: number }
let live: Kart[] = [], tally = new Map<number, Tally>();
function startRace(intro = true) {
  const ps = list(), used = new Set<string>(ps.map((p) => p.char)), def = cup ? stages()[cup.i] : trackById(cfg.track); phase = 'race'; loading = true; acc = 0; fly = 0; live = [];
  ui.set({ loading: { name: raceName().name, track: cfg.mode === 'rice' ? null : def.id, tip: TIPS[tipAt++ % TIPS.length], crew: ps.map((p) => p.char) }, intro: null, result: null, dialog: null, big: '', racers: [] }); refresh(); snd.prepare(cfg.mode === 'rice' ? 'arena' : def.theme);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (phase !== 'race') { loading = false; return; }
    const entrants: Entrant[] = [...bots(used, 8 - ps.length), ...ps.map((p) => ({ char: p.char, kart: p.kart, human: true, slot: p.slot, name: nameOf(p) }))]; fillCup(entrants);
    demo = false; loading = false; build(new Race({ mode: cfg.mode === 'rice' ? 'rice' : 'race', track: def, laps: 3, diff: cfg.diff, seed: (Math.random() * 1e9) | 0, entrants }));
    for (const p of ps) { p.sent = ''; p.latch = 0; kartOf(p)!.auto = !p.conn; }
    live = ps.map(kartOf).filter((k) => !!k); tally = new Map(live.map((k) => [k.id, { drift: 0, hits: 0, items: 0, top: 0, from: 0, lap: 0 }]));
    const racers: Racer[] = live.map((k) => ({ slot: k.e.slot, name: k.e.name, color: SLOT_COLORS[k.e.slot], touch: TOUCH && k.e.slot === KB })); ui.set({ loading: null, racers, track: info, ...curtain() });
    stat('level_start', { level_name: cfg.mode === 'rice' ? 'Giành Lúa' : def.name, game_mode: cup ? `Giải ${cupById(cup.id).name}` : cfg.mode === 'rice' ? 'Giành Lúa' : 'Đua nhanh', players: ps.length });
    if (intro) startFly(); last = performance.now(); void snd.play(cfg.mode === 'rice' ? 'arena' : def.theme);
  }));
}
function setPause(on: boolean) {
  for (const p of players.values()) p.sent = ''; // tay cầm dựng lại nút sau khi tạm dừng nên cần gửi lại món đồ đang giữ
  phase = on ? 'pause' : 'race'; keys.clear(); if (on) snd.engines([]); last = performance.now(); refresh();
}
function leave(to: 'home' | 'play') {
  phase = 'lobby'; at = to; cup = null; fly = 0; loading = false; live = []; for (const p of list()) { if (!p.conn) { players.delete(p.slot); tx({ t: 'drop', s: p.slot }); } } if (to === 'home') players.delete(KB);
  snd.engines([]); ui.set({ loading: null, intro: null, result: null, racers: [], big: '', dialog: null, ...curtain() }); startDemo(); refresh();
}
const toLobby = () => leave('play');
function next() { if (cup && cup.i < stages().length - 1) { cup.i++; startRace(); } else if (cup) toLobby(); else startRace(false); }

// ---------- Kết quả ----------
let podium: { char: CharId; color: string }[] = [], losers: { char: CharId; kart: KartId }[] = [], shown = 0, tipAt = Math.floor(Math.random() * 4);
const TIPS = ['Drift nhiều cho đầy ống Nitro, tới đường thẳng rồi hãy xả.', 'Giữ drift đến khi tia lửa đổi màu rồi mới thả, xe sẽ phóng xa hơn.', 'Bám sát sau xe khác để núp gió, xe bạn sẽ nhanh lên.', 'Có Nón Lá thì để dành, bật lên lúc sắp trúng đòn là đỡ được.', 'Chạy qua các ô tăng tốc, đừng bỏ sót ô nào.'];
const PLACE = ['Về nhất!', 'Về nhì!', 'Về thứ ba!'];
/** Khen riêng từng người khi cả nhà cùng chơi, cộng số liệu của người chơi khi chơi một mình */
function facts(humans: Kart[]): Result['facts'] {
  const T = (k: Kart) => tally.get(k.id)!, out: Result['facts'] = [];
  if (humans.length === 1) {
    const t = T(humans[0]); if (t.lap) out.push({ icon: 'clock', label: 'Vòng nhanh nhất', value: fmt(t.lap) }); out.push({ icon: 'next', label: 'Tốc độ cao nhất', value: `${t.top} km/h` }, { icon: 'drift', label: 'Drift nạp lực', value: `${t.drift} lần` }, { icon: 'hit', label: 'Dính đòn', value: `${t.hits} lần` }); return out.slice(0, 4);
  }
  const best = (icon: string, label: string, f: (t: Tally) => number, unit: string) => { const k = [...humans].sort((a, b) => f(T(b)) - f(T(a)))[0]; if (f(T(k)) > 0) out.push({ icon, label, value: `${k.e.name} · ${f(T(k))} ${unit}` }); };
  best('drift', 'Vua drift', (t) => t.drift, 'lần'); best('gift', 'Tay ném cừ', (t) => t.items, 'món'); best('hit', 'Lì đòn nhất', (t) => t.hits, 'lần'); best('next', 'Phóng nhanh nhất', (t) => t.top, 'km/h'); return out;
}
function results() {
  acc = 0; // khung hình bị khựng để dư bước, không xóa thì điểm bị cộng lặp
  phase = 'results'; snd.engines([]); const stars0 = totalStars(), rice = race.mode === 'rice', final = !!cup && cup.i === stages().length - 1, pts = cup?.pts, P = (k: Kart) => pts!.get(cupKey(k.e)) ?? 0;
  if (pts) race.order.forEach((k, i) => pts.set(cupKey(k.e), P(k) + PTS[i]));
  const total = pts ? [...race.order].sort((a, b) => P(b) - P(a)) : race.order, humans = race.order.filter((k) => k.e.human), top = humans[0], rank = race.order.indexOf(top) + 1, track = cup ? stages()[cup.i] : trackById(cfg.track);
  const got = record(rice ? 'rice' : track.id, rank, rice ? top.rice : top.finished, rice), champ = final ? total.find((k) => k.e.human)! : top, place = final ? total.indexOf(champ) + 1 : rank, solo = humans.length === 1;
  if (cup) { if (final) { delete progress.saves[cup.id]; if (place === 1) progress.cups++; } else progress.saves[cup.id] = { next: cup.i + 1, points: [...cup.pts], diff: cfg.diff, bots: botOff, picks: Object.fromEntries(list().map((p) => [p.slot, [p.char, p.kart]])) }; saveProgress(); }
  stat('level_end', { level_name: rice ? 'Giành Lúa' : track.name, players: humans.length, place }); if (final) stat('cup_finish', { cup_name: cupById(cup!.id).name, players: humans.length });
  const third = race.order[2], gap = !rice && top.finished && third.finished ? top.finished - third.finished : 0, tone: Result['tone'] = place === 1 ? 'win' : place <= 3 ? 'podium' : 'lose';
  const title = final && place <= 3 && solo ? ['Vô địch!', 'Á quân!', 'Hạng ba!'][place - 1] : final && place === 1 ? 'Vô địch!' : tone === 'lose' ? (solo ? 'Sắp được rồi!' : 'Cả nhà cố lên!') : solo ? PLACE[place - 1] : place === 1 ? `${champ.e.name} thắng!` : `${champ.e.name} lên bục!`;
  const line = final ? (place === 1 ? `${champ.e.name} thắng cả giải với ${P(champ)} điểm.` : `Hạng ${place} chung cuộc với ${P(champ)} điểm.`) : tone === 'lose' ? `Hạng ${place}${gap > 0 && gap < 15 ? `, chỉ kém bục ${gap.toFixed(1).replace('.', ',')} giây` : ''}. ${TIPS[shown % TIPS.length]}` : rice ? `Giữ được ${top.rice} bông lúa vàng.` : `${track.name} trong ${top.finished ? fmt(top.finished) : 'ba vòng'}.`;
  snd.sting(tone); snd.play('menu', tone === 'win' ? 2.4 : 1.7);
  losers = humans.map((k) => ({ char: k.e.char, kart: k.e.kart ?? 'guoc' }));
  podium = total.slice(0, 3).map((k) => ({ char: k.e.char, color: k.e.human ? SLOT_COLORS[k.e.slot] : '#8d86a0' }));
  ui.set({ racers: [], big: '', dialog: null, ...curtain(), result: { key: ++shown, tone, title, line, rank: place, stars: starsFor(place), from: stars0, ...got, totalStars: totalStars(), stage: final ? 'Chung cuộc' : stageName(), cup: !!cup, facts: facts(humans),
    primary: final ? 'finish' : cup || (tone !== 'lose' && !rice) ? 'next' : 'replay', nextName: '',
    rows: total.map((k) => ({ id: cupKey(k.e), char: k.e.char, name: k.e.name, color: k.e.human ? SLOT_COLORS[k.e.slot] : null, score: rice ? `${k.rice} bông` : k.finished ? fmt(k.finished) : '—', points: pts ? P(k) : null, gain: pts ? PTS[race.order.indexOf(k)] : 0 })) } }); refresh();
}

// ---------- Việc giao diện được gọi ----------
Object.assign(act, {
  play() { at = 'play'; refresh(); }, keyboard: () => { if (!players.has(KB)) toggleKb(); }, tracks() { at = 'tracks'; refresh(); }, back,
  home() { if (phase !== 'lobby') return leave('home'); players.delete(KB); at = 'home'; resume = null; refresh(); },
  continueCup(id) { const s = progress.saves[id]; if (!s) return; resume = s.next; cfg.mode = 'cup'; cfg.cup = id; cfg.diff = s.diff; at = 'play'; for (const p of list()) restorePick(p); act.choose({ track: cupById(id).tracks[resume].id }); },
  start: begin, command(slot, k, v = '') { const p = players.get(slot); if (p) command(p, k, v); },
  choose(patch) { const was = demoKey(); if ((patch.mode && patch.mode !== cfg.mode) || (patch.cup && patch.cup !== cfg.cup)) resume = null; Object.assign(cfg, patch); if (patch.cup && resume === null) cfg.track = cupById(cfg.cup).tracks[0].id; saveCfg(); if (demoKey() !== was) demoSoon(); refresh(); },
  pause: () => { if (phase === 'race' && !loading) setPause(true); }, resume: () => { if (phase === 'pause') setPause(false); }, skip: () => { if (fly > 0) skipFly(); }, restart: () => startRace(false), lobby: toLobby, next,
  nextTrack() { if (cfg.mode === 'rice') cfg.mode = 'quick'; else cfg.track = TRACKS[(TRACKS.findIndex((t) => t.id === cfg.track) + 1) % TRACKS.length].id; saveCfg(); startRace(); },
  set(patch: Partial<Settings>) { Object.assign(settings, patch); saveSettings(); if (patch.quality) applyQuality(); if ('tilt' in patch || 'calm' in patch) applyView(); if ('music' in patch || 'sfx' in patch || 'muted' in patch) applySound(); sync(); },
  fullscreen() { if (canFullscreen) void (document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen()).catch(() => {}); },
  settings: (open) => ui.set({ dialog: open ? 'settings' : null }), family: (open) => ui.set({ dialog: open ? 'family' : null }), shared: () => stat('share', { method: 'phone_home' }),
  /* Điện thoại: một chạm là vào đua, dùng chú gà và đường đang chọn */ quick() { if (loading || phase !== 'lobby') return; resume = null; cfg.mode = 'quick'; if (!players.has(KB)) toggleKb(); const p = players.get(KB); if (!p) return; if (!list().some((o) => o !== p && o.char === 'ga')) p.char = 'ga'; p.step = 2; at = 'play'; if (allReady()) begin(); else refresh(); },
  solo() { if (!players.has(KB)) toggleKb(); else { at = 'play'; refresh(); } },
  guide: (open) => { ui.set({ dialog: open ? 'guide' : null }); if (open) stat('guide_open', { from: phase }); }, sting: (kind, n) => snd.sting(kind, n), tick: (kind) => { if (kind === 'hover') return snd.tap(0.045); snd.unlock(); if (kind === 'move') snd.tap(); else snd.blip(kind === 'ok'); },
} satisfies typeof act);

// ---------- HUD ----------
const stage = new Stage(); let frame = 0;
function drawMaps(me: Kart | null, c: HTMLCanvasElement) { drawMap(c, view.world.mini, race.order.map((k) => ({ x: k.x, z: k.z, char: k.e.char, human: k.e.human, me: k === me, color: SLOT_COLORS[k.e.slot] }))); }
function updateHud(dt: number) {
  frame++; const rice = race.mode === 'rice', tr = race.track;
  live.forEach((k, i) => {
    const h = huds.get(k.e.slot); if (!h) return; const p = players.get(k.e.slot), wrong = tr && !k.finished && k.v > 6 && Math.cos(k.h - tr.at(k.loc.i).h) < -0.4, speed = Math.round(Math.abs(k.v) * 3.2), t = tally.get(k.id)!; t.top = Math.max(t.top, speed);
    const steps = [0, ...DRIFT_T], drift = k.drifting ? steps.slice(1).reduce((sum, to, n) => sum + Math.max(0, Math.min(1, (k.charge - steps[n]) / (to - steps[n]))), 0) || 0.001 : 0;
    h.apply({ rank: k.rank, total: race.karts.length, lap: Math.min(race.laps, Math.max(1, k.lap + 1)), laps: race.laps, part: k.finished ? 1 : tr && k.lap >= 0 ? k.loc.s / tr.len : 0, time: Math.max(0, k.finished || race.time), left: Math.max(0, Math.ceil(race.left)), rice: rice ? k.rice : null, speed, item: k.item ?? '', count: k.itemN, rolling: k.roll > 0, drift, tier: k.tier, nitro: k.nos > 0 ? k.nos / NITRO_T : k.nitro, full: k.nitro >= 1, boost: k.boost > 0 && !k.finished, warn: p && !p.conn ? 'Mất kết nối, máy lái giúp…' : wrong ? 'Ngược chiều!' : '' }, dt);
    if ((frame + i) % 4 === 0) drawMaps(k, h.map);
  }); if (spare.map && frame % 4 === 0) drawMaps(null, spare.map);
}
const FEEL: Record<string, string> = { hit: 'hit', wall: 'wall', bump: 'wall', boost: 'boost', tier: 'tier', item: 'item', rice: 'item', land: 'wall', mud: 'wall', full: 'tier', block: 'item', finish: 'finish' };
/** Đếm thành tích của người chơi cho bảng kết quả */
function count(k: Kart, e: (typeof race.evs)[number]) {
  const t = tally.get(k.id)!; if (e.t === 'tier' && e.v === 1) t.drift++; else if (e.t === 'hit') t.hits++; else if (e.t === 'use') t.items++;
  else if (e.t === 'lap' || e.t === 'finish') { const at = e.t === 'finish' ? k.finished : race.time, d = at - t.from; if (d > 5 && (!t.lap || d < t.lap)) { if (t.lap && e.t === 'lap') huds.get(k.e.slot)?.toast(`Vòng nhanh nhất ${fmt(d)}`, 'gold'); t.lap = d; } t.from = at; }
}
/** Khoảnh khắc lớp hình nhận ra: phát tiếng và báo hạng cho đúng người chơi */
function feel() {
  for (const q of view.cues.splice(0)) { if (demo || phase !== 'race') continue; const k = live.find((o) => o.id === q.k); if (!k) continue; snd.cue(q.t, q.v); if (q.t === 'up') huds.get(k.e.slot)?.toast(q.v === 1 ? 'Dẫn đầu!' : `Vượt lên hạng ${q.v}`, q.v === 1 ? 'gold' : 'good'); else if (q.t === 'down') huds.get(k.e.slot)?.toast(`Tụt xuống hạng ${q.v}`, 'bad'); }
}
function pump() {
  for (const e of race.evs) {
    if (!demo && e.t === 'use' && e.id === 'vit') for (const h of huds.values()) h.toast(`Có con ${HERD[e.v].name} qua đường!`, 'info');
    if (demo) { view.event(e); continue; } view.event(e); const k = live.find((q) => q.id === e.k), h = k && huds.get(k.e.slot); snd.event(e, !!k);
    if (e.t === 'count' || e.t === 'go') { ui.set({ big: e.t === 'go' ? 'CHẠY!' : `${e.v}` }); if (e.t === 'go') setTimeout(() => { if (ui.now.big === 'CHẠY!') ui.set({ big: '' }); }, 800); tx({ t: 'all', m: { t: 'f', k: e.t, v: e.v } }); }
    if (!k) continue; count(k, e); const say = (text: string, secs = 1.4) => h?.say(text, secs), toast = (text: string, tone: Tone = 'info') => h?.toast(text, tone); const f = FEEL[e.t]; if (f) to(k.e.slot, { t: 'f', k: f, v: Math.round(e.v * 100) / 100 });
    if (e.t === 'lap') { say(e.v === race.laps ? 'VÒNG CUỐI!' : `Vòng ${e.v}`); if (e.v === race.laps) snd.fast = 1.14; } else if (e.t === 'finish') say(e.v === 1 ? 'VỀ NHẤT!' : `Hạng ${e.v}`, 9); else if (e.t === 'draft') toast('Núp gió, phóng nhanh!', 'good'); else if (e.t === 'mud') toast('Dính bùn, chậm lại!', 'bad'); else if (e.t === 'full') toast(k.e.slot === KB && !TOUCH ? `Nitro đầy, bấm ${keyName(settings.keys.nitro[0])}!` : 'Nitro đầy, bấm NITRO!', 'gold'); else if (e.t === 'block') toast('Nón lá đỡ đòn!', 'good'); else if (e.t === 'item' && e.id) toast(ITEMS[e.id].name, 'gold');
  }
  race.evs = [];
}

// ---------- Vòng lặp ----------
const STEP = 1 / 60; let last = performance.now(), avg = 1 / 60, scale = 1, slow = 0, weak = false, still = 0; const stats = { fps: 60, ms: 0 };
function size() { still = 0; const w = innerWidth, h = innerHeight; const q = QUALITY[settings.quality], pr = Math.min(settings.quality === 'high' ? Math.max(devicePixelRatio, 1.5) : devicePixelRatio, q.ratio, Math.sqrt(q.pixels / (w * h))) * scale; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); post.size(w, h, pr); } addEventListener('resize', size); applyQuality(); applySound();
let benching = false;
function loop(now: number) {
  requestAnimationFrame(loop); if (!race || benching || lost) return; const raw = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now; const run = !loading && (phase === 'race' || demo), dt = run ? raw : 0;
  avg += (raw - avg) * 0.05; stats.fps = 1 / avg; slow = avg > 1 / 48 ? slow + raw : 0; if (slow > 2.5 && settings.quality === 'auto' && !document.hidden && (post.samples > 2 || !weak || scale > 0.55)) { /* máy đuối: giảm khử răng cưa, rồi vật ở xa, sau cùng mới giảm độ nét */ if (post.samples > 2) post.samples = 2; else if (!weak) { weak = true; applyShadow(); } else scale *= 0.85; slow = 0; avg = 1 / 60; size(); }
  acc += dt; readKb();
  if (fly > 0 && phase === 'race' && !loading) { acc = 0; fly -= raw; for (const p of players.values()) { if ((p.b | p.latch) & (BIT.item | BIT.drift)) fly = 0; p.latch = 0; } if (fly <= 0) skipFly(); }
  while (acc >= STEP) {
    acc -= STEP; if (!demo) for (const p of players.values()) { const k = kartOf(p); if (!k || k.auto || k.finished) continue; const lostPad = p.slot !== KB && now - p.last > 1500; if (lostPad) { p.x = 0; p.b = 0; } const b = p.b | p.latch; p.latch = 0; k.inp = { ...noInput(), x: p.x, gas: !lostPad && !(b & BIT.brake), brake: !!(b & BIT.brake), drift: !!(b & BIT.drift), item: !!(b & BIT.item), look: !!(b & BIT.look), nitro: !!(b & BIT.nitro) }; }
    race.step(STEP); pump(); if (race.done && !demo) { results(); break; }
  }
  /* Tạm dừng thì hình đứng yên: vẽ vài khung rồi nghỉ, đỡ nóng máy */ if (phase !== 'pause') still = 0; else if (++still > 3) return;
  const a = acc / STEP; view.tour = demo && at === 'home'; view.update(dt, a); feel(); const W = innerWidth, H = innerHeight, ids = demo ? [hero] : live.map((k) => k.id), R = rects(ids.length); renderer.info.autoReset = false; renderer.info.reset();
  const box = (e: HTMLElement): Shot['r'] => { const b = e.getBoundingClientRect(); return [b.left / W, b.top / H, b.width / W, b.height / H]; }, picking = phase === 'lobby' && holes.panes.size > 0;
  post.grade(picking || phase === 'results' ? NEUTRAL : GRADES[view.world.th]);
  const shots = ids.map((id, i) => ({ scene: view.world.scene, cam: view.camera(id, (R[i][2] * W) / (R[i][3] * H), dt, a) as THREE.Camera, r: R[i], pre: () => view.mood(id, R[i][3] * H * renderer.getPixelRatio()) }) as Shot);
  if (phase === 'lobby' && holes.live) { const r = box(holes.live); if (r[2]) { shots[0].cam = view.camera(ids[0], (r[2] * W) / (r[3] * H), 0, a); shots[0].r = r; } }
  else if (picking) shots.splice(0, 9, ...stage.shots(list().map((p) => ({ slot: p.slot, char: p.char, kart: p.kart, driverOnly: p.step === 0, color: SLOT_COLORS[p.slot], done: p.step === 2 })), new Map([...holes.panes].map(([s, e]) => [s, box(e)])), view.world.env.texture, W / H, dt));
  if (demo && shots[0]) { /* màn chính: đẩy xe sang phải, chừa chỗ cho tên game */ const c = shots[0].cam as THREE.PerspectiveCamera; if (at === 'home' && W > H) { c.setViewOffset(1000, 1000, -150, 0, 1000, 1000); /* setViewOffset đổi aspect về 1, phải trả lại kẻo hình bị kéo ngang */ c.aspect = W / H; c.updateProjectionMatrix(); } else if (c.view?.enabled && !picking) c.clearViewOffset(); }
  if (fly > 0) shots.splice(0, 9, { scene: view.world.scene, ...view.intro(1 - fly / FLY_T, W / H), r: [0, 0, 1, 1] }); else if (phase === 'results') shots.splice(0, 9, ui.now.result?.tone === 'lose' ? stage.retry(losers, view.world.env.texture, W / H, raw) : stage.podium(podium, view.world.env.texture, W / H, raw));
  post.render(shots);
  if (!demo) { updateHud(dt); if (phase === 'race' && fly <= 0) snd.engines(live); for (const k of live) { const p = players.get(k.e.slot); if (!p) continue; const m = JSON.stringify({ t: 'h', it: k.item ? ITEMS[k.item].icon : '', id: k.item ?? '', n: k.itemN, nt: Math.floor(k.nitro * 20), rk: k.rank, lp: race.mode === 'rice' ? `${k.rice} bông` : `${Math.min(race.laps, Math.max(1, k.lap + 1))}/${race.laps}` }); if (m !== p.sent) { p.sent = m; to(p.slot, JSON.parse(m)); } } }
  stats.ms = performance.now() - now;
}
document.addEventListener('visibilitychange', () => { still = 0; if (document.hidden && phase === 'race' && !loading) setPause(true); });
// Trang chụp chân dung nhân vật, dùng khi tạo ảnh trong public/chars
function portraits() {
  const out: Record<string, string> = {}; renderer.setPixelRatio(1); renderer.setSize(384, 384, false); renderer.setRenderTarget(null); renderer.setClearColor(0, 0); renderer.toneMappingExposure = 1;
  const snap = (key: string, v: ReturnType<typeof makeKart>, y: number, d: number, at: number, ry: number) => { const s = new THREE.Scene(); s.environment = view.world.env.texture; s.environmentIntensity = 0.6; s.add(v.root, new THREE.HemisphereLight('#ffffff', '#c8a890', 2)); const l = new THREE.DirectionalLight('#fff4dd', 2.8); l.position.set(3, 5, 6); s.add(l); v.root.rotation.y = ry; const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 50); cam.position.set(0, y, d); cam.lookAt(0, at, 0); renderer.render(s, cam); out[key] = canvas.toDataURL('image/png'); };
  for (const c of CHARACTERS) { const v = makeKart(c.id), a = new Actor(v, 0); v.stand(); a.standing = true; a.set('stand', 1); a.snap(); const tall = c.id === 'rong' || c.id === 'ngua'; snap('chars/' + c.id, v, 2, tall ? 7.2 : 6.6, tall ? 1.66 : 1.55, 0.35); }
  for (const k of KARTS) { const v = makeKart('ga', k.id); v.body.visible = v.head.visible = false; for (const o of v.legs) o.visible = false; v.wheels[0].rotation.y = v.wheels[1].rotation.y = 0.3; snap('karts/' + k.id, v, v.bike ? 2.2 : 3.4, v.bike ? 7.5 : 9.3, k.id === 'xichlo' ? 1.15 : k.id === 'cua' || k.id === 'voi' ? 0.95 : 0.72, v.bike ? 1.05 : 0.7); } 
  // Biểu tượng món đồ: cùng một khối 3D như trong đường đua, tự canh cho vừa khung
  renderer.setSize(192, 192, false); for (const [id, f] of Object.entries(MODELS)) { const s = new THREE.Scene(), o = new THREE.Mesh(f(), matte), b = (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere!), g = new THREE.Group(); o.position.copy(b.center).negate(); if (id === 'bun') o.scale.y = 1.4; g.add(o); g.rotation.set(id === 'lua' ? 0.1 : id === 'non' ? 0.42 : id === 'bun' ? 0.75 : 0.42, id === 'vit' ? 0.3 : id === 'qua' ? 0.6 : 0.2, id === 'non' ? -0.2 : id === 'mia' ? -0.1 : 0); s.environment = view.world.env.texture; s.environmentIntensity = 0.7; s.add(g, new THREE.HemisphereLight('#ffffff', '#d8b8a0', 2)); const l = new THREE.DirectionalLight('#fff4dd', 2.8); l.position.set(-3, 5, 6); s.add(l); const cam = new THREE.PerspectiveCamera(20, 1, 0.1, 60); cam.position.z = b.radius * (id === 'bun' ? 5.6 : id === 'dua' ? 6.6 : id === 'vit' ? 5 : 6); renderer.render(s, cam); out['items/' + id] = canvas.toDataURL('image/png'); } size(); return out;
}
/** Bài đo: dựng cuộc đua cố định, vẽ nhiều khung ở 5 thời điểm rồi ép GPU xong việc để lấy thời gian thật */
async function bench(id: string, n: number, only?: CharId) {
  benching = true; phase = 'race'; loading = true; live = []; demo = false; at = 'play'; sync(); ui.set({ racers: [], intro: null, loading: null }); const t0 = performance.now();
  build(new Race({ mode: 'race', track: trackById(id), laps: 9, diff: 'normal', seed: 7, entrants: CHARACTERS.slice(0, 8).map((c, i) => ({ char: only ?? c.id, kart: KARTS[i * 2].id, human: false, slot: -1, name: c.name })) })); const made = performance.now() - t0;
  const gl = renderer.getContext(), px = new Uint8Array(4), R = rects(n), W = innerWidth, H = innerHeight, T: number[] = []; let tris = 0, calls = 0; const draw = (dt: number) => { view.update(dt, 1); post.render(R.slice(0, n).map((r, i) => ({ scene: view.world.scene, cam: view.camera(i, (r[2] * W) / (r[3] * H), dt, 1), r, pre: () => view.mood(i, r[3] * H * renderer.getPixelRatio()) }))); }, flush = () => { renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  post.grade(GRADES[view.world.th]); for (let k = 0; k < 5; k++) { for (let i = 0; i < 60 * (k ? 5 : 8); i++) { race.step(STEP); race.evs = []; if (i % 6 === 0) { view.update(0.1, 1); for (let q = 0; q < n; q++) view.camera(q, 1, 0.1, 1); } } for (let i = 0; i < 6; i++) draw(STEP); flush(); renderer.info.autoReset = false; renderer.info.reset(); draw(STEP); tris += renderer.info.render.triangles / 5; calls += renderer.info.render.calls / 5; flush(); const t = performance.now(); for (let i = 0; i < 24; i++) draw(STEP); flush(); T.push((performance.now() - t) / 24); await new Promise((r) => setTimeout(r, 60)); }
  const q = [...T].sort((a, b) => a - b); return { ms: q.reduce((a, b) => a + b) / 5, lo: q[0], hi: q[4], tris, calls: Math.round(calls), build: made };
}
Object.assign(window, { __g: { snd, makeKart, Actor, bench, portraits, players, command, post, THREE, get view() { return view; }, stats, renderer, get race() { return race; }, get phase() { return phase; }, get code() { return room.code; }, get scale() { return scale; } } });
// Biển hiệu trong cảnh vẽ bằng canvas nên phải có phông trước khi dựng đường
void Promise.race([Promise.all(['Đường ế', 'DUA', 'Ăơ'].map((s) => document.fonts.load('800 40px "Baloo 2"', s))), new Promise((r) => setTimeout(r, 2500))]).catch(() => {}).then(() => { ui.set({ dialog: null, fullscreen: false, canFullscreen, online: ONLINE, loading: null, intro: null, racers: [], big: '', curtain: 0, result: null }); startDemo(); sync(); mount(document.querySelector('#ui')!); connect(); requestAnimationFrame(loop); });
