import * as THREE from 'three';
import { Race, noInput, DRIFT_T, type Entrant, type Kart } from './sim/race.ts';
import { TRACKS, trackById } from './sim/track.ts';
import { CHARACTERS, charById, type CharId } from './sim/characters.ts';
import { ITEMS } from './sim/items.ts';
import { View, TIER } from './render/view.ts';
import { Post } from './render/soft.ts';
import { makeKart } from './render/animals.ts';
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

interface Player { slot: number; id: string; name: string; char: CharId; ready: boolean; conn: boolean; x: number; b: number; latch: number; last: number; ping: number; sent: string }
const KB = 4, players = new Map<number, Player>();
const store = <T,>(k: string, d: T): T => { try { return { ...d, ...JSON.parse(localStorage.getItem(k) ?? '{}') }; } catch { return d; } };
const cfg: Cfg = store('duaxega:cfg', { mode: 'quick', track: 'lang', diff: 'normal' });
const saveCfg = () => localStorage.setItem('duaxega:cfg', JSON.stringify(cfg));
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
  const m: PubState = { t: 's', phase, host: hs, cfg, more: !!cup && cup.i < TRACKS.length - 1, players: list().map((p) => ({ s: p.slot, name: nameOf(p), char: p.char, ready: p.ready, conn: p.conn })) };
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
    if (!p || p.id !== m.id) { const used = new Set(list().map((q) => q.char)); p = { slot: m.s, id: m.id, name: m.name ?? '', char: CHARACTERS.find((c) => !used.has(c.id))!.id, ready: false, conn: true, x: 0, b: 0, latch: 0, last: 0, ping: 0, sent: '' }; players.set(m.s, p); }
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
  else if (k === 'ready') p.ready = !p.ready;
  else if (k === 'pause' && phase === 'race' && !loading) return setPause(true);
  else if (host) {
    if (k === 'mode' && MODES.some(([i]) => i === v)) cfg.mode = v as Cfg['mode']; else if (k === 'track' && TRACKS.some((t) => t.id === v)) { cfg.track = v; if (phase === 'lobby') startDemo(); } else if (k === 'diff' && DIFFS.some(([i]) => i === v)) cfg.diff = v as Cfg['diff'];
    else if (k === 'start' && phase === 'lobby') return begin(); else if (k === 'resume' && phase === 'pause') return setPause(false); else if (k === 'next' && phase === 'results') return next(); else if (k === 'lobby') return toLobby(); else if (k === 'restart' && phase === 'pause') return startRace();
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
  if (e.code === 'KeyK' && phase === 'lobby') toggleKb(); if (e.code === 'Escape' || e.code === 'KeyP') { if (phase === 'race' && !loading) setPause(true); else if (phase === 'pause') setPause(false); }
  if (e.code === 'Enter') { if (phase === 'lobby') begin(); else if (phase === 'results') next(); }
});
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear()); addEventListener('pointerdown', () => snd.unlock());
function toggleKb() { if (players.has(KB)) players.delete(KB); else if (players.size < 4) { const used = new Set(list().map((q) => q.char)); players.set(KB, { slot: KB, id: 'kb', name: '', char: CHARACTERS.find((c) => !used.has(c.id))!.id, ready: true, conn: true, x: 0, b: 0, latch: 0, last: 0, ping: 0, sent: '' }); } refresh(); }
function readKb() { const p = players.get(KB); if (!p) return; const h = (...c: string[]) => c.some((k) => keys.has(k)); p.x = +h('ArrowRight', 'KeyD') - +h('ArrowLeft', 'KeyA'); p.b = (h('ArrowUp', 'KeyW') ? BIT.gas : 0) | (h('ArrowDown', 'KeyS') ? BIT.brake : 0) | (h('Space') ? BIT.drift : 0) | (h('ShiftLeft', 'ShiftRight', 'KeyE') ? BIT.item : 0) | (h('KeyQ') ? BIT.look : 0); p.latch |= p.b; }

