import { ONLINE } from './net.ts';
/** Google Analytics: chỉ có ở bản online và chỉ trên màn hình lớn, tay cầm không tải. Mã đo lường ở `game/.env.pages`. Không gửi tên người chơi hay mã phòng. */
const ID = import.meta.env.VITE_GA_ID ?? '', OFF = 'duaxega:khongthongke';
/** Trình duyệt chạy thử tự động (tools/) không được tính vào số liệu */
export const HAS_GA = ONLINE && /^G-[A-Z0-9]+$/.test(ID) && !navigator.webdriver;
const w = window as unknown as { dataLayer: unknown[] } & Record<string, unknown>;
let loaded = false;
// gtag bắt buộc nhận đúng đối tượng `arguments`, mảng thường bị bỏ qua
function gtag(..._: unknown[]) { w.dataLayer.push(arguments); }
export const gaOn = () => { try { return localStorage.getItem(OFF) !== '1'; } catch { return true; } };
export function startGa() {
  if (!HAS_GA || loaded || !gaOn()) return; loaded = true; w.dataLayer = []; const no = { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' };
  gtag('consent', 'default', { ...no, analytics_storage: 'granted' });
  gtag('consent', 'default', { ...no, analytics_storage: 'denied', region: 'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GB CH'.split(' ') }); /* châu Âu: không đặt cookie khi chưa hỏi */
  gtag('js', new Date()); gtag('config', ID, { allow_google_signals: false, allow_ad_personalization_signals: false, page_location: location.href });
  const s = document.createElement('script'); s.async = true; s.src = `https://www.googletagmanager.com/gtag/js?id=${ID}`; document.head.append(s);
}
/** Bỏ nhãn nguồn khách khỏi thanh địa chỉ (gọi sau startGa), để ai chép lại đường dẫn thì không mang theo nhãn cũ */
export function cleanUrl() { const u = new URL(location.href), n = u.search; for (const k of [...u.searchParams.keys()]) if (/^(utm_|fbclid|ttclid|gclid)/.test(k)) u.searchParams.delete(k); if (u.search !== n) history.replaceState(null, '', u); }
export function setGa(on: boolean) { try { on ? localStorage.removeItem(OFF) : localStorage.setItem(OFF, '1'); } catch { /* chế độ riêng tư */ } w[`ga-disable-${ID}`] = !on; if (on) startGa(); }
export function track(name: string, data: Record<string, string | number>) { if (loaded && gaOn()) gtag('event', name, data); }
