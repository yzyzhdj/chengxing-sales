const SHANGHAI_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const formatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function shanghaiDateParts(date: Date) {
  const parts = formatter.formatToParts(date);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return { year: get('year'), month: get('month'), day: get('day') };
}

export function shanghaiMonthStart(year: number, monthIndex: number): Date {
  return new Date(Date.UTC(year, monthIndex, 1) - SHANGHAI_OFFSET_MS);
}

export function currentShanghaiMonthStart(now = new Date()): Date {
  const { year, month } = shanghaiDateParts(now);
  return shanghaiMonthStart(year, month - 1);
}

export function nextShanghaiMonthStart(start: Date): Date {
  const shifted = new Date(start.getTime() + SHANGHAI_OFFSET_MS);
  return shanghaiMonthStart(shifted.getUTCFullYear(), shifted.getUTCMonth() + 1);
}

export function recentShanghaiMonths(now = new Date(), count = 6) {
  const { year, month } = shanghaiDateParts(now);
  return Array.from({ length: count }, (_, index) => {
    const offset = index - count + 1;
    const date = new Date(Date.UTC(year, month - 1 + offset, 1));
    const start = shanghaiMonthStart(date.getUTCFullYear(), date.getUTCMonth());
    return {
      month: `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`,
      start,
      end: nextShanghaiMonthStart(start),
      dateStart: new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1)),
      dateEnd: new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1)),
    };
  });
}

/** 返回上海时区当天的日期字符串 YYYY-MM-DD（用于 actualPayDate 等"取当日"的场景，保证 NFR-3 时区一致）。 */
export function shanghaiTodayDate(date = new Date()): string {
  const { year, month, day } = shanghaiDateParts(date);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function dateOnlyStart(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

export function dateOnlyEndExclusive(value: string): Date {
  return new Date(dateOnlyStart(value).getTime() + DAY_MS);
}

export function shanghaiDayStart(value: string): Date {
  return new Date(`${value}T00:00:00+08:00`);
}

export function shanghaiDayEndExclusive(value: string): Date {
  return new Date(shanghaiDayStart(value).getTime() + DAY_MS);
}
