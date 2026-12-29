/** Gõ năm sinh ra con giáp. Danh sách trong trang đã xếp đúng thứ tự Tý … Hợi (sim/characters.ts) */
const form = document.querySelector<HTMLFormElement>('.year')!, input = form.querySelector('input')!, out = form.querySelector('output')!, cast = [...document.querySelectorAll<HTMLElement>('.cast li')];
form.hidden = false; form.addEventListener('submit', (e) => e.preventDefault());
input.addEventListener('input', () => {
  const y = Number(input.value), ok = Number.isInteger(y) && y >= 1900 && y <= 2100, at = ok ? (y - 4) % 12 : -1;
  cast.forEach((li, i) => li.classList.toggle('me', i === at));
  out.textContent = ok ? `${cast[at].querySelector('b')!.textContent}! Sinh trước Tết thì tính lùi một năm.` : '';
});
export {};