// ---------- Cuộc đua ----------
const kartOf = (p: Player): Kart | undefined => (demo ? undefined : race?.karts.find((k) => k.e.human && k.e.slot === p.slot));
function build(r: Race) { view?.dispose(); race = r; view = new View(r, renderer); post.bloom.strength = view.world.th === 'pho' ? 0.2 : 0.3; renderer.toneMappingExposure = view.world.look.exposure; renderer.shadowMap.needsUpdate = true; acc = 0; }
const bots = (used: Set<string>, n: number): Entrant[] => CHARACTERS.filter((c) => !used.has(c.id)).slice(0, n).map((c) => ({ char: c.id, human: false, slot: -1, name: c.name }));
function startDemo() { demo = true; build(new Race({ mode: 'race', track: trackById(cfg.track), laps: 99, diff: 'normal', seed: 5, entrants: bots(new Set(), 8) })); race.time = -0.05; huds.replaceChildren(); snd.play('menu'); }
function begin() { if (!players.size || loading) return; cup = cfg.mode === 'cup' ? { i: 0, pts: new Map() } : null; startRace(); }
function startRace() {
  const ps = list(), used = new Set<string>(ps.map((p) => p.char)), def = cup ? TRACKS[cup.i] : trackById(cfg.track); phase = 'race'; loading = true; acc = 0; ui.replaceChildren(el('div', 'load', 'Đang dựng đường đua…')); publish();
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (phase !== 'race') { loading = false; return; }
    demo = false; loading = false; build(new Race({ mode: cfg.mode === 'rice' ? 'rice' : 'race', track: def, laps: 3, diff: cfg.diff, seed: (Math.random() * 1e9) | 0, entrants: [...bots(used, 8 - ps.length), ...ps.map((p) => ({ char: p.char, human: true, slot: p.slot, name: nameOf(p) }))] }));
    for (const p of ps) { p.sent = ''; p.latch = 0; kartOf(p)!.auto = !p.conn; } makeHuds(); ui.replaceChildren(); last = performance.now(); snd.play(cfg.mode === 'rice' ? 'arena' : def.theme);
  }));
}
function setPause(on: boolean) {
  phase = on ? 'pause' : 'race'; ui.replaceChildren(); if (on) { const row = el('div', 'row'); row.append(btn('Chơi tiếp', true, () => setPause(false)), btn('Đua lại', false, startRace), btn('Về phòng chờ', false, toLobby)); ui.append(el('div', 'panel', el('div', 'card', el('h2', '', 'Tạm dừng'), row))); snd.engines([]); } publish();
}
function toLobby() { phase = 'lobby'; cup = null; for (const p of list()) { p.ready = p.slot === KB; if (!p.conn) { players.delete(p.slot); tx({ t: 'drop', s: p.slot }); } } snd.engines([]); startDemo(); refresh(); }
function next() { if (cup && cup.i < TRACKS.length - 1) { cup.i++; startRace(); } else if (cup) toLobby(); else startRace(); }
const portrait = (c: string) => { const i = el('img') as HTMLImageElement; i.src = asset(`chars/${c}.png`); i.alt = ''; return i; };
const fmt = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
function results() {
  phase = 'results'; snd.engines([]); snd.play('menu'); const card = el('div', 'card'), last_ = !!cup && cup.i === TRACKS.length - 1, key = (k: Kart) => k.e.char;
  if (cup) race.order.forEach((k, i) => cup!.pts.set(key(k), (cup!.pts.get(key(k)) ?? 0) + PTS[i])); const ord = cup ? [...race.order].sort((a, b) => cup!.pts.get(key(b))! - cup!.pts.get(key(a))!) : race.order;
  card.append(el('h2', '', cup ? (last_ ? `🏆 Vô địch: ${ord[0].e.name}` : `Giải đấu: chặng ${cup.i + 1}/${TRACKS.length}`) : `🏁 ${ord[0].e.name} về nhất!`));
  ord.forEach((k, i) => { const r = el('div', 'res' + (k.e.human ? ' me' : ''), el('span', '', `${i + 1}`), portrait(k.e.char), el('span', '', k.e.name), el('span', '', race.mode === 'rice' ? `${k.rice} bông` : k.finished ? fmt(k.finished) : '—'), el('span', 'pt', cup ? `${cup.pts.get(key(k))} đ` : '')); if (k.e.human) r.style.setProperty('--c', SLOT_COLORS[k.e.slot]); card.append(r); });
  const row = el('div', 'row'); row.append(btn(cup ? (last_ ? 'Kết thúc' : 'Chặng tiếp theo') : 'Đua lại', true, next), btn('Về phòng chờ', false, toLobby)); card.append(row); ui.replaceChildren(el('div', 'panel', card)); publish();
}

