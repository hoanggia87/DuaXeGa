import './font.css';
import * as THREE from 'three';
import { Race, noInput, DRIFT_T, type Entrant, type Kart } from './sim/race.ts';
import { TRACKS, trackById } from './sim/track.ts';
import { CHARACTERS, charById, type CharId } from './sim/characters.ts';
import { KARTS, STATS, kartById, mix, type KartId } from './sim/karts.ts';
import { Stage } from './render/stage.ts';
import { ITEMS, ITEM_IDS } from './sim/items.ts';
import { View, TIER, FLY_T } from './render/view.ts';
import { GRADES } from './render/world.ts';
import { NEUTRAL, Post, type Shot } from './render/soft.ts';
import { makeKart } from './render/animals.ts';
import { Actor } from './render/actor.ts';
import { MODELS } from './render/items.ts';
import { matte } from './render/mesher.ts';
import { Audio } from './audio.ts';
import { ONLINE, asset, hostSock, type Sock } from './net.ts';
import QR from 'qrcode';
import { BIT, DIFFS, MODES, SLOT_COLORS, type Cfg, type PubState } from './proto.ts';

const $ = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!;
function el(tag: string, cls = '', ...kids: (Node | string)[]) { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; }
const btn = (txt: string, on: boolean, f: () => void) => { const b = el('button', on ? 'on' : '', txt) as HTMLButtonElement; b.onclick = () => { snd.unlock(); f(); }; return b; };
const canvas = $<HTMLCanvasElement>('#view'), huds = $('#huds'), ui = $('#ui'), snd = new Audio();
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NeutralToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
const post = new Post(renderer);

interface Player { slot: number; id: string; name: string; char: CharId; kart: KartId; /** 0 chọn tay đua, 1 chọn xe, 2 xong */ step: number; conn: boolean; x: number; b: number; latch: number; last: number; ping: number; sent: string }
const KB = 4, players = new Map<number, Player>();
const store = <T,>(k: string, d: T): T => { try { return { ...d, ...JSON.parse(localStorage.getItem(k) ?? '{}') }; } catch { return d; } };
const save = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* bộ nhớ bị chặn hoặc đầy thì thôi */ } };
const cfg: Cfg = store('duaxega:cfg', { mode: 'quick', track: 'saigon', diff: 'normal' }); if (!TRACKS.some((t) => t.id === cfg.track)) cfg.track = TRACKS[0].id;
/** Tuỳ chọn riêng của máy này */
const prefs = store('duaxega:prefs', { roll: true }), setRoll = (v: boolean) => { prefs.roll = v; save('duaxega:prefs', prefs); if (view) view.tilt = v; };
let fly = 0; // số giây còn lại của phim giới thiệu đường đua, trận chưa chạy
const saveCfg = () => save('duaxega:cfg', cfg);
const list = () => [...players.values()].sort((a, b) => a.slot - b.slot);
const nameOf = (p: Player) => p.name || (p.slot === KB ? 'Bàn phím' : `Người chơi ${p.slot + 1}`);
let phase: PubState['phase'] = 'lobby', race: Race, view: View, demo = true, room = { code: '', url: '' }, acc = 0;
let loading = false; // đang dựng đường mới: không được bước tiếp trận cũ
let cup: { i: number; pts: Map<string, number> } | null = null; const PTS = [10, 8, 6, 5, 4, 3, 2, 1];

