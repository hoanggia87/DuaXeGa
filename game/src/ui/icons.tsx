/** Bộ biểu tượng vẽ riêng: nét tròn, dày đều, lưới 24 */
const P: Record<string, string> = {
  play: '<path d="M8 5.6c0-1.2 1.3-2 2.4-1.3l9 6.3c.9.6.9 2 0 2.6l-9 6.4C9.300 20.300 8 19.500 8 18.300z" fill="currentColor"/>',
  pause: '<path d="M8.500 5.500v13M15.500 5.500v13" stroke-width="4"/>',
  brake: '<path d="M12 4.5v10M7 10.500l5 5 5-5M6 19.500h12"/>',
  gear: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.640 5.640l2.120 2.120M16.240 16.240l2.120 2.120M5.640 18.360l2.120-2.120M16.240 7.760l2.120-2.120" stroke-width="3.200"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  back: '<path d="M14.500 5.500L8 12l6.500 6.500"/>', next: '<path d="M9.500 5.500L16 12l-6.500 6.500"/>', check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>', close: '<path d="M6.500 6.500l11 11M17.500 6.500l-11 11"/>',
  replay: '<path d="M19 12a7 7 0 1 1-2.300-5.200"/><path d="M19.500 3.500v4.300h-4.300"/>',
  home: '<path d="M4 11.500L12 4.500l8 7M6.500 10v8.500a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1V10M10.500 19v-4.500h3V19"/>',
  sound: '<path d="M4 9.500v5h3.500l4.500 4v-13l-4.500 4z" fill="currentColor"/><path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>',
  mute: '<path d="M4 9.500v5h3.500l4.500 4v-13l-4.500 4z" fill="currentColor"/><path d="M16 9.500l5 5M21 9.500l-5 5"/>',
  music: '<path d="M9 17.500V6l10-2v11.500"/><circle cx="6.500" cy="17.500" r="2.500" fill="currentColor"/><circle cx="16.500" cy="15.500" r="2.500" fill="currentColor"/>',
  map: '<path d="M4.500 17c0-4 5-2.500 5-6.500S4.500 7 7.500 5s7 0 7 3.500-1 4 2 5 4 5.500-1 5.500H7c-1.500 0-2.500-.7-2.500-2z"/>',
  flag: '<path d="M6 21V4.500M6 5c4-2 6 2 12 0v8.500c-6 2-8-2-12 0"/>',
  trophy: '<path d="M8 4h8v6a4 4 0 0 1-8 0zM8 6H4.500c0 3 1 4.500 3.700 5M16 6h3.500c0 3-1 4.500-3.700 5M12 14v3.500M8.500 20h7"/>',
  star: '<path d="M12 3.200l2.700 5.500 6 .9-4.300 4.200 1 6-5.400-2.800-5.400 2.800 1-6-4.300-4.200 6-.9z" fill="currentColor"/>',
  clock: '<circle cx="12" cy="13" r="7.500"/><path d="M12 9v4l2.500 2M10 2.800h4"/>',
  full: '<path d="M4 9V4.500h4.500M20 9V4.500h-4.500M4 15v4.500h4.500M20 15v4.500h-4.500"/>', shrink: '<path d="M8.500 4v4.500H4M15.500 4v4.500H20M8.500 20v-4.500H4M15.500 20v-4.500H20"/>',
  help: '<path d="M8 8.800a4 4 0 1 1 5.800 3.600c-1.200.6-1.800 1.300-1.800 2.800" stroke-width="3"/><circle cx="12" cy="19.300" r="1.200" fill="currentColor"/>',
  phone: '<rect x="7" y="2.500" width="10" height="19" rx="2.500"/><path d="M11 18.500h2"/>', keyboard: '<rect x="2.500" y="6" width="19" height="12" rx="2.500"/><path d="M6.500 10h.01M10.200 10h.01M13.800 10h.01M17.500 10h.01M8 14h8"/>', touch: '<path d="M9 12V5.500a1.700 1.700 0 0 1 3.400 0V11l4.600 1c1.300.3 2 1.300 1.800 2.600L18 20H10.500L6 14.500c-1-1.500.8-3 2-1.800z"/>',
  bolt: '<path d="M13.500 3L6 13.500h5L10 21l8-11h-5.200z"/>', drift: '<path d="M4 18c9 1 12-4 12-10M16 8l-3.500 3M16 8l3 3.500M4 13.500c4 .3 6-1 7-3.500"/>', hit: '<path d="M12 3l1.800 5L19 5.500 16.500 10.500l5 1.500-5 1.700 2.500 5-5-2.500L12 21l-1.700-5-5 2.500 2.500-5-5-1.500 5-1.500L5.300 5.500l5 2.500z"/>', gift: '<path d="M4.500 11h15v8.500h-15zM3.500 7.500h17V11h-17zM12 7.500v12M12 7.500C9 7.500 7 6.500 7.500 4.700S11 4 12 7.500c1-3.500 4-4.500 4.500-2.800S15 7.500 12 7.500"/>',
  eye: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800" fill="currentColor"/>', screen: '<rect x="3" y="4.500" width="18" height="12" rx="2.500"/><path d="M8.500 20h7M12 16.500V20"/>',
};
export type IconName = string;
export const Icon = ({ name }: { name: IconName }) => <svg className="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: P[name] ?? '' }} />;
/** Mào gà: dấu hiệu riêng của game, gắn trên bảng và biển tên */
export const Comb = () => <svg className="comb" viewBox="0 0 64 30" aria-hidden="true"><path d="M4 30C-1 18 8 9 15 15 14 3 27-2 32 8c6-9 19-4 16 7 9-5 16 5 12 15z" /></svg>;
