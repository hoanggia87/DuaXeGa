import '../font.css';
import './keys.css';
import { BOOST_KEY, ITEM_KEY } from './keys.ts';
import { CHARACTERS } from '../sim/characters.ts';
import { KARTS, STATS, kartById, mix } from '../sim/karts.ts';
import { charById } from '../sim/characters.ts';
import { ITEMS, type ItemId } from '../sim/items.ts';
import { CUPS } from '../sim/track.ts';
import { ONLINE, asset, padSock, type Sock } from '../net.ts';
import { BIT, DIFFS, MODES, SLOT_COLORS, type PubState } from '../proto.ts';
const app = document.querySelector<HTMLElement>('#app')!, code = (new URLSearchParams(location.search).get('r') ?? '').toUpperCase();
function el(tag: string, cls = '', ...kids: (Node | string)[]) { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; }
const mem = (k: string, v?: string) => { try { if (v !== undefined) localStorage.setItem('gx:' + k, v); return localStorage.getItem('gx:' + k) ?? ''; } catch { return v ?? ''; } };
const id = mem('id') || mem('id', Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join(''));
let pings: number[] = [];
let lastStep = 0, seen = 0, ws: Sock | null = null, slot = -1, st: PubState | null = null, err = '', ping = 0, shown = '', stop = false;
const tx = (m: unknown) => { ws?.send(m); }, cmd = (k: string, v = '') => tx({ t: 'c', k, v });
function connect() {
  const w: Sock = (ws = padSock(code, {
    open: () => w.send({ t: 'join', r: code, id, name: mem('name') }),
    msg: (m) => { if (w !== ws) return; if (m.t === 'joined') { seen = performance.now(); /* đếm mất tín hiệu từ lúc vào phòng, không phải từ lúc bắt đầu nối */ slot = m.s; err = ''; document.documentElement.style.setProperty('--c', SLOT_COLORS[slot]); } else if (m.t === 'err') { err = m.m; stop = true; render(true); } else if (m.t === 's') { st = m; render(); } else if (m.t === 'p') { pings = [...pings, performance.now() - m.ts].slice(-5); ping = Math.round([...pings].sort((a, b) => a - b)[pings.length >> 1]); seen = performance.now(); } else if (m.t === 'h') hud(m); else if (m.t === 'nohost') { err = 'Màn hình lớn vừa ngắt, đang chờ…'; st = null; render(true); } },
    close: (c) => { if (w !== ws) return; slot = -1; if (stop || c === 4000) return; err = c === 4004 ? 'Chưa thấy màn hình lớn. Kiểm tra trang game còn mở không, hoặc quét lại mã QR…' : c === 4003 ? 'Điện thoại chưa nối được tới màn hình lớn. Cho cả hai dùng chung một Wi-Fi, tắt 4G và VPN rồi chờ một chút, máy đang tự thử lại…' : 'Mất kết nối, đang nối lại…'; st = null; render(true); setTimeout(connect, c === 4004 ? 2500 : 800); },
  })); seen = performance.now();
}
setInterval(() => { tx({ t: 'p', ts: performance.now(), l: ping }); if (ONLINE && slot >= 0 && performance.now() - seen > 6000) ws?.close(); }, 250);
// Giữ màn hình điện thoại sáng khi đang chơi (chỉ có trên HTTPS)
const awake = () => { if (!document.hidden) void (navigator as Navigator & { wakeLock?: { request(t: string): Promise<unknown> } }).wakeLock?.request('screen').catch(() => {}); }; addEventListener('touchend', awake, { once: true }); document.addEventListener('visibilitychange', awake);
/** Đã chọn đường (hoặc giải) trong lần vào phòng này chưa: máy luôn nhớ đường lần trước, nhưng nút Bắt đầu chỉ sáng khi có người thật sự chọn */
let picked = false, seenMode = '', seenVal = '';
function watchPick(on: boolean) {
  if (!on) { seenMode = ''; picked = false; return; } const { mode, cup, track } = st!.cfg, v = mode === 'cup' ? cup : mode === 'quick' ? track : '';
  if (mode !== seenMode) picked = mode === 'rice'; else if (v !== seenVal) picked = true; /* chọn trên màn hình lớn cũng tính */ seenMode = mode; seenVal = v;
}
function render(force = false) {
  if (!st || slot < 0) { const c = el('div', 'menu', el('p', err ? 'err' : 'note', err || 'Đang vào phòng…')); if (stop) { const b = el('button', 'act', 'Thử lại'); b.onclick = () => location.reload(); c.append(b); } app.replaceChildren(c); shown = ''; return; }
  const key = st.phase === 'race' ? 'race' : JSON.stringify(st); if (key === shown && !force) return; if (document.activeElement?.tagName === 'INPUT' && st.phase === 'lobby') return; const y = app.querySelector('.menu')?.scrollTop ?? 0; shown = key; if (st.phase === 'race') return pad(); held.clear(); send(true);
  const me = st.players.find((p) => p.s === slot), host = st.host === slot, m = el('div', 'menu' + (st.phase === 'lobby' ? '' : ' end')); if (!me) return; watchPick(st.phase === 'lobby' && host && me.step === 2); const act = (t: string, f: () => void, alt = false) => { const b = el('button', 'act' + (alt ? ' alt' : ''), t); b.onclick = f; m.append(b); };
  const seg = (l: (readonly [string, string])[], cur: string, k: string) => { const d = el('div', 'seg'); for (const [v, t] of l) { const b = el('button', v === cur ? 'on' : '', t); b.onclick = () => cmd(k, v); d.append(b); } return d; };
  if (st.phase === 'lobby') {
    const n = el('input') as HTMLInputElement; n.placeholder = 'Tên của bạn'; n.maxLength = 14; n.value = mem('name'); n.onchange = () => { mem('name', n.value); cmd('name', n.value); }; n.onblur = () => setTimeout(() => render(true), 60); m.append(el('div', 'top', el('b', '', `P${slot + 1}`), n));
    m.append(el('div', 'steps', ...['Tay đua', 'Xe đua', 'Đường đua'].map((t, i) => el('span', i === me.step ? 'on' : '', `${i + 1} ${t}`)))); const nav = (t: string, k = 'ok', off = false) => { const d = el('div', 'nav'); if (me.step) { const b = el('button', 'act alt', 'Quay lại'); b.onclick = () => cmd('back'); d.append(b); } if (t) { const b = el('button', 'act', t) as HTMLButtonElement; b.disabled = off; b.onclick = () => cmd(k); d.append(b); } m.append(d); };
    if (me.step < 2) {
      const kart = me.step === 1, cur = kart ? me.kart : me.char, g = el('div', 'grid'); for (const c of kart ? KARTS : CHARACTERS) { const i = el('img') as HTMLImageElement; i.src = asset(`${kart ? 'karts' : 'chars'}/${c.id}.webp`); i.alt = ''; const b = el('button', 'ch' + (cur === c.id ? ' on' : ''), i, c.name, el('small', '', c.tag)) as HTMLButtonElement; b.disabled = !kart && st.players.some((p) => p.s !== slot && p.char === c.id); b.onclick = () => cmd(kart ? 'kart' : 'char', c.id); g.append(b); } m.append(g);
      const ch = charById(me.char), kd = kartById(me.kart), sb = el('div', 'stats'); for (const [k, t] of STATS) { const i = el('i'); i.style.width = ((kart ? mix(ch, kd, k) : ch[k]) / 5) * 100 + '%'; sb.append(el('span', '', t), el('div', '', i)); } m.append(sb); nav(kart ? 'Chọn xe này' : 'Chọn tay đua này');
    } else {
      m.append(el('p', 'note', `${charById(me.char).name} + ${kartById(me.kart).name}`)); const wait = st.players.filter((p) => !p.ready).map((p) => p.name);
      if (host) {
        const pick = (k: 'track' | 'cup', v: string) => { Object.assign(st!.cfg, { [k]: v }); picked = true; seenVal = v; cmd(k, v); (document.activeElement as HTMLElement | null)?.blur(); render(true); };
        m.append(el('div', 'opts', seg(MODES, st.cfg.mode, 'mode'), seg(DIFFS, st.cfg.diff, 'diff'))); if (st.cfg.mode === 'quick') { for (const c of CUPS) { m.append(el('p', 'note', c.name)); const g = el('div', 'tks'); for (const t of c.tracks) { const i = el('img') as HTMLImageElement; i.src = asset(`tracks/${t.id}.webp`); i.alt = ''; const b = el('button', 'tk' + (picked && st.cfg.track === t.id ? ' on' : ''), i, t.name); b.onclick = () => pick('track', t.id); g.append(b); } m.append(g); } } else if (st.cfg.mode === 'cup') { const d = el('div', 'seg'); for (const c of CUPS) { const b = el('button', picked && st.cfg.cup === c.id ? 'on' : '', `${c.name} · ${c.tracks.length} chặng`); b.onclick = () => pick('cup', c.id); d.append(b); } m.append(d); }
        nav(wait.length ? `Chờ ${wait.join(', ')}…` : 'Bắt đầu', 'start', !picked || wait.length > 0);
      } else { m.append(el('p', 'note', 'Xong! Chờ P1 chọn đường đua và bấm Bắt đầu.')); nav(''); }
    }
  } else if (host) { if (st.phase === 'pause') { act('Chơi tiếp', () => cmd('resume')); act('Đua lại', () => cmd('restart'), true); } else act(st.cfg.mode === 'cup' ? (st.more ? 'Chặng tiếp theo' : 'Kết thúc') : 'Đua lại', () => cmd('next')); act('Về phòng chờ', () => cmd('lobby'), true); } else m.append(el('p', 'note', st.phase === 'pause' ? 'Đang tạm dừng. Chờ P1 bấm chơi tiếp.' : 'Xem kết quả trên màn hình lớn nhé!'));
  app.replaceChildren(m); m.scrollTop = lastStep === (me.step ?? 0) ? y : 0; lastStep = me.step;
}
// ---------- Tay cầm ----------
/* Hai nút xếp theo cung ngón cái: nút lớn ở góc là DRIFT, ống Nitro đầy thì chính nó thành NITRO; nút ĐỒ nằm chếch phía trên. Cần lái đứng yên một chỗ. */
interface Hud { id?: string; n: number; nt?: number; rk: number; lp: string }
const BOOST = 0, ITEM = 1, held = new Map<number, { i: number; bit: number }>(), taps = new Set<number>();
let stick = -1, x = 0, sentX = 9, sentB = -1, lastT = 0, last: Hud | null = null, full = false, btns: HTMLElement[] = [], root: HTMLElement | null = null, base: HTMLElement, nub: HTMLElement, rank: HTMLElement, lap: HTMLElement;
const pic = (src: string, cls = '') => { const i = el('img', cls) as HTMLImageElement; i.src = asset(src); i.alt = ''; return i; }, kick = (e: HTMLElement, c: string) => { e.classList.remove(c); void e.offsetWidth; e.classList.add(c); }, buzz = (ms: number) => { try { navigator.vibrate?.(ms); } catch { /* iPhone không có rung trên web */ } };
function pad() {
  held.clear(); taps.clear(); stick = -1; x = 0; full = false; const me = st!.players.find((p) => p.s === slot), p = el('div', 'pad'), key = (cls: string, html: string) => { const b = el('div', `k ${cls}`); b.innerHTML = html; return b; };
  nub = el('div', 'nub'); base = el('div', 'base', el('i', 'l'), el('i', 'r'), nub); btns = [key('k-boost', BOOST_KEY), key('k-item', ITEM_KEY)]; rank = el('b'); lap = el('span', 'lap');
  const pz = el('button', 'pz', 'Tạm dừng'); pz.onclick = () => cmd('pause'); const show = el('div', 'show'); if (me) show.append(pic(`chars/${me.char}.webp`, 'who'), pic(`karts/${me.kart}.webp`, 'car'));
  p.append(el('div', 'arc'), base, el('div', 'card', el('div', 'rank', el('small', '', 'HẠNG'), rank), lap, show, el('div', 'nm', me?.name || `P${slot + 1}`)), pz, ...btns, el('div', 'rot', 'Xoay ngang điện thoại để cầm lái')); root = p; app.replaceChildren(p);
  for (const e of ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const) p.addEventListener(e, touch, { passive: false }); const h = last; last = null; hud(h ?? { n: 0, rk: 0, lp: '' }); send(true);
}
function touch(e: TouchEvent) {
  if ((e.target as HTMLElement).closest('.pz')) return; e.preventDefault(); let s: Touch | null = null; const rc = btns.map((b) => { const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 }; }), live = new Set<number>();
  for (const t of Array.from(e.touches)) {
    const id = t.identifier; if (id === stick) { s = t; continue; } const fresh = !taps.has(id); taps.add(id); live.add(id);
    if (t.clientX < innerWidth * 0.46) { held.delete(id); if (stick < 0 && fresh) { stick = id; s = t; } continue; }
    /* bấm lệch vẫn ăn vào nút gần nhất */ let bd = 1.9, bi = -1; rc.forEach((r, i) => { const d = Math.hypot(t.clientX - r.x, t.clientY - r.y) / r.r; if (d < bd) { bd = d; bi = i; } });
    if (bi < 0) held.delete(id); else if (held.get(id)?.i !== bi) { /* nút lớn chốt việc lúc đặt ngón: đang giữ drift mà ống vừa đầy thì vẫn là drift, nhấc ra bấm lại mới xả */ held.set(id, { i: bi, bit: bi === ITEM ? BIT.item : full ? BIT.nitro : BIT.drift }); buzz(12); }
  }
  for (const id of taps) if (!live.has(id)) { taps.delete(id); held.delete(id); }
  if (!s) { stick = -1; x = 0; nub.style.transform = ''; } else { const b = base.getBoundingClientRect(), r = b.width * 0.3, dx = Math.max(-r, Math.min(r, s.clientX - b.left - b.width / 2)), v = dx / r; x = Math.abs(v) < 0.12 ? 0 : Math.sign(v) * ((Math.abs(v) - 0.12) / 0.88) ** 1.25; nub.style.transform = `translateX(${dx}px)`; }
  base.classList.toggle('on', !!s); base.dataset.d = x < -0.05 ? 'l' : x > 0.05 ? 'r' : ''; const on = new Set([...held.values()].map((h) => h.i)); btns.forEach((b, i) => b.classList.toggle('on', on.has(i))); send();
}
function send(force = false) { let b = 0; for (const h of held.values()) b |= h.bit; const q = Math.round(x * 100) / 100; if (!force && b === sentB && q === sentX) return; const now = performance.now(); if (!force && b === sentB && now - lastT < 12) return; sentB = b; sentX = q; lastT = now; tx({ t: 'i', x: q, b }); }
setInterval(() => { if (st?.phase === 'race') send(performance.now() - lastT > 200); }, 25);
function hud(m: Hud) {
  const was = last; last = m; if (!root) return; const nt = (m.nt ?? 0) / 20, it = btns[ITEM], id = m.id ?? '';
  if (!was || (was.id ?? '') !== id) { it.querySelector('img')!.src = asset(`items/${id || 'qua'}.webp`); it.querySelector('b')!.textContent = id ? ITEMS[id as ItemId]?.name ?? 'ĐỒ' : 'ĐỒ'; root.classList.toggle('armed', !!id); if (was && id) { kick(it, 'got'); buzz(35); } } it.querySelector('u')!.textContent = id && m.n > 1 ? `×${m.n}` : '';
  root.style.setProperty('--n', `${nt}`); if (nt >= 1 !== full) { full = nt >= 1; root.classList.toggle('full', full); if (full) buzz(60); }
  if (!was || was.rk !== m.rk) { rank.textContent = m.rk ? `${m.rk}` : '–'; rank.parentElement!.dataset.p = `${Math.min(4, m.rk || 4)}`; if (was) kick(rank, 'chg'); } lap.textContent = !m.lp || m.lp.includes('bông') ? m.lp : `Vòng ${m.lp}`;
}
addEventListener('gesturestart', (e) => e.preventDefault()); document.addEventListener('visibilitychange', () => { if (!document.hidden && ws && !ws.open() && !stop) connect(); });
if (code) connect(); else { err = 'Hãy quét mã QR trên màn hình lớn để vào phòng.'; stop = true; } render(true);
