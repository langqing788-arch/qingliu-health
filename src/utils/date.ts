export function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function toLocalTimeInput(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function combineDateKeyAndTime(dateKey: string, timeHHMM: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const [hh, mm] = timeHHMM.split(':').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0);
  return dt.toISOString();
}

export function formatTimeShort(iso: string): string {
  const dt = new Date(iso);
  return toLocalTimeInput(dt);
}

export function formatDateCN(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  return `${y}年${m}月${d}日`;
}

export function formatMonthDay(dateKey: string): string {
  const [, m, d] = dateKey.split('-').map(Number);
  return `${m}/${d}`;
}

export function isLikelyNocturiaHour(timeHHMM: string): boolean {
  const [hh] = timeHHMM.split(':').map(Number);
  return hh >= 22 || hh < 6;
}

export function getWindowDateKeys(windowDays: number, endDate: Date = new Date()): string[] {
  const keys: string[] = [];
  const base = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
  for (let i = windowDays - 1; i >= 0; i -= 1) {
    const dt = new Date(base);
    dt.setDate(base.getDate() - i);
    keys.push(toLocalDateKey(dt));
  }
  return keys;
}

export function getMonthCalendarCells(year: number, monthIndex0: number): Array<{ dateKey: string | null; day: number | null }> {
  const firstDay = new Date(year, monthIndex0, 1);
  // Start week on Monday (0 = Mon ... 6 = Sun)
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex0 + 1, 0).getDate();
  const cells: Array<{ dateKey: string | null; day: number | null }> = [];

  for (let i = 0; i < startOffset; i += 1) {
    cells.push({ dateKey: null, day: null });
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const dt = new Date(year, monthIndex0, day);
    cells.push({ dateKey: toLocalDateKey(dt), day });
  }
  while (cells.length % 7 !== 0) {
    cells.push({ dateKey: null, day: null });
  }
  return cells;
}

export function daysBetweenIso(aIso: string, bIso: string): number {
  const ms = Math.abs(new Date(bIso).getTime() - new Date(aIso).getTime());
  return ms / (1000 * 60 * 60 * 24);
}
