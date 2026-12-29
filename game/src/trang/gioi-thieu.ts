/** Trang giới thiệu: cuộn trang là một cuộc đua. Mỗi khung hình đọc vị trí cuộn một lần rồi đặt biến CSS cho phần đang thấy. */
const $ = <T extends Element = HTMLElement>(q: string, r: ParentNode = document) => r.querySelector<T>(q)!, all = <T extends Element = HTMLElement>(q: string, r: ParentNode = document) => [...r.querySelectorAll<T>(q)];
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (u: number) => u * u * (3 - 2 * u), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, tall = matchMedia('(orientation: portrait)').matches;

// ---- Phim: chỉ tải khi sắp tới, chỉ chạy khi đang thấy ----
const near = new IntersectionObserver((l) => { for (const e of l) { const v = e.target as HTMLVideoElement; if (e.isIntersecting && !v.src) { v.src = (tall && v.dataset.doc) || v.dataset.src!; if (calm) v.preload = 'metadata'; } } }, { rootMargin: '80% 0px' });
const seen = new IntersectionObserver((l) => { for (const e of l) { const v = e.target as HTMLVideoElement; if (calm) continue; if (e.isIntersecting) v.play().catch(() => {}); else v.pause(); } });
for (const v of all<HTMLVideoElement>('video[data-src]')) { near.observe(v); if (v.closest('.che')) continue; seen.observe(v); v.addEventListener('loadeddata', () => { if (!calm && v.getBoundingClientRect().top < innerHeight && v.getBoundingClientRect().bottom > 0) v.play().catch(() => {}); }); }

// ---- Chọn tay đua ----
const kho = $('.kho'), ten = $('.ten'), bars = all('.chiso dd'), picks = all<HTMLButtonElement>('.doi button'); let chosen = '';
function pick(b: HTMLButtonElement) {
  const id = b.dataset.id!; if (id === chosen) return; const first = !chosen; chosen = id;
  for (const p of picks) p.setAttribute('aria-pressed', String(p === b)); $('b', ten).textContent = $('span', b).textContent; $('span', ten).textContent = b.dataset.tag!; b.dataset.so!.split(',').forEach((v, i) => bars[i].style.setProperty('--v', v));
  ten.classList.remove('nay'); void ten.offsetWidth; if (!first) ten.classList.add('nay');
  const v = document.createElement('video'); v.muted = v.playsInline = true; v.poster = `/gioithieu/thu-${id}.webp`; v.src = `/gioithieu/thu-${id}.mp4`; if (!first && !calm) v.className = 'moi';
  /* hết phim thì quay về đoạn đứng chào, khỏi phải chạy ra lại từ đầu */ v.addEventListener('ended', () => { v.currentTime = 1.4; v.play().catch(() => {}); }); kho.append(v); if (!calm) v.play().catch(() => {}); setTimeout(() => { while (kho.firstElementChild !== v && kho.contains(v)) kho.firstElementChild!.remove(); }, 650);
}
for (const b of picks) b.addEventListener('click', () => pick(b));
new IntersectionObserver((l, o) => { if (l[0].isIntersecting) { o.disconnect(); if (!chosen) pick(picks.find((b) => b.dataset.id === 'ga')!); } }, { rootMargin: '60% 0px' }).observe(kho);
new IntersectionObserver((l) => { const v = kho.lastElementChild as HTMLVideoElement | null; if (!v || calm) return; if (l[0].isIntersecting) v.play().catch(() => {}); else v.pause(); }).observe(kho);
const form = $<HTMLFormElement>('.year'), input = $<HTMLInputElement>('input', form), out = $('output', form); form.hidden = false; form.addEventListener('submit', (e) => e.preventDefault());
input.addEventListener('input', () => { const y = Number(input.value), ok = Number.isInteger(y) && y >= 1900 && y <= 2100; if (ok) pick(picks[(y - 4) % 12]); out.textContent = ok ? 'Sinh trước Tết thì tính lùi một năm.' : ''; });

// ---- Bảng thiết kế: đang xem thì giấu bảng số cho khỏi che hình ----
new IntersectionObserver((l) => document.body.classList.toggle('xem-bang', l[0].isIntersecting), { rootMargin: '-88% 0px 0px' }).observe($('.bang'));

