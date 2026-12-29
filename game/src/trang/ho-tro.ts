/** Báo lỗi: trang không có máy chủ, chỉ soạn sẵn nội dung rồi mở GitHub hoặc email. Không gửi gì khi người chơi chưa bấm.
 *  Nút email chỉ hiện khi có VITE_MAIL trong `game/.env.pages` */
const MAIL: string = import.meta.env.VITE_MAIL ?? '', REPO = 'https://github.com/hoanggia87/DuaXeGa';
const $ = <T extends Element>(q: string) => document.querySelector<T>(q)!;
const form = $<HTMLFormElement>('#bao-loi'), what = $<HTMLTextAreaElement>('#chuyen'), device = $<HTMLInputElement>('#may'), withInfo = $<HTMLInputElement>('#kem'), preview = $<HTMLElement>('#xem'), state = $<HTMLElement>('.state'), github = $<HTMLButtonElement>('#github'), email = $<HTMLButtonElement>('#email');

const card = (() => {
  try {
    const g = document.createElement('canvas').getContext('webgl2'); if (!g) return 'không có WebGL 2';
    const e = g.getExtension('WEBGL_debug_renderer_info'), name = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext(); return name;
  } catch { return 'không đọc được'; }
})();
const info = () => [`Trình duyệt: ${navigator.userAgent}`, `Màn hình: ${screen.width}×${screen.height}, cửa sổ ${innerWidth}×${innerHeight}, tỉ lệ ${devicePixelRatio}`, `Card đồ họa: ${card}`].join('\n');
const title = () => `[${new FormData(form).get('loai')}] ${what.value.trim().split('\n')[0].slice(0, 70)}`;
const body = () => [what.value.trim() || '(chưa viết gì)', device.value.trim() && `Máy gặp lỗi: ${device.value.trim()}`, withInfo.checked && `Máy mở trang báo lỗi:\n${info()}`].filter(Boolean).join('\n\n');
const say = (text: string, bad = false) => { state.textContent = text; state.classList.toggle('bad', bad); };
const draw = () => { preview.textContent = body(); };
function ready() { if (what.value.trim()) return true; say('Bạn viết vài chữ về chuyện đã xảy ra trước nhé.', true); what.focus(); return false; }

if (MAIL) { email.hidden = false; email.classList.add('gold'); github.classList.remove('gold'); $<HTMLElement>('#rieng').hidden = false; }
form.addEventListener('input', () => { draw(); say(''); }); addEventListener('resize', draw); draw();
form.addEventListener('submit', (e) => { e.preventDefault(); if (!ready()) return; open(`${REPO}/issues/new?title=${encodeURIComponent(title())}&body=${encodeURIComponent(body())}`, '_blank', 'noopener'); say('Đã mở GitHub ở thẻ mới. Bạn đăng nhập rồi bấm nút tạo để đăng nhé.'); });
email.addEventListener('click', () => { if (!ready()) return; location.href = `mailto:${MAIL}?subject=${encodeURIComponent(`Đua Xe Gà ${title()}`)}&body=${encodeURIComponent(body().replace(/\n/g, '\r\n'))}`; say(`Email đã soạn sẵn, bạn bấm Gửi trong app email nhé. Không thấy app nào mở? Chép nội dung rồi gửi tới ${MAIL}.`); });
$('#chep').addEventListener('click', async () => { if (!ready()) return; try { await navigator.clipboard.writeText(`${title()}\n\n${body()}`); say('Đã chép nội dung báo lỗi.'); } catch { $<HTMLDetailsElement>('#noi-dung').open = true; say('Trình duyệt không cho chép tự động. Bạn chọn phần nội dung bên trên rồi chép tay nhé.', true); } });
export {};
