import '../font.css';
import { CHARACTERS } from '../sim/characters.ts';
import { KARTS, STATS, kartById, mix } from '../sim/karts.ts';
import { charById } from '../sim/characters.ts';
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
function render(force = false) {
  if (!st || slot < 0) { const c = el('div', 'menu', el('p', err ? 'err' : 'note', err || 'Đang vào phòng…')); if (stop) { const b = el('button', 'act', 'Thử lại'); b.onclick = () => location.reload(); c.append(b); } app.replaceChildren(c); shown = ''; return; }
  const key = st.phase === 'race' ? 'race' : JSON.stringify(st); if (key === shown && !force) return; if (document.activeElement?.tagName === 'INPUT' && st.phase === 'lobby') return; const y = app.querySelector('.menu')?.scrollTop ?? 0; shown = key; if (st.phase === 'race') return pad(); held.clear(); send(true);
  const me = st.players.find((p) => p.s === slot), host = st.host === slot, m = el('div', 'menu'); if (!me) return; const act = (t: string, f: () => void, alt = false) => { const b = el('button', 'act' + (alt ? ' alt' : ''), t); b.onclick = f; m.append(b); };
  const seg = (l: (readonly [string, string])[], cur: string, k: string) => { const d = el('div', 'seg'); for (const [v, t] of l) { const b = el('button', v === cur ? 'on' : '', t); b.onclick = () => cmd(k, v); d.append(b); } m.append(d); };
  if (st.phase === 'lobby') {
    const n = el('input') as HTMLInputElement; n.placeholder = 'Tên của bạn'; n.maxLength = 14; n.value = mem('name'); n.onchange = () => { mem('name', n.value); cmd('name', n.value); }; n.onblur = () => setTimeout(() => render(true), 60); m.append(el('div', 'top', el('b', '', `P${slot + 1}`), n));
    m.append(el('div', 'steps', ...['Tay đua', 'Xe đua', 'Đường đua'].map((t, i) => el('span', i === me.step ? 'on' : '', `${i + 1} ${t}`)))); const nav = (t: string) => { const d = el('div', 'nav'); if (me.step) { const b = el('button', 'act alt', 'Quay lại'); b.onclick = () => cmd('back'); d.append(b); } if (t) { const b = el('button', 'act', t); b.onclick = () => cmd('ok'); d.append(b); } m.append(d); };
    if (me.step < 2) {
      const kart = me.step === 1, cur = kart ? me.kart : me.char, g = el('div', 'grid'); for (const c of kart ? KARTS : CHARACTERS) { const i = el('img') as HTMLImageElement; i.src = asset(`${kart ? 'karts' : 'chars'}/${c.id}.webp`); i.alt = ''; const b = el('button', 'ch' + (cur === c.id ? ' on' : ''), i, c.name, el('small', '', c.tag)) as HTMLButtonElement; b.disabled = !kart && st.players.some((p) => p.s !== slot && p.char === c.id); b.onclick = () => cmd(kart ? 'kart' : 'char', c.id); g.append(b); } m.append(g);
      const ch = charById(me.char), kd = kartById(me.kart), sb = el('div', 'stats'); for (const [k, t] of STATS) { const i = el('i'); i.style.width = ((kart ? mix(ch, kd, k) : ch[k]) / 5) * 100 + '%'; sb.append(el('span', '', t), el('div', '', i)); } m.append(sb); nav(kart ? 'Chọn xe này' : 'Chọn tay đua này');
    } else {
      m.append(el('p', 'note', `${charById(me.char).name} + ${kartById(me.kart).name}`)); const wait = st.players.filter((p) => !p.ready).map((p) => p.name);
      if (host) { seg(MODES, st.cfg.mode, 'mode'); if (st.cfg.mode === 'quick') { for (const c of CUPS) { m.append(el('p', 'note', c.name)); const g = el('div', 'tks'); for (const t of c.tracks) { const i = el('img') as HTMLImageElement; i.src = asset(`tracks/${t.id}.webp`); i.alt = ''; const b = el('button', 'tk' + (st.cfg.track === t.id ? ' on' : ''), i, t.name); b.onclick = () => cmd('track', t.id); g.append(b); } m.append(g); } } else if (st.cfg.mode === 'cup') seg(CUPS.map((c) => [c.id, `${c.name} · ${c.tracks.length} chặng`] as const), st.cfg.cup, 'cup'); seg(DIFFS, st.cfg.diff, 'diff'); if (wait.length) m.append(el('p', 'note', `Đang chờ ${wait.join(', ')} chọn xong…`)); else act('XUẤT PHÁT', () => cmd('start')); } else m.append(el('p', 'note', 'Xong! Chờ P1 chọn đường đua và bấm xuất phát.')); nav('');
    }
  } else if (host) { if (st.phase === 'pause') { act('Chơi tiếp', () => cmd('resume')); act('Đua lại', () => cmd('restart'), true); } else act(st.cfg.mode === 'cup' ? (st.more ? 'Chặng tiếp theo' : 'Kết thúc') : 'Đua lại', () => cmd('next')); act('Về phòng chờ', () => cmd('lobby'), true); } else m.append(el('p', 'note', st.phase === 'pause' ? 'Đang tạm dừng. Chờ P1 bấm chơi tiếp.' : 'Xem kết quả trên màn hình lớn nhé!'));
  app.replaceChildren(m); m.scrollTop = lastStep === (me.step ?? 0) ? y : 0; lastStep = me.step;
}
// ---------- Tay cầm ----------
const held = new Map<number, number>(); let stick: { id: number; x: number; y: number } | null = null, x = 0, sentX = 9, sentB = -1, lastT = 0, btns: { e: HTMLElement; bit: number }[] = [], base: HTMLElement, nub: HTMLElement, itemEl: HTMLElement, nitEl: HTMLElement, mid: HTMLElement;
const COL = { nitro: '#ff9a3c', brake: '#ff8a7a', drift: '#6fd3ff', item: '#ffd54a', look: '#c9b8ff' };
function pad() {
  held.clear(); stick = null; x = 0; btns = []; const p = el('div', 'pad'), z = el('div', 'zone'); base = el('div', 'base'); nub = el('div', 'nub'); base.append(nub); base.style.left = '21%'; base.style.top = '62%'; p.append(z, base);
  const add = (cls: string, bit: number, ic: string, t: string, col: string, s: Partial<CSSStyleDeclaration>) => { const b = el('div', cls, el('div', '', el('span', '', ic), t)); b.style.color = col; Object.assign(b.style, s); p.append(b); btns.push({ e: b, bit }); return b; };
  const R = 'min(19vh,82px)'; nitEl = add('b nit', BIT.nitro, '⚡\ufe0e', 'NITRO', COL.nitro, { left: '79%', top: `calc(62% + ${R})` }); add('b', BIT.brake, '■', 'PHANH', COL.brake, { left: `calc(79% - ${R} * 1.15)`, top: '62%' }); add('b', BIT.drift, '⟳', 'DRIFT', COL.drift, { left: `calc(79% + ${R} * 1.15)`, top: '62%' }); itemEl = add('b', BIT.item, '', 'ĐỒ', COL.item, { left: '79%', top: `calc(62% - ${R})` }).querySelector('span')!;
  add('sh', BIT.look, '', 'NHÌN SAU', COL.look, { left: '4%' }); add('sh', BIT.drift, '', 'DRIFT', COL.drift, { right: '4%' }); itemEl.append(icon('qua')); itemEl.style.opacity = '.3'; mid = el('div', 'mid'); const pz = el('div', 'pz', 'Tạm dừng'); pz.onclick = () => cmd('pause'); p.append(mid, pz, el('div', 'rot', 'Xoay ngang điện thoại để cầm lái')); app.replaceChildren(p);
  p.addEventListener('touchstart', touch, { passive: false }); p.addEventListener('touchmove', touch, { passive: false }); p.addEventListener('touchend', touch, { passive: false }); p.addEventListener('touchcancel', touch, { passive: false }); send(true);
}
function touch(e: TouchEvent) {
  if ((e.target as HTMLElement).className === 'pz') return; e.preventDefault(); held.clear(); let s: Touch | null = null; const rc = btns.map((b) => b.e.getBoundingClientRect());
  for (const t of Array.from(e.touches)) {
    if (stick?.id === t.identifier) { s = t; continue; } let bd = 1.35, bi = -1; rc.forEach((r, i) => { const dx = (t.clientX - r.left - r.width / 2) / (r.width / 2), dy = (t.clientY - r.top - r.height / 2) / (r.height / 2), d = btns[i].e.className.startsWith('sh') ? Math.max(Math.abs(dx), Math.abs(dy)) * 1.2 : Math.hypot(dx, dy); if (d < bd) { bd = d; bi = i; } });
    if (bi >= 0) held.set(t.identifier, bi); else if (!stick && t.clientX < innerWidth * 0.46) { stick = { id: t.identifier, x: t.clientX, y: t.clientY }; s = t; base.style.left = t.clientX + 'px'; base.style.top = t.clientY + 'px'; }
  }
  if (!s) { stick = null; x = 0; nub.style.transform = ''; } else { const r = Math.min(62, innerHeight * 0.17), dx = Math.max(-r, Math.min(r, s.clientX - stick!.x)), v = dx / r; x = Math.abs(v) < 0.1 ? 0 : Math.sign(v) * ((Math.abs(v) - 0.1) / 0.9) ** 1.25; nub.style.transform = `translateX(${dx}px)`; }
  const on = new Set(held.values()); btns.forEach((b, i) => b.e.classList.toggle('on', on.has(i))); send();
}
function send(force = false) { let b = 0; for (const i of held.values()) b |= btns[i].bit; const q = Math.round(x * 100) / 100; if (!force && b === sentB && q === sentX) return; const now = performance.now(); if (!force && b === sentB && now - lastT < 12) return; sentB = b; sentX = q; lastT = now; tx({ t: 'i', x: q, b }); }
setInterval(() => { if (st?.phase === 'race') send(performance.now() - lastT > 200); }, 25);
const icon = (n: string) => { const i = el('img') as HTMLImageElement; i.src = asset(`items/${n}.webp`); i.alt = ''; return i; };
function hud(m: { it: string; id?: string; n: number; nt?: number; rk: number; lp: string }) { if (!mid || !itemEl) return; const k = m.id || (m.it ? 'qua' : ''); if (itemEl.dataset.k !== k) { itemEl.dataset.k = k; itemEl.replaceChildren(icon(k || 'qua')); } itemEl.style.opacity = k ? '1' : '.3'; const nt = (m.nt ?? 0) / 20; nitEl.style.setProperty('--n', `${nt}`); nitEl.classList.toggle('full', nt >= 1); mid.replaceChildren(el('b', '', `#${m.rk}`), m.lp); }
addEventListener('gesturestart', (e) => e.preventDefault()); document.addEventListener('visibilitychange', () => { if (!document.hidden && ws && !ws.open() && !stop) connect(); });
if (code) connect(); else { err = 'Hãy quét mã QR trên màn hình lớn để vào phòng.'; stop = true; } render(true);