// ---------- Mạng ----------
let ws: Sock;
const tx = (m: unknown) => ws?.send(m);
const to = (s: number, m: unknown) => { if (s !== KB) tx({ t: 'to', s, m }); };
function publish() {
  const hs = list().find((p) => p.conn && p.slot !== KB)?.slot ?? -1;
  const m: PubState = { t: 's', phase, host: hs, cfg, more: !!cup && cup.i < TRACKS.length - 1, players: list().map((p) => ({ s: p.slot, name: nameOf(p), char: p.char, kart: p.kart, step: p.step, ready: p.step === 2, conn: p.conn })) };
  tx({ t: 'all', m });
}
function connect() {
  ws = hostSock({ open: () => tx({ t: 'host', ...JSON.parse(sessionStorage.getItem('duaxega:room') ?? '{}') }), msg: onMsg, close: (c) => { if (c !== 4001) setTimeout(connect, 1000); } });
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function onMsg(m: any) {
  if (m.t === 'room') { room = m; sessionStorage.setItem('duaxega:room', JSON.stringify({ code: m.code, key: m.key })); if (phase === 'lobby') lobby(); return; }
  if (m.t === 'join') {
    let p = players.get(m.s);
    if (!p || p.id !== m.id) { const used = new Set(list().map((q) => q.char)); p = { slot: m.s, id: m.id, name: m.name ?? '', char: CHARACTERS.find((c) => !used.has(c.id))!.id, kart: KARTS[(m.s * 3) % KARTS.length].id, step: 0, conn: true, x: 0, b: 0, latch: 0, last: 0, ping: 0, sent: '' }; players.set(m.s, p); }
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
  else if (k === 'ok' && phase === 'lobby') { p.step = Math.min(2, p.step + 1); snd.blip(true); } else if (k === 'back' && phase === 'lobby') { p.step = Math.max(0, p.step - 1); snd.blip(false); }
  else if (k === 'pause' && phase === 'race' && !loading) return setPause(true);
  else if (host) {
    if (k === 'mode' && MODES.some(([i]) => i === v)) { const was = demoKey(); cfg.mode = v as Cfg['mode']; if (phase === 'lobby' && was !== demoKey()) startDemo(); } else if (k === 'track' && TRACKS.some((t) => t.id === v)) { cfg.track = v; if (phase === 'lobby') startDemo(); } else if (k === 'diff' && DIFFS.some(([i]) => i === v)) cfg.diff = v as Cfg['diff'];
    else if (k === 'start' && phase === 'lobby') return begin(); else if (k === 'resume' && phase === 'pause') return setPause(false); else if (k === 'next' && phase === 'results') return next(); else if (k === 'lobby') return toLobby(); else if (k === 'restart' && phase === 'pause') return startRace(false);
    saveCfg();
  }
  refresh();
}
const refresh = () => { if (phase === 'lobby') lobby(); publish(); };
setInterval(publish, 2000);

// ---------- Bàn phím ----------
const keys = new Set<string>();
addEventListener('keydown', (e) => {
  snd.unlock(); if (e.repeat) return; keys.add(e.code); if (['ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'KeyM') snd.mute(); if (e.code === 'KeyF') void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());
  if (e.code === 'KeyK' && phase === 'lobby') return toggleKb(); const kb = players.get(KB); if (phase === 'lobby' && kb && kbPick(kb, e.code)) { e.preventDefault(); return; }
  if (e.code === 'Escape' || e.code === 'KeyP') { if (phase === 'race' && !loading) setPause(true); else if (phase === 'pause') setPause(false); }
  if (e.code === 'Enter') { if (phase === 'race' && fly > 0) skipFly(); else if (phase === 'lobby') begin(); else if (phase === 'results') next(); }
});
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear()); addEventListener('pointerdown', () => snd.unlock());
function toggleKb() { if (players.has(KB)) players.delete(KB); else if (players.size < 4) { const used = new Set(list().map((q) => q.char)); players.set(KB, { slot: KB, id: 'kb', name: '', char: CHARACTERS.find((c) => !used.has(c.id))!.id, kart: 'guoc', step: 0, conn: true, x: 0, b: 0, latch: 0, last: 0, ping: 0, sent: '' }); } refresh(); }
/** Người chơi bàn phím di chuyển con trỏ; lưới 4 cột, riêng chọn thú khi 2 người là 6 cột */
function kbPick(p: Player, c: string) {
  if (c === 'Backspace' || c === 'Escape') { if (p.step) command(p, 'back', ''); return true; } if (p.step === 2) return false; if (c === 'Enter' || c === 'Space') { command(p, 'ok', ''); return true; }
  const col = !p.step && players.size === 2 ? 6 : 4, d = ({ ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1, ArrowUp: -col, KeyW: -col, ArrowDown: col, KeyS: col } as Record<string, number>)[c]; if (!d) return false; const L: { id: string }[] = p.step ? KARTS : CHARACTERS; let i = L.findIndex((q) => q.id === (p.step ? p.kart : p.char));
  const used = new Set(p.step ? [] : list().filter((q) => q !== p).map((q) => q.char as string)); for (let n = 0; n < L.length; n++) { i = (i + (n ? Math.sign(d) : d) + L.length) % L.length; if (!used.has(L[i].id)) break; } command(p, p.step ? 'kart' : 'char', L[i].id); snd.blip(true); return true;
}
function readKb() { const p = players.get(KB); if (!p) return; const h = (...c: string[]) => c.some((k) => keys.has(k)); p.x = +h('ArrowRight', 'KeyD') - +h('ArrowLeft', 'KeyA'); p.b = (h('ArrowUp', 'KeyW') ? BIT.gas : 0) | (h('ArrowDown', 'KeyS') ? BIT.brake : 0) | (h('Space') ? BIT.drift : 0) | (h('ShiftLeft', 'ShiftRight', 'KeyE') ? BIT.item : 0) | (h('KeyQ') ? BIT.look : 0); p.latch |= p.b; }

// ---------- Cuộc đua ----------
const kartOf = (p: Player): Kart | undefined => (demo ? undefined : race?.karts.find((k) => k.e.human && k.e.slot === p.slot));
function build(r: Race) { view?.dispose(); race = r; view = new View(r, renderer); view.tilt = prefs.roll; post.bloom.strength = view.world.th === 'hoian' ? 0.2 : 0.3; renderer.toneMappingExposure = view.world.look.exposure; renderer.shadowMap.needsUpdate = true; acc = 0; }
let botOff = 0; // đổi dàn máy mỗi lần xuất phát, giữ nguyên trong một giải đấu
const bots = (used: Set<string>, n: number): Entrant[] => CHARACTERS.map((_, i) => CHARACTERS[(i + botOff) % 12]).filter((c) => !used.has(c.id)).slice(0, n).map((c) => ({ char: c.id, kart: KARTS[(CHARACTERS.indexOf(c) * 3 + 1) % KARTS.length].id, human: false, slot: -1, name: c.name }));
const demoKey = () => (cfg.mode === 'rice' ? 'rice' : cfg.track);
function startDemo() { demo = true; build(new Race({ mode: cfg.mode === 'rice' ? 'rice' : 'race', track: trackById(cfg.track), laps: 99, diff: 'normal', seed: 5, entrants: bots(new Set(), 8) })); race.time = -0.05; huds.replaceChildren(); snd.play('menu'); }
const allReady = () => players.size > 0 && list().every((p) => p.step === 2);
function begin() { if (!allReady() || loading) return; botOff = Math.floor(Math.random() * 12); cup = cfg.mode === 'cup' ? { i: 0, pts: new Map() } : null; startRace(); }
/** Rèm mở khi chuyển cảnh, chỉ là hình phủ nên không làm chậm trận */
function curtain() { const c = el('div', 'curtain'); c.addEventListener('animationend', (e) => { if (e.pseudoElement === '::before') c.remove(); }); setTimeout(() => c.remove(), 1200); document.body.append(c); }
const raceName = () => (cfg.mode === 'rice' ? { name: 'Giành Lúa', desc: 'Hai phút trong sân rơm, ai giữ nhiều bông lúa vàng nhất thì thắng' } : cup ? TRACKS[cup.i] : trackById(cfg.track));
function skipFly() { fly = 0; huds.classList.remove('hide'); ui.replaceChildren(); curtain(); }
function startFly() { fly = FLY_T; huds.classList.add('hide'); const n = raceName(), d = el('div', '', ...(cup ? [el('small', '', `Chặng ${cup.i + 1}/${TRACKS.length}`)] : []), el('b', '', n.name), el('span', '', n.desc)); ui.replaceChildren(el('div', 'fly', d, el('p', '', 'Bấm ĐỒ hoặc phím cách để bỏ qua'))); }
function startRace(intro = true) {
  const ps = list(), used = new Set<string>(ps.map((p) => p.char)), def = cup ? TRACKS[cup.i] : trackById(cfg.track); phase = 'race'; loading = true; acc = 0; fly = 0; { const n = raceName(), l = el('div', 'load'); if (cfg.mode !== 'rice') l.append(pic('tracks', def.id)); l.append(el('div', '', el('b', '', n.name), 'Đang dựng đường đua…', el('i'))); ui.replaceChildren(l); } publish();
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (phase !== 'race') { loading = false; return; }
    demo = false; loading = false; build(new Race({ mode: cfg.mode === 'rice' ? 'rice' : 'race', track: def, laps: 3, diff: cfg.diff, seed: (Math.random() * 1e9) | 0, entrants: [...bots(used, 8 - ps.length), ...ps.map((p) => ({ char: p.char, kart: p.kart, human: true, slot: p.slot, name: nameOf(p) }))] }));
    for (const p of ps) { p.sent = ''; p.latch = 0; kartOf(p)!.auto = !p.conn; } makeHuds(); ui.replaceChildren(); if (intro) startFly(); else huds.classList.remove('hide'); curtain(); last = performance.now(); snd.play(cfg.mode === 'rice' ? 'arena' : def.theme);
  }));
}
function setPause(on: boolean) {
  for (const p of players.values()) p.sent = ''; // tay cầm dựng lại nút sau khi tạm dừng nên cần gửi lại món đồ đang giữ
  phase = on ? 'pause' : 'race'; ui.replaceChildren(); if (on) { const row = el('div', 'row'); row.append(btn('Chơi tiếp', true, () => setPause(false)), btn('Đua lại', false, () => startRace(false)), btn('Về phòng chờ', false, toLobby)); const opt = el('div', 'row opt'), tg = () => opt.replaceChildren(btn(`Nghiêng khung hình khi cua: ${prefs.roll ? 'bật' : 'tắt'}`, false, () => { setRoll(!prefs.roll); tg(); }), btn(`Âm thanh: ${snd.muted ? 'tắt' : 'bật'}`, false, () => { snd.mute(); tg(); })); tg(); ui.append(el('div', 'panel', el('div', 'card', el('h2', '', 'Tạm dừng'), row, opt))); snd.engines([]); } else if (fly > 0) { const f = fly; startFly(); fly = f; } publish();
}
function toLobby() { phase = 'lobby'; cup = null; fly = 0; huds.classList.remove('hide'); curtain(); for (const p of list()) { if (!p.conn) { players.delete(p.slot); tx({ t: 'drop', s: p.slot }); } } snd.engines([]); startDemo(); refresh(); }
function next() { if (cup && cup.i < TRACKS.length - 1) { cup.i++; startRace(); } else if (cup) toLobby(); else startRace(false); }
let podium: { char: CharId; color: string }[] = [];
const portrait = (c: string) => { const i = el('img') as HTMLImageElement; i.src = asset(`chars/${c}.png`); i.alt = ''; return i; };
const fmt = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
function results() {
  acc = 0; // khung hình bị khựng để dư bước, không xóa thì điểm bị cộng lặp
  phase = 'results'; snd.engines([]); snd.play('menu'); huds.replaceChildren(); curtain(); const card = el('div', 'card'), last_ = !!cup && cup.i === TRACKS.length - 1, key = (k: Kart) => k.e.char;
  if (cup) race.order.forEach((k, i) => cup!.pts.set(key(k), (cup!.pts.get(key(k)) ?? 0) + PTS[i])); const ord = cup ? [...race.order].sort((a, b) => cup!.pts.get(key(b))! - cup!.pts.get(key(a))!) : race.order;
  card.append(el('h2', '', cup ? (last_ ? `Vô địch: ${ord[0].e.name}` : `Giải đấu: chặng ${cup.i + 1}/${TRACKS.length}`) : `${ord[0].e.name} về nhất!`));
  podium = ord.slice(0, 3).map((k) => ({ char: k.e.char, color: k.e.human ? SLOT_COLORS[k.e.slot] : '#8d86a0' }));
  ord.forEach((k, i) => { const r = el('div', 'res' + (k.e.human ? ' me' : ''), el('span', '', `${i + 1}`), portrait(k.e.char), el('span', '', k.e.name), el('span', '', race.mode === 'rice' ? `${k.rice} bông` : k.finished ? fmt(k.finished) : '—'), el('span', 'pt', cup ? `${cup.pts.get(key(k))} đ` : '')); r.style.setProperty('--d', `${0.15 + (ord.length - i) * 0.07}s`); if (k.e.human) r.style.setProperty('--c', SLOT_COLORS[k.e.slot]); card.append(r); });
  const row = el('div', 'row'); row.append(btn(cup ? (last_ ? 'Kết thúc' : 'Chặng tiếp theo') : 'Đua lại', true, next), btn('Về phòng chờ', false, toLobby)); card.append(row); ui.replaceChildren(el('div', 'panel side2', card)); publish();
}

