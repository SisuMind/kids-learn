export function today(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function toUTC(dateStr: string): number {
  const [y = 1970, m = 1, d = 1] = dateStr.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function addDays(dateStr: string, n: number): string {
  const ms = toUTC(dateStr) + n * 86400000;
  const dt = new Date(ms);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

export function daysBetween(from: string, to: string): number {
  return Math.round((toUTC(to) - toUTC(from)) / 86400000);
}

export function recentDays(endDate: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addDays(endDate, i - count + 1));
}

export function weekdayLabel(dateStr: string): string {
  const names = ['日', '一', '二', '三', '四', '五', '六'];
  const [y = 1970, m = 1, d = 1] = dateStr.split('-').map(Number);
  return `周${names[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] ?? ''}`;
}