// ---------- Phòng chờ ----------
function lobby() {
  const L = el('div', 'left'), slots = el('div', 'slots'), ps = list(); L.append(el('h1', '', 'ĐUA XE GÀ'));
  for (let i = 0; i < 4; i++) { const p = ps[i]; if (!p) { slots.append(el('div', 'slot e', i === ps.length ? 'Quét QR để vào' : 'Trống')); continue; } const c = charById(p.char), s = el('div', 'slot', el('i', '', p.slot === KB ? '⌨' : `P${p.slot + 1}`), portrait(p.char), el('b', '', nameOf(p)), el('small', '', c.name + (p.ping ? ` · ${p.ping} ms` : ''))); if (p.ready) s.append(el('em', '', 'Sẵn sàng')); s.style.setProperty('--c', SLOT_COLORS[p.slot]); if (p.slot === KB) { s.style.cursor = 'pointer'; s.title = 'Bấm để đổi nhân vật'; s.onclick = () => { const used = new Set(ps.filter((q) => q !== p).map((q) => q.char)); let n = CHARACTERS.findIndex((q) => q.id === p.char); do n = (n + 1) % 8; while (used.has(CHARACTERS[n].id)); p.char = CHARACTERS[n].id; refresh(); }; } slots.append(s); }
  const o = el('div', 'opts'), row = (n: string, items: (readonly [string, string])[], cur: string, f: (v: string) => void) => { const r = el('div', 'row', el('span', '', n)); items.forEach(([v, t]) => r.append(btn(t, v === cur, () => { f(v); saveCfg(); refresh(); }))); o.append(r); };
  row('Chế độ', MODES, cfg.mode, (v) => (cfg.mode = v as Cfg['mode'])); if (cfg.mode === 'quick') row('Đường đua', TRACKS.map((t) => [t.id, t.name] as const), cfg.track, (v) => { cfg.track = v; startDemo(); }); row('Đối thủ', DIFFS, cfg.diff, (v) => (cfg.diff = v as Cfg['diff']));
  const go = btn('XUẤT PHÁT', false, begin); go.className = 'go'; go.disabled = !ps.length;
  L.append(slots, o, go, el('div', 'tip', cfg.mode === 'rice' ? 'Giành Lúa: 2 phút, ai giữ nhiều bông lúa vàng nhất thì thắng. Trúng đòn là rơi lúa!' : cfg.mode === 'cup' ? 'Giải đấu: đua cả 4 đường, cộng điểm tìm nhà vô địch.' : trackById(cfg.track).desc), el('div', 'tip', 'K: thêm người chơi bàn phím  ·  F: toàn màn hình  ·  M: tắt tiếng'));
  const qr = el('div', 'qr', el('h2', '', 'Quét để làm tay cầm')); if (!room.code) qr.append(el('p', '', 'Đang tạo phòng…')); else { const i = el('img') as HTMLImageElement; void QR.toDataURL(room.url, { margin: 1, width: 640, color: { dark: '#2a1a3a', light: '#ffffff' } }).then((u) => (i.src = u)); i.alt = 'Mã QR vào phòng'; qr.append(i); if (ONLINE) qr.append(el('p', '', 'Mở Camera iPhone, quét mã rồi bấm vào liên kết. Nên dùng chung Wi-Fi với máy này để lái không bị trễ.')); else qr.append(el('div', 'code', room.code), el('p', '', `iPhone phải cùng Wi-Fi với máy này. ${room.url.replace(/\/c\?.*/, '')}`)); }
  ui.replaceChildren(el('div', 'lobby', L, qr));
}