// ---------- Phòng chờ ----------
const stage = new Stage(), cardEls = new Map<number, HTMLElement>(), rectsOf = new Map<number, [number, number, number, number]>();
const measure = () => { rectsOf.clear(); for (const [s, e] of cardEls) { const r = e.getBoundingClientRect(); rectsOf.set(s, [r.left / innerWidth, r.top / innerHeight, r.width / innerWidth, r.height / innerHeight]); } }; addEventListener('resize', () => requestAnimationFrame(measure));
const pic = (dir: string, id: string) => { const i = el('img') as HTMLImageElement; i.src = asset(`${dir}/${id}.${dir === 'tracks' ? 'jpg' : 'png'}`); i.alt = ''; return i; };
const tagOf = (p: Player) => (p.slot === KB ? 'BP' : `P${p.slot + 1}`);
const qrMemo: Record<string, Promise<string>> = {};
function qrBox(small: boolean) {
  const qr = el('div', 'qr' + (small ? ' sm' : ''), el('h2', '', small ? 'Thêm người chơi' : 'Quét để làm tay cầm')); if (!room.code) { qr.append(el('p', '', 'Đang tạo phòng…')); return qr; }
  const i = el('img') as HTMLImageElement; void (qrMemo[room.url] ??= QR.toDataURL(room.url, { margin: 1, width: 640, color: { dark: '#2a1a3a', light: '#ffffff' } })).then((u) => (i.src = u)); i.alt = 'Mã QR vào phòng'; qr.append(i); if (small) return qr;
  if (ONLINE) qr.append(el('p', '', 'Mở Camera iPhone, quét mã rồi bấm vào liên kết. Nên dùng chung Wi-Fi với máy này để lái không bị trễ.')); else qr.append(el('div', 'code', room.code), el('p', '', `iPhone phải cùng Wi-Fi với máy này. ${room.url.replace(/\/c\?.*/, '')}`)); return qr;
}
/** Sơ đồ vòng đua: đường trắng, mũi tên vàng là vạch xuất phát và chiều chạy */
function mapSvg() {
  const { path, box: [x0, x1, z0, z1] } = view.world.mini, W = x1 - x0 + 40, H = z1 - z0 + 40, d = path.map(([x, z], i) => `${i ? 'L' : 'M'}${(x - x0 + 20).toFixed(1)} ${(z - z0 + 20).toFixed(1)}`).join('') + 'Z', [a, b] = path, e = el('div', 'map');
  e.innerHTML = `<svg viewBox="0 0 ${W} ${H}"><path d="${d}" stroke="#1b1428" stroke-width="22"/><path d="${d}" stroke="#fff" stroke-width="12"/><g transform="translate(${a[0] - x0 + 20} ${a[1] - z0 + 20}) rotate(${(Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI})"><path d="M20 0L-12 -15L-12 15Z" style="fill:#ffc83a" stroke="#1b1428" stroke-width="5"/></g></svg>`; return e;
}
let liveEl: HTMLElement | null = null;
/** Màn chọn đường: thẻ ảnh từng đường, khung lớn chiếu trực tiếp máy chạy thử */
function setup(ps: Player[]) {
  const rice = cfg.mode === 'rice', cup = cfg.mode === 'cup', set = (f: () => void) => { const was = demoKey(); f(); saveCfg(); if (demoKey() !== was) startDemo(); refresh(); }, cards = el('div', 'tracks' + (rice ? ' off' : cup ? ' all' : ''));
  TRACKS.forEach((t, i) => { const c = btn('', false, () => set(() => { cfg.track = t.id; if (rice) cfg.mode = 'quick'; })); c.className = 'tk' + (!rice && t.id === cfg.track && !cup ? ' on' : ''); c.append(pic('tracks', t.id), el('b', '', (cup ? `${i + 1}. ` : '') + t.name)); cards.append(c); });
  const o = el('div', 'opts'), row = (n: string, items: (readonly [string, string])[], cur: string, f: (v: string) => void) => { const r = el('div', 'row', el('span', '', n)); items.forEach(([v, t]) => r.append(btn(t, v === cur, () => set(() => f(v))))); o.append(r); }; row('Chế độ', MODES, cfg.mode, (v) => (cfg.mode = v as Cfg['mode'])); row('Đối thủ', DIFFS, cfg.diff, (v) => (cfg.diff = v as Cfg['diff'])); row('Khung hình', [['1', 'Nghiêng khi cua'], ['0', 'Luôn thẳng']], prefs.roll ? '1' : '0', (v) => setRoll(v === '1'));
  const def = trackById(cfg.track), len = race.track ? Math.round(race.track.len / 10) * 10 : 0, up = race.track ? Math.max(...race.track.samples.map((p) => p.y)) - Math.min(...race.track.samples.map((p) => p.y)) : 0;
  liveEl = el('div', 'live'); if (!rice) liveEl.append(mapSvg()); liveEl.append(el('div', 'cap', el('b', '', rice ? 'Giành Lúa' : def.name), el('span', '', rice ? 'Hai phút trong sân rơm, ai giữ nhiều bông lúa vàng nhất thì thắng' : def.desc)));
  const go = btn('XUẤT PHÁT', false, begin), kb = players.get(KB), side = el('div', 'right', o); go.className = 'go'; side.append(el('p', '', cup ? 'Đua lần lượt cả 5 vùng miền, cộng điểm tìm nhà vô địch.' : rice ? 'Trúng đòn là rơi lúa!' : `3 vòng, mỗi vòng ${len} m${up > 3 ? `, chênh cao ${Math.round(up)} m` : ''}.`));
  side.append(el('div', 'who', ...ps.map((p) => { const d = el('div', '', pic('chars', p.char), el('span', '', nameOf(p))); d.style.setProperty('--c', SLOT_COLORS[p.slot]); return d; }))); const f = el('div', 'fin', go); if (kb) f.append(btn('Đổi xe', false, () => command(kb, 'back', ''))); side.append(f); if (ps.length < 4) side.append(qrBox(true));
  return el('div', 'setup', cards, liveEl, side);
}
const logo = () => { let n = 0; const h = el('h1', 'logo', ...['ĐUA', 'XE', 'GÀ'].map((w) => el('span', '', ...[...w].map((c) => { const i = el('i', '', c); i.style.setProperty('--r', `${[-5, 3, -2, 4, -4, 5, -3][n]}deg`); i.style.setProperty('--d', `${n++ * 0.07}s`); return i; })))); h.setAttribute('aria-label', 'Đua Xe Gà'); return h; };
function lobby() {
  liveEl = null;
  const ps = list(); cardEls.clear(); if (!ps.length) { rectsOf.clear(); const k = btn('Chơi bằng bàn phím', false, toggleKb); k.className = 'go'; ui.replaceChildren(el('div', 'hello', el('div', '', logo(), el('p', '', 'Mỗi người một iPhone, cả nhà chung một màn hình'), k), qrBox(false))); return; }
  // Mỗi người một ô riêng, như lúc đua
  const wrap = el('div', `panes n${ps.length}`);
  for (const p of ps) {
    const kart = p.step > 0, L: { id: string; name: string; tag: string }[] = kart ? KARTS : CHARACTERS, cur = L.findIndex((q) => q.id === (kart ? p.kart : p.char)), per = kart ? 8 : 12, page = Math.floor(cur / per), mine = p.slot === KB && p.step < 2, c = charById(p.char), k = kartById(p.kart), pane = el('div', 'pane' + (p.step === 2 ? ' done' : '')); pane.style.setProperty('--c', SLOT_COLORS[p.slot]);
    const g = el('div', kart ? 'grid' : 'grid g3'); for (const q of L.slice(page * per, page * per + per)) { const own = !kart && ps.find((o) => o !== p && o.char === q.id), cell = el('div', 'cell' + (q === L[cur] ? ' on' : own ? ' off' : ''), pic(kart ? 'karts' : 'chars', q.id)); if (own) { const t = el('i', '', tagOf(own)); t.style.background = SLOT_COLORS[own.slot]; cell.append(t); } else if (mine) { cell.style.cursor = 'pointer'; cell.onclick = () => { snd.unlock(); command(p, kart ? 'kart' : 'char', q.id); }; } g.append(cell); }
    const st = el('div', 'stats'); for (const [s, t] of STATS) { const b = el('i'); b.style.width = ((kart ? mix(c, k, s) : c[s]) / 5) * 100 + '%'; st.append(el('span', '', t), el('div', '', b)); }
    const side = el('div', 'side', el('div', 'hd', el('em', '', tagOf(p)), el('span', '', kart ? 'Chọn xe' : 'Chọn tay đua')), el('div', 'nm3', el('b', '', L[cur].name), el('small', '', L[cur].tag)), g);
    if (L.length > per) { const d = el('div', 'dots'); for (let n = 0; n < L.length / 8; n++) { const o = el('i', n === page ? 'on' : ''); if (mine) { o.style.cursor = 'pointer'; o.onclick = () => command(p, 'kart', L[n * 8 + (cur % 8)].id); } d.append(o); } side.append(d); }
    side.append(st); if (mine) { const b = el('div', 'bar'); if (kart) b.append(btn('Quay lại', false, () => command(p, 'back', ''))); b.append(btn('Chọn', true, () => command(p, 'ok', ''))); side.append(b); }
    pane.append(side, el('div', 'strip', el('span', '', nameOf(p) + (kart ? ` · ${c.name}` : '')), el('span', '', p.ping ? `${p.ping} ms` : ''))); if (p.step === 2) pane.append(el('div', 'rdy', 'SẴN SÀNG!')); cardEls.set(p.slot, pane); wrap.append(pane);
  }
  if (ps.length === 3) wrap.append(el('div', 'join', qrBox(false))); ui.replaceChildren(wrap); if (ps.length < 3) ui.append(qrBox(true));
  if (allReady()) ui.replaceChildren(setup(ps));
  measure();
}

