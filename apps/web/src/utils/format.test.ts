import { describe, expect, it } from 'vitest';
import { formatCompactCurrency, formatCurrency, formatDate, formatDateTime, orderStatusColors } from './format';

describe('业务格式化工具', () => {
  it('按人民币格式展示金额并处理异常值', () => {
    expect(formatCurrency(1234567.89)).toBe('¥1,234,567.89');
    expect(formatCurrency(0)).toBe('¥0.00');
    expect(formatCurrency(undefined)).toBe('—');
    expect(formatCurrency(Number.NaN)).toBe('—');
    expect(formatCompactCurrency(260000)).toBe('¥26.0万');
  });

  it('统一日期时间格式和空值占位', () => {
    expect(formatDate('2026-06-01')).toBe('2026-06-01');
    expect(formatDateTime('2026-06-01 08:30:00')).toBe('2026-06-01 08:30');
    expect(formatDate(null)).toBe('—');
    expect(formatDateTime('not-a-date')).toBe('—');
  });

  it('为每种订单状态提供颜色', () => {
    expect(orderStatusColors).toEqual({
      PENDING: 'gold',
      SIGNED: 'blue',
      COMPLETED: 'green',
      CANCELLED: 'default',
    });
  });
});