// ---------- HUD ----------
interface Hud { k: Kart; root: HTMLElement; q: Record<string, HTMLElement>; g: CanvasRenderingContext2D; msg: number; v: Record<string, string> }
let hs: Hud[] = [], big: HTMLElement;
const rects = (n: number): [number, number, number, number][] => n <= 1 ? [[0, 0, 1, 1]] : n === 2 ? [[0, 0, 1, 0.5], [0, 0.5, 1, 0.5]] : [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]];
function makeHuds() {
  const ks = list().map((p) => kartOf(p)!), R = rects(ks.length); huds.replaceChildren(); hs = ks.map((k, i) => {
    const root = el('div', 'hud'), q: Record<string, HTMLElement> = {}; for (const n of ['rk', 'lp', 'it', 'sp', 'dr', 'nm', 'msg', 'warn']) { q[n] = el('div', n + (n === 'it' ? '' : ' st')); root.append(q[n]); } q.bar = el('i'); q.dr.append(q.bar); q.nm.textContent = k.e.name; root.style.setProperty('--c', SLOT_COLORS[k.e.slot]); q.nm.hidden = ks.length < 2;
    const c = document.createElement('canvas'); c.width = c.height = 240; root.append(c); const [x, y, w, h] = R[i]; Object.assign(root.style, { left: x * 100 + '%', top: y * 100 + '%', width: w * 100 + '%', height: h * 100 + '%', fontSize: h * (ks.length === 1 ? 2.5 : 3.3) + 'vh', boxShadow: ks.length > 1 ? 'inset 0 0 0 .18em #1b1428' : '' }); huds.append(root); return { k, root, q, g: c.getContext('2d')!, msg: 0, v: {} };
  });
  if (ks.length === 3) { const c = document.createElement('canvas'); c.width = c.height = 480; const root = el('div', 'hud', c); Object.assign(root.style, { left: '50%', top: '50%', width: '50%', height: '50%', background: '#1b1428' }); Object.assign(c.style, { inset: '5% auto auto 50%', transform: 'translateX(-50%)', height: '90%', width: 'auto' }); huds.append(root); extra = c.getContext('2d')!; } else extra = null;
  big = el('div', 'big'); huds.append(big);
}
let extra: CanvasRenderingContext2D | null = null;
const set = (h: Hud, n: string, v: string) => { if (h.v[n] !== v) { h.v[n] = v; h.q[n].textContent = v; } };
function say(h: Hud, t: string, d = 1.4) { h.q.msg.textContent = t; h.q.msg.classList.remove('in'); void h.q.msg.offsetWidth; h.q.msg.classList.add('in'); h.msg = d; }
function mini(g: CanvasRenderingContext2D, me: Kart | null) {
  const S = g.canvas.width, m = view.world.mini, [a, b, c, d] = m.box, sc = (S * 0.84) / Math.max(b - a, d - c), X = (x: number) => S / 2 - (x - (a + b) / 2) * sc, Y = (z: number) => S / 2 - (z - (c + d) / 2) * sc; g.clearRect(0, 0, S, S); g.lineJoin = 'round';
  g.beginPath(); if (m.path.length) m.path.forEach(([x, z], i) => (i ? g.lineTo(X(x), Y(z)) : g.moveTo(X(x), Y(z)))); else g.arc(S / 2, S / 2, 56 * sc, 0, 7); g.closePath(); g.strokeStyle = '#2a1a3a'; g.lineWidth = S * 0.07; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = S * 0.04; g.stroke();
  for (const k of [...race.order].reverse()) { g.beginPath(); g.arc(X(k.x), Y(k.z), S * (k === me ? 0.052 : 0.034), 0, 7); g.fillStyle = k.e.human ? SLOT_COLORS[k.e.slot] : '#8d86a0'; g.fill(); g.strokeStyle = k === me ? '#ffe27a' : '#2a1a3a'; g.lineWidth = S * 0.014; g.stroke(); }
}
let frame = 0;
function updateHud(dt: number) {
  frame++; hs.forEach((h, i) => {
    const k = h.k, q = h.q, rice = race.mode === 'rice'; const rk = `${k.rank}`; if (h.v.rk !== rk) { h.v.rk = rk; q.rk.replaceChildren(rk, el('small', '', `/${race.karts.length}`)); }
    set(h, 'lp', rice ? `🌾 ${k.rice}   ⏱ ${Math.max(0, Math.ceil(race.left))}` : `Vòng ${Math.min(race.laps, Math.max(1, k.lap + 1))}/${race.laps}  ${fmt(Math.max(0, k.finished || race.time))}`);
    const sp = `${Math.round(Math.abs(k.v) * 3.2)}`; if (h.v.sp !== sp) { h.v.sp = sp; q.sp.replaceChildren(sp, el('small', '', ' km/h')); }
    const it = k.roll > 0 ? Object.values(ITEMS)[Math.floor(race.time * 12) % 6].icon : k.item ? ITEMS[k.item].icon + (k.itemN > 1 ? `|${k.itemN}` : '') : ''; if (h.v.it !== it) { h.v.it = it; const [a, n] = it.split('|'); q.it.replaceChildren(...(a ? [el('span', '', a)] : []), ...(n ? [el('b', 'st', '×' + n)] : [])); } q.it.classList.toggle('roll', k.roll > 0);
    q.dr.style.opacity = k.drifting ? '1' : '0'; q.bar.style.width = Math.min(100, (k.charge / DRIFT_T[2]) * 100) + '%'; q.bar.style.background = TIER[k.tier];
    if (h.msg > 0 && (h.msg -= dt) <= 0) q.msg.textContent = ''; const wrong = race.track && !k.finished && k.v > 6 && Math.cos(k.h - race.track.at(k.loc.i).h) < -0.4, p = players.get(k.e.slot); set(h, 'warn', p && !p.conn ? 'Mất kết nối, máy lái giúp…' : wrong ? '⚠ Ngược chiều!' : '');
    if ((frame + i) % 4 === 0) mini(h.g, k);
  }); if (extra && frame % 4 === 0) mini(extra, null);
}
const FEEL: Record<string, string> = { hit: 'hit', wall: 'wall', bump: 'wall', boost: 'boost', tier: 'tier', item: 'item', rice: 'item', land: 'wall', block: 'item', finish: 'finish' };
function pump() {
  for (const e of race.evs) {
    if (demo) { view.event(e); continue; } view.event(e); const h = hs.find((q) => q.k.id === e.k); snd.event(e, !!h);
    if (e.t === 'count' || e.t === 'go') { big.replaceChildren(el('span', 'st', e.t === 'go' ? 'CHẠY!' : `${e.v}`)); if (e.t === 'go') setTimeout(() => big.replaceChildren(), 800); tx({ t: 'all', m: { t: 'f', k: e.t, v: e.v } }); }
    if (!h) continue; const f = FEEL[e.t]; if (f) to(h.k.e.slot, { t: 'f', k: f, v: Math.round(e.v * 100) / 100 });
    if (e.t === 'lap') { say(h, e.v === race.laps ? 'VÒNG CUỐI!' : `Vòng ${e.v}`); if (e.v === race.laps) snd.fast = 1.14; } else if (e.t === 'finish') say(h, e.v === 1 ? '🏆 VỀ NHẤT!' : `Hạng ${e.v}`, 9); else if (e.t === 'draft') say(h, 'Núp gió!', 0.8); else if (e.t === 'block') say(h, 'Đỡ được!', 0.8); else if (e.t === 'item' && e.id) say(h, ITEMS[e.id].name, 0.9);
  }
  race.evs = [];
}