// ---------- HUD ----------
interface Hud { k: Kart; root: HTMLElement; q: Record<string, HTMLElement>; g: CanvasRenderingContext2D; msg: number; v: Record<string, string> }
let hs: Hud[] = [], big: HTMLElement;
const rects = (n: number): [number, number, number, number][] => n <= 1 ? [[0, 0, 1, 1]] : n === 2 ? [[0, 0, 1, 0.5], [0, 0.5, 1, 0.5]] : [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]];
function makeHuds() {
  const ks = list().map(kartOf).filter((k) => !!k), R = rects(ks.length); huds.replaceChildren(); hs = ks.map((k, i) => {
    const root = el('div', 'hud'), q: Record<string, HTMLElement> = {}; root.append(el('div', 'wind')); for (const n of ['rk', 'lp', 'it', 'sp', 'dr', 'nm', 'msg', 'warn']) { q[n] = el('div', n + (n === 'lp' || n === 'sp' ? ' pill' : n === 'msg' || n === 'warn' ? ' st' : '')); root.append(q[n]); } q.bar = el('i'); q.dr.append(q.bar); q.nm.textContent = k.e.name; root.style.setProperty('--c', SLOT_COLORS[k.e.slot]); q.nm.hidden = ks.length < 2;
    const c = document.createElement('canvas'); c.width = c.height = 240; root.append(el('div', 'mp', c)); const [x, y, w, h] = R[i]; Object.assign(root.style, { left: x * 100 + '%', top: y * 100 + '%', width: w * 100 + '%', height: h * 100 + '%', fontSize: h * (ks.length === 1 ? 2.5 : 3.3) + 'vh', boxShadow: ks.length > 1 ? 'inset 0 0 0 .18em #1b1428' : '' }); huds.append(root); return { k, root, q, g: c.getContext('2d')!, msg: 0, v: {} };
  });
  if (ks.length === 3) { const c = document.createElement('canvas'); c.width = c.height = 480; const root = el('div', 'hud', c); Object.assign(root.style, { left: '50%', top: '50%', width: '50%', height: '50%', background: '#1b1428' }); Object.assign(c.style, { inset: '5% auto auto 50%', transform: 'translateX(-50%)', height: '90%', width: 'auto' }); huds.append(root); extra = c.getContext('2d')!; } else extra = null;
  big = el('div', 'big'); huds.append(big);
}
let extra: CanvasRenderingContext2D | null = null;
const set = (h: Hud, n: string, v: string) => { if (h.v[n] !== v) { h.v[n] = v; h.q[n].textContent = v; } };
function say(h: Hud, t: string, d = 1.4) { h.q.msg.textContent = t; h.q.msg.classList.remove('in'); void h.q.msg.offsetWidth; h.q.msg.classList.add('in'); h.msg = d; }
const faces = new Map<string, HTMLImageElement>(), face = (c: string) => faces.get(c) ?? faces.set(c, portrait(c)).get(c)!;
function mini(g: CanvasRenderingContext2D, me: Kart | null) {
  const S = g.canvas.width, m = view.world.mini, [a, b, c, d] = m.box, sc = (S * 0.84) / Math.max(b - a, d - c), X = (x: number) => S / 2 - (x - (a + b) / 2) * sc, Y = (z: number) => S / 2 - (z - (c + d) / 2) * sc; g.clearRect(0, 0, S, S); g.lineJoin = 'round';
  g.beginPath(); if (m.path.length) m.path.forEach(([x, z], i) => (i ? g.lineTo(X(x), Y(z)) : g.moveTo(X(x), Y(z)))); else g.arc(S / 2, S / 2, 56 * sc, 0, 7); g.closePath(); g.strokeStyle = '#2a1a3a'; g.lineWidth = S * 0.07; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = S * 0.04; g.stroke();
  if (m.path.length) { const [[x0, z0], [x1, z1]] = m.path; g.save(); g.translate(X(x0), Y(z0)); g.rotate(Math.atan2(-(z1 - z0), -(x1 - x0))); g.fillStyle = '#e2452f'; g.fillRect(-S * 0.012, -S * 0.045, S * 0.024, S * 0.09); g.restore(); }
  for (const k of [...race.order].sort((p, q) => +(p === me) - +(q === me) || +p.e.human - +q.e.human)) { const r = S * (k === me ? 0.082 : k.e.human ? 0.066 : 0.032), x = X(k.x), y = Y(k.z); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = k.e.human ? SLOT_COLORS[k.e.slot] : '#8d86a0'; g.fill(); g.strokeStyle = k === me ? '#ffe27a' : '#2a1a3a'; g.lineWidth = S * 0.016; g.stroke(); const f = k.e.human && face(k.e.char); if (f && f.complete && f.naturalWidth) { const w = f.naturalWidth, z = r * 1.15; g.drawImage(f, w * 0.19, w * 0.06, w * 0.62, w * 0.56, x - z, y - z * 0.95, z * 2, z * 1.8); } }
}
const root = (h: Hud) => h.root;
let frame = 0;
function updateHud(dt: number) {
  frame++; hs.forEach((h, i) => {
    const k = h.k, q = h.q, rice = race.mode === 'rice'; const rk = `${k.rank}`; if (h.v.rk !== rk) { const first = !h.v.rk; h.v.rk = rk; q.rk.className = `rk p${Math.min(4, k.rank)}`; void q.rk.offsetWidth; if (!first) q.rk.classList.add('chg'); q.rk.replaceChildren(el('b', '', rk), el('small', 'st', `/${race.karts.length}`)); } root(h).classList.toggle('bst', k.boost > 0 && !k.finished);
    const a0 = rice ? `${k.rice}` : `Vòng ${Math.min(race.laps, Math.max(1, k.lap + 1))}/${race.laps}`, b0 = rice ? `còn ${Math.max(0, Math.ceil(race.left))} giây` : fmt(Math.max(0, k.finished || race.time)); if (h.v.lp !== a0) { h.v.lp = a0; q.lp.replaceChildren(...(rice ? [pic('items', 'lua')] : []), el('b', '', a0), el('span', '', b0)); } else q.lp.lastElementChild!.textContent = b0;
    const sp = `${Math.round(Math.abs(k.v) * 3.2)}`; if (h.v.sp !== sp) { h.v.sp = sp; q.sp.replaceChildren(sp, el('small', '', ' km/h')); }
    const it = k.roll > 0 ? ITEM_IDS[Math.floor(race.time * 12) % 6] : k.item ? k.item + (k.itemN > 1 ? `|${k.itemN}` : '') : ''; if (h.v.it !== it) { h.v.it = it; const [a, n] = it.split('|'); q.it.classList.toggle('has', !!k.item); q.it.replaceChildren(...(a ? [pic('items', a)] : []), ...(n ? [el('b', 'st', '×' + n)] : [])); } q.it.classList.toggle('roll', k.roll > 0);
    q.dr.style.opacity = k.drifting ? '1' : '0'; q.bar.style.width = Math.min(100, (k.charge / DRIFT_T[2]) * 100) + '%'; q.bar.style.background = TIER[k.tier];
    if (h.msg > 0 && (h.msg -= dt) <= 0) q.msg.textContent = ''; const wrong = race.track && !k.finished && k.v > 6 && Math.cos(k.h - race.track.at(k.loc.i).h) < -0.4, p = players.get(k.e.slot); set(h, 'warn', p && !p.conn ? 'Mất kết nối, máy lái giúp…' : wrong ? 'Ngược chiều!' : '');
    if ((frame + i) % 4 === 0) mini(h.g, k);
  }); if (extra && frame % 4 === 0) mini(extra, null);
}
const FEEL: Record<string, string> = { hit: 'hit', wall: 'wall', bump: 'wall', boost: 'boost', tier: 'tier', item: 'item', rice: 'item', land: 'wall', block: 'item', finish: 'finish' };
function pump() {
  for (const e of race.evs) {
    if (demo) { view.event(e); continue; } view.event(e); const h = hs.find((q) => q.k.id === e.k); snd.event(e, !!h);
    if (e.t === 'count' || e.t === 'go') { big.replaceChildren(el('span', e.t === 'go' ? 'st g' : 'st', e.t === 'go' ? 'CHẠY!' : `${e.v}`)); if (e.t === 'go') setTimeout(() => big.replaceChildren(), 800); tx({ t: 'all', m: { t: 'f', k: e.t, v: e.v } }); }
    if (!h) continue; const f = FEEL[e.t]; if (f) to(h.k.e.slot, { t: 'f', k: f, v: Math.round(e.v * 100) / 100 });
    if (e.t === 'lap') { say(h, e.v === race.laps ? 'VÒNG CUỐI!' : `Vòng ${e.v}`); if (e.v === race.laps) snd.fast = 1.14; } else if (e.t === 'finish') say(h, e.v === 1 ? 'VỀ NHẤT!' : `Hạng ${e.v}`, 9); else if (e.t === 'draft') say(h, 'Núp gió!', 0.8); else if (e.t === 'block') say(h, 'Đỡ được!', 0.8); else if (e.t === 'item' && e.id) say(h, ITEMS[e.id].name, 0.9);
  }
  race.evs = [];
}