// ---- Chế độ: mỗi lúc một dải nở ra và chạy phim, tự luân phiên cho tới khi có người trỏ vào. Ba phim cùng chạy thì Chrome khoá cả trang ở 30 khung/giây ----
const modes = all('.che article'), che = $('#che-do'); let mode = 0, live = false, held = false, turn = 0;
function open(i: number) { mode = i; modes.forEach((m, k) => { m.classList.toggle('to-ra', k === i); const v = $<HTMLVideoElement>('video', m); if (live && k === i && !calm) v.play().catch(() => {}); else v.pause(); }); clearTimeout(turn); if (live && !held && !tall && !calm) turn = window.setTimeout(() => open((i + 1) % modes.length), 3600); }
modes.forEach((m, i) => { m.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { held = true; open(i); } }); m.addEventListener('pointerleave', () => { held = false; }); });
new IntersectionObserver((l) => { live = l[0].isIntersecting; open(mode); }, { threshold: tall ? 0 : 0.3 }).observe(che);
if (tall) { const o = new IntersectionObserver((l) => { for (const e of l) if (e.isIntersecting) open(modes.indexOf(e.target as HTMLElement)); }, { threshold: 0.6 }); modes.forEach((m) => o.observe(m)); }

// ---- Món đồ và vạch đích bật ra khi tới nơi ----
all('.goods li').forEach((li, i) => li.style.setProperty('--k', String(i)));
const pop = new IntersectionObserver((l) => { for (const e of l) if (e.isIntersecting) { e.target.classList.add('den'); pop.unobserve(e.target); if (e.target.id === 'dich') party(); } }, { threshold: 0.3 }); pop.observe($('.goods')); pop.observe($('#dich'));

// ---- Đường đua ----
const road = $('#duong-dua'), places = all('.noi li'), cups = all<HTMLButtonElement>('.giai button'), N = places.length; let shown = -1;
const load = (i: number) => { const im = places[i]?.querySelector('img'); if (im?.dataset.src) { im.decoding = 'async'; im.src = im.dataset.src; delete im.dataset.src; im.decode().catch(() => {}); } };
for (const c of cups) c.addEventListener('click', () => { const r = road.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + ((+c.dataset.tu! + 0.3) / N) * (r.height - innerHeight), behavior: 'auto' }); });
function drive(p: number) {
  const at = Math.min(p * N, N - 0.001), cur = Math.floor(at), f = at - cur, w = cur < N - 1 ? clamp((f - 0.62) / 0.38) : 0; // cuối mỗi đoạn thì cảnh kế quét vào
  if (cur !== shown) { shown = cur; for (let i = cur - 1; i < cur + 4; i++) load(i); places.forEach((li, i) => { li.classList.toggle('hien', i === cur || i === cur + 1); }); }
  const a = places[cur], b = places[cur + 1]; a.style.setProperty('--a', '-20%'); a.style.setProperty('--s', String(1.14 - f * 0.12)); a.style.setProperty('--t', `${-ease(w) * 14}vw`);
  if (b) { b.style.setProperty('--a', `${120 - ease(w) * 140}%`); b.style.setProperty('--s', '1.14'); b.style.setProperty('--t', `${(1 - ease(w)) * 30}vw`); }
  for (const c of cups) c.style.setProperty('--d', String(clamp((at + w * 0.4 - +c.dataset.tu!) / (+c.dataset.den! - +c.dataset.tu!))));
}

// ---- Bảng số: hạng, chặng đường, tốc độ ----
const vong = $('.vong'), hang = $('.hang'), toc = $('.toc'), bao = $('.bao'), vao = $('#vao-choi'), item = $('#mon-do'), dich = $('#dich'), stage = $('.vao .san'), tv = $('.tv'); let rank = 8, hide = 0, km = 0, lastY = scrollY, lastT = 0, zoom = 1, long = 0;
const measure = () => { long = vong.offsetWidth; const h = tv.offsetHeight, w = tv.offsetWidth; zoom = Math.max(innerWidth / w, (2 * Math.max(tv.offsetTop, innerHeight - tv.offsetTop)) / h) * 1.03 - 1; tv.style.setProperty('--zoom', String(zoom)); }; measure(); addEventListener('resize', measure);
function place(r: number) { if (r === rank) return; const up = r < rank; rank = r; $('b', hang).textContent = String(r); hang.classList.toggle('nhat', r === 1); hang.classList.remove('nay'); void hang.offsetWidth; hang.classList.add('nay'); if (up) { bao.textContent = r === 1 ? 'Về nhất!' : `Vượt lên hạng ${r}`; bao.classList.add('hien'); clearTimeout(hide); hide = window.setTimeout(() => bao.classList.remove('hien'), 1300); } }
const through = (el: Element) => { const r = el.getBoundingClientRect(); return { r, on: r.bottom > 0 && r.top < innerHeight, p: clamp(-r.top / Math.max(1, r.height - innerHeight)), q: clamp((innerHeight - r.top) / (innerHeight + r.height)) }; };
function scene() {
  const end = scrollY + dich.getBoundingClientRect().top - innerHeight * 0.3, d = clamp(scrollY / Math.max(1, end)); const v = through(vao), r = through(road), two = [item, dich].map((el) => [el, through(el)] as const); /* đọc hết rồi mới ghi */ vong.style.setProperty('--d', d.toFixed(4)); vong.style.setProperty('--x', `${(d * long).toFixed(1)}px`); place(d >= 0.995 ? 1 : 8 - Math.floor(clamp(d, 0, 0.999) * 7));
  if (v.r.top < innerHeight && v.r.bottom > 0) { const p = v.p, set = (k: string, x: number) => stage.style.setProperty(k, x.toFixed(4)); set('--vao', ease(clamp(1 - v.r.top / innerHeight))); set('--dt', clamp((p - 0.2) / 0.24)); set('--roi', clamp((p - 0.56) / 0.09)); set('--phong', ease(clamp((p - 0.62) / 0.26))); stage.dataset.b = p < 0.26 ? '0' : p < 0.64 ? '1' : '2'; }
  if (r.r.top < innerHeight * 1.5 && r.r.bottom > 0) drive(r.p);
  for (const [el, t] of two) { if (t.on) el.style.setProperty('--p', t.q.toFixed(4)); }
}