// ---------- Vòng lặp ----------
let last = performance.now(), avg = 1 / 60, scale = 1, slow = 0; const stats = { fps: 60, ms: 0 };
function size() { const w = innerWidth, h = innerHeight; const pr = Math.min(devicePixelRatio, 1.75, Math.sqrt(3.6e6 / (w * h))) * scale; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); post.size(w, h, pr); } addEventListener('resize', size); size();
const STEP = 1 / 60;
function loop(now: number) {
  requestAnimationFrame(loop); if (!race) return; const raw = Math.min(0.1, (now - last) / 1000); last = now; const run = !loading && (phase === 'race' || demo), dt = run ? raw : 0;
  avg += (raw - avg) * 0.05; stats.fps = 1 / avg; slow = avg > 1 / 48 ? slow + raw : 0; if (slow > 2.5 && scale > 0.55 && !document.hidden) { scale *= 0.85; slow = 0; avg = 1 / 60; size(); }
  acc += dt; readKb();
  while (acc >= STEP) {
    acc -= STEP; if (!demo) for (const p of players.values()) { const k = kartOf(p); if (!k || k.auto || k.finished) continue; if (p.slot !== KB && now - p.last > 1500) { p.x = 0; p.b = 0; } const b = p.b | p.latch; p.latch = 0; k.inp = { ...noInput(), x: p.x, gas: !!(b & BIT.gas), brake: !!(b & BIT.brake), drift: !!(b & BIT.drift), item: !!(b & BIT.item), look: !!(b & BIT.look) }; }
    race.step(STEP); pump(); if (race.done && !demo) { results(); break; }
  }
  const a = acc / STEP; view.update(dt, a); const W = innerWidth, H = innerHeight, ids = demo ? [race.order[2].id] : hs.map((h) => h.k.id), R = rects(ids.length); renderer.info.autoReset = false; renderer.info.reset();
  post.render(ids.map((id, i) => ({ scene: view.world.scene, cam: view.camera(id, (R[i][2] * W) / (R[i][3] * H), dt, a), r: R[i] })));
  if (!demo) { updateHud(dt); if (phase === 'race') snd.engines(hs.map((h) => h.k)); for (const h of hs) { const p = players.get(h.k.e.slot); if (!p) continue; const m = JSON.stringify({ t: 'h', it: h.k.item ? ITEMS[h.k.item].icon : '', n: h.k.itemN, rk: h.k.rank, lp: race.mode === 'rice' ? `${h.k.rice} bông` : `${Math.min(race.laps, Math.max(1, h.k.lap + 1))}/${race.laps}` }); if (m !== p.sent) { p.sent = m; to(p.slot, JSON.parse(m)); } } }
  stats.ms = performance.now() - now;
}
document.addEventListener('visibilitychange', () => { if (document.hidden && phase === 'race' && !loading) setPause(true); });
// Trang chụp chân dung nhân vật, dùng khi tạo ảnh trong public/chars
function portraits() {
  const out: Record<string, string> = {}; renderer.setPixelRatio(1); renderer.setSize(384, 384, false); renderer.setRenderTarget(null); renderer.setClearColor(0, 0); renderer.toneMappingExposure = 1;
  for (const c of CHARACTERS) { const s = new THREE.Scene(), v = makeKart(c.id); s.environment = view.world.env.texture; s.environmentIntensity = 0.6; s.add(v.root, new THREE.HemisphereLight('#ffffff', '#c8a890', 2)); const d = new THREE.DirectionalLight('#fff4dd', 2.8); d.position.set(3, 5, 6); s.add(d); v.root.rotation.y = 0.45; v.wheels[0].rotation.y = v.wheels[1].rotation.y = 0.3; const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 50); cam.position.set(0, 2.6, 8.6); cam.lookAt(0, 1.22, 0); renderer.render(s, cam); out[c.id] = canvas.toDataURL('image/png'); } size(); return out;
}
Object.assign(window, { __g: { portraits, post, THREE, get view() { return view; }, stats, renderer, get race() { return race; }, get phase() { return phase; }, get code() { return room.code; }, get scale() { return scale; } } });
startDemo(); lobby(); connect(); requestAnimationFrame(loop);
