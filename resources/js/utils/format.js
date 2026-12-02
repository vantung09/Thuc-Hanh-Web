export function formatVND(amount) {
  if (amount == null || Number.isNaN(Number(amount))) return '—';
  return `${Math.round(Number(amount)).toLocaleString('vi-VN')}₫`;
}

const WEEKDAYS = ['CN', 'Th 2', 'Th 3', 'Th 4', 'Th 5', 'Th 6', 'Th 7'];

export function buildDeliveryDays(sameDayCutoff = 18) {
  const now = new Date();
  const pastCutoff = now.getHours() >= sameDayCutoff;
  const startOffset = pastCutoff ? 1 : 0;
  const days = [];

  for (let i = 0; i < 4; i += 1) {
    const offset = startOffset + i;
    const d = new Date(now);
    d.setDate(now.getDate() + offset);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    let label = `${WEEKDAYS[d.getDay()]} ${dd}/${mm}`;
    if (offset === 0) label = 'Hôm nay';
    else if (offset === 1) label = 'Ngày mai';

    days.push({
      offset,
      label,
      sub: `${dd}/${mm}`,
    });
  }
  return days;
}