// ---------- Vòng lặp ----------
let last = performance.now(), avg = 1 / 60, scale = 1, slow = 0; const stats = { fps: 60, ms: 0 };
function size() { const w = innerWidth, h = innerHeight; const pr = Math.min(devicePixelRatio, 1.75, Math.sqrt(3.6e6 / (w * h))) * scale; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); post.size(w, h, pr); } addEventListener('resize', size); size();
const STEP = 1 / 60; let benching = false;
function loop(now: number) {
  requestAnimationFrame(loop); if (!race || benching) return; const raw = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now; const run = !loading && (phase === 'race' || demo), dt = run ? raw : 0;
  avg += (raw - avg) * 0.05; stats.fps = 1 / avg; slow = avg > 1 / 48 ? slow + raw : 0; if (slow > 2.5 && !document.hidden && (post.samples > 2 || scale > 0.55)) { /* máy đuối: giảm khử răng cưa trước, rồi mới giảm độ nét */ if (post.samples > 2) post.samples = 2; else scale *= 0.85; slow = 0; avg = 1 / 60; size(); }
  acc += dt; readKb();
  if (fly > 0 && phase === 'race' && !loading) { acc = 0; fly -= raw; for (const p of players.values()) { if ((p.b | p.latch) & (BIT.item | BIT.drift)) fly = 0; p.latch = 0; } if (fly <= 0) skipFly(); }
  while (acc >= STEP) {
    acc -= STEP; if (!demo) for (const p of players.values()) { const k = kartOf(p); if (!k || k.auto || k.finished) continue; if (p.slot !== KB && now - p.last > 1500) { p.x = 0; p.b = 0; } const b = p.b | p.latch; p.latch = 0; k.inp = { ...noInput(), x: p.x, gas: !!(b & BIT.gas), brake: !!(b & BIT.brake), drift: !!(b & BIT.drift), item: !!(b & BIT.item), look: !!(b & BIT.look) }; }
    race.step(STEP); pump(); if (race.done && !demo) { results(); break; }
  }
  const a = acc / STEP; view.update(dt, a); const W = innerWidth, H = innerHeight, ids = demo ? [race.order[2].id] : hs.map((h) => h.k.id), R = rects(ids.length); renderer.info.autoReset = false; renderer.info.reset();
  post.grade((phase === 'lobby' && !liveEl && rectsOf.size) || phase === 'results' ? NEUTRAL : GRADES[view.world.th]);
  const shots = ids.map((id, i) => ({ scene: view.world.scene, cam: view.camera(id, (R[i][2] * W) / (R[i][3] * H), dt, a) as THREE.Camera, r: R[i], pre: () => view.mood(id, R[i][3] * H * renderer.getPixelRatio()) }) as Shot); if (phase === 'lobby' && liveEl) { const b = liveEl.getBoundingClientRect(), r: Shot['r'] = [b.left / W, b.top / H, b.width / W, b.height / H]; if (b.width) { shots[0].cam = view.camera(ids[0], b.width / b.height, 0, a); shots[0].r = r; } } else if (phase === 'lobby' && rectsOf.size) shots.splice(0, 9, ...stage.shots(list().map((p) => ({ slot: p.slot, char: p.char, kart: p.kart, driverOnly: p.step === 0, color: SLOT_COLORS[p.slot], done: p.step === 2 })), rectsOf, view.world.env.texture, W / H, dt));
  if (fly > 0) shots.splice(0, 9, { scene: view.world.scene, ...view.intro(1 - fly / FLY_T, W / H), r: [0, 0, 1, 1] }); else if (phase === 'results') shots.splice(0, 9, stage.podium(podium, view.world.env.texture, W / H, raw));
  post.render(shots);
  if (!demo) { updateHud(dt); if (phase === 'race' && fly <= 0) snd.engines(hs.map((h) => h.k)); for (const h of hs) { const p = players.get(h.k.e.slot); if (!p) continue; const m = JSON.stringify({ t: 'h', it: h.k.item ? ITEMS[h.k.item].icon : '', id: h.k.item ?? '', n: h.k.itemN, rk: h.k.rank, lp: race.mode === 'rice' ? `${h.k.rice} bông` : `${Math.min(race.laps, Math.max(1, h.k.lap + 1))}/${race.laps}` }); if (m !== p.sent) { p.sent = m; to(p.slot, JSON.parse(m)); } } }
  stats.ms = performance.now() - now;
}
document.addEventListener('visibilitychange', () => { if (document.hidden && phase === 'race' && !loading) setPause(true); });
// Trang chụp chân dung nhân vật, dùng khi tạo ảnh trong public/chars
function portraits() {
  const out: Record<string, string> = {}; renderer.setPixelRatio(1); renderer.setSize(384, 384, false); renderer.setRenderTarget(null); renderer.setClearColor(0, 0); renderer.toneMappingExposure = 1;
  const snap = (key: string, v: ReturnType<typeof makeKart>, y: number, d: number, at: number, ry: number) => { const s = new THREE.Scene(); s.environment = view.world.env.texture; s.environmentIntensity = 0.6; s.add(v.root, new THREE.HemisphereLight('#ffffff', '#c8a890', 2)); const l = new THREE.DirectionalLight('#fff4dd', 2.8); l.position.set(3, 5, 6); s.add(l); v.root.rotation.y = ry; const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 50); cam.position.set(0, y, d); cam.lookAt(0, at, 0); renderer.render(s, cam); out[key] = canvas.toDataURL('image/png'); };
  for (const c of CHARACTERS) { const v = makeKart(c.id), a = new Actor(v, 0); v.stand(); a.standing = true; a.set('stand', 1); a.snap(); const tall = c.id === 'rong' || c.id === 'ngua'; snap('chars/' + c.id, v, 2, tall ? 7.2 : 6.6, tall ? 1.66 : 1.55, 0.35); }
  for (const k of KARTS) { const v = makeKart('ga', k.id); v.body.visible = v.head.visible = false; for (const o of v.legs) o.visible = false; v.wheels[0].rotation.y = v.wheels[1].rotation.y = 0.3; snap('karts/' + k.id, v, v.bike ? 2.2 : 3.4, v.bike ? 7.5 : 9.3, k.id === 'xichlo' ? 1.15 : k.id === 'cua' || k.id === 'voi' ? 0.95 : 0.72, v.bike ? 1.05 : 0.7); } 
  // Biểu tượng món đồ: cùng một khối 3D như trong đường đua, tự canh cho vừa khung
  renderer.setSize(192, 192, false); for (const [id, f] of Object.entries(MODELS)) { const s = new THREE.Scene(), o = new THREE.Mesh(f(), matte), b = (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere!), g = new THREE.Group(); o.position.copy(b.center).negate(); if (id === 'bun') o.scale.y = 1.4; g.add(o); g.rotation.set(id === 'lua' ? 0.1 : id === 'non' ? 0.42 : id === 'bun' ? 0.75 : 0.42, id === 'vit' ? 0.62 : id === 'qua' ? 0.6 : 0.2, id === 'non' ? -0.2 : id === 'mia' ? -0.1 : 0); s.environment = view.world.env.texture; s.environmentIntensity = 0.7; s.add(g, new THREE.HemisphereLight('#ffffff', '#d8b8a0', 2)); const l = new THREE.DirectionalLight('#fff4dd', 2.8); l.position.set(-3, 5, 6); s.add(l); const cam = new THREE.PerspectiveCamera(20, 1, 0.1, 60); cam.position.z = b.radius * (id === 'bun' ? 5.6 : id === 'dua' ? 6.6 : 6); renderer.render(s, cam); out['items/' + id] = canvas.toDataURL('image/png'); } size(); return out;
}
/** Bài đo: dựng cuộc đua cố định, vẽ nhiều khung ở 5 thời điểm rồi ép GPU xong việc để lấy thời gian thật */
async function bench(id: string, n: number) {
  benching = true; phase = 'race'; loading = true; ui.replaceChildren(); huds.replaceChildren(); hs = []; demo = false; cardEls.clear(); rectsOf.clear(); const t0 = performance.now();
  build(new Race({ mode: 'race', track: trackById(id), laps: 9, diff: 'normal', seed: 7, entrants: CHARACTERS.slice(0, 8).map((c, i) => ({ char: c.id, kart: KARTS[i * 2].id, human: false, slot: -1, name: c.name })) })); const made = performance.now() - t0;
  const gl = renderer.getContext(), px = new Uint8Array(4), R = rects(n), W = innerWidth, H = innerHeight, T: number[] = []; let tris = 0, calls = 0; const draw = (dt: number) => { view.update(dt, 1); post.render(R.slice(0, n).map((r, i) => ({ scene: view.world.scene, cam: view.camera(i, (r[2] * W) / (r[3] * H), dt, 1), r, pre: () => view.mood(i, r[3] * H * renderer.getPixelRatio()) }))); }, flush = () => { renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  post.grade(GRADES[view.world.th]); for (let k = 0; k < 5; k++) { for (let i = 0; i < 60 * (k ? 5 : 8); i++) { race.step(STEP); race.evs = []; if (i % 6 === 0) { view.update(0.1, 1); for (let q = 0; q < n; q++) view.camera(q, 1, 0.1, 1); } } for (let i = 0; i < 6; i++) draw(STEP); flush(); renderer.info.autoReset = false; renderer.info.reset(); draw(STEP); tris += renderer.info.render.triangles / 5; calls += renderer.info.render.calls / 5; flush(); const t = performance.now(); for (let i = 0; i < 24; i++) draw(STEP); flush(); T.push((performance.now() - t) / 24); await new Promise((r) => setTimeout(r, 60)); }
  const q = [...T].sort((a, b) => a - b); return { ms: q.reduce((a, b) => a + b) / 5, lo: q[0], hi: q[4], tris, calls: Math.round(calls), build: made };
}
Object.assign(window, { __g: { makeKart, Actor, bench, portraits, players, command, post, THREE, get view() { return view; }, stats, renderer, get race() { return race; }, get phase() { return phase; }, get code() { return room.code; }, get scale() { return scale; } } });
// Biển hiệu trong cảnh vẽ bằng canvas nên phải có phông trước khi dựng đường
void Promise.race([Promise.all(['Đường ế', 'DUA', 'Ăơ'].map((s) => document.fonts.load('800 40px "Baloo 2"', s))), new Promise((r) => setTimeout(r, 2500))]).catch(() => {}).then(() => { startDemo(); lobby(); connect(); requestAnimationFrame(loop); });