// ---- Vệt gió khi cuộn nhanh, pháo giấy ở vạch đích ----
const cv = $<HTMLCanvasElement>('#gio'), g = cv.getContext('2d')!, size = () => { cv.width = innerWidth; cv.height = innerHeight; }; size(); addEventListener('resize', size);
interface Bit { x: number; y: number; vx: number; vy: number; r: number; w: number; c: string; t: number } let bits: Bit[] = [], dirty = false; const wind = Array.from({ length: 46 }, () => ({ a: Math.random() * 6.283, d: Math.random(), s: 0.6 + Math.random() }));
function party() { if (calm) return; for (const side of [0, 1]) for (let i = 0; i < 90; i++) { const a = -Math.PI / 2 + (side ? -1 : 1) * (0.15 + Math.random() * 0.75), v = innerHeight * (0.7 + Math.random() * 0.9); bits.push({ x: side * innerWidth, y: innerHeight * 0.85, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, w: 7 + Math.random() * 9, c: ['#ff5a4d', '#ffd84a', '#5fd0ff', '#8be36a', '#ff7ac0', '#fff8e8'][i % 6], t: 0 }); } }
function draw(dt: number) {
  const fast = clamp((km - 90) / 160); if (!bits.length && fast <= 0) { if (dirty) { g.clearRect(0, 0, cv.width, cv.height); dirty = false; } return; } dirty = true; g.clearRect(0, 0, cv.width, cv.height); const X = cv.width / 2, Y = cv.height / 2, R = Math.hypot(X, Y);
  if (fast > 0) { g.lineCap = 'round'; for (const s of wind) { s.d += dt * s.s * 1.6; if (s.d > 1) { s.d = 0; s.a = Math.random() * 6.283; } const a = R * (0.62 + s.d * 0.45), b = a + R * 0.16 * s.s; g.strokeStyle = `rgba(255,255,255,${0.42 * fast * Math.sin(s.d * Math.PI)})`; g.lineWidth = 1.5 + s.s * 2; g.beginPath(); g.moveTo(X + Math.cos(s.a) * a, Y + Math.sin(s.a) * a); g.lineTo(X + Math.cos(s.a) * b, Y + Math.sin(s.a) * b); g.stroke(); } }
  bits = bits.filter((b) => (b.t += dt) < 5 && b.y < cv.height + 40); for (const b of bits) { const k = Math.exp(-1.5 * dt); b.vx *= k; b.vy = b.vy * k + 520 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += dt * 6; g.save(); g.translate(b.x, b.y); g.rotate(b.r * 0.6); g.scale(1, Math.cos(b.r)); g.fillStyle = b.c; g.fillRect(-b.w / 2, -b.w / 3, b.w, b.w * 0.66); g.restore(); }
}
let kmShown = -1;
function tick(now: number) {
  const dt = Math.min(0.05, (now - lastT) / 1000 || 0.016), y = scrollY; lastT = now; const want = Math.min(260, (Math.abs(y - lastY) / dt / innerHeight) * 62); km += (want - km) * (1 - Math.exp(-(want > km ? 9 : 3.2) * dt)); if (y !== lastY || kmShown < 0) scene(); lastY = y;
  const k = Math.round(km); if (k !== kmShown) { kmShown = k; $('b', toc).textContent = String(k); toc.classList.toggle('nhanh', k > 110); } if (!calm) draw(dt); requestAnimationFrame(tick);
}
addEventListener('resize', scene); requestAnimationFrame(tick);
export {};
