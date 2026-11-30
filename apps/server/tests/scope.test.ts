import { describe, expect, it } from 'vitest';
import type { SessionUser } from '@chengxing/contracts';
import { listOwnerId, scopedOwnerId } from '../src/lib/scope.js';
import { currentShanghaiMonthStart, recentShanghaiMonths } from '../src/lib/dates.js';

const admin: SessionUser = { id: 'admin-id', username: 'admin', name: '管理员', role: 'ADMIN', status: 'ACTIVE', lastLoginAt: null };
const sales: SessionUser = { id: 'sales-id', username: 'sales01', name: '销售', role: 'SALES', status: 'ACTIVE', lastLoginAt: null };

describe('数据权限范围', () => {
  it('销售创建和查询始终强制本人', () => {
    expect(scopedOwnerId(sales, 'another-user')).toBe('sales-id');
    expect(listOwnerId(sales, 'another-user')).toBe('sales-id');
    expect(listOwnerId(sales)).toBe('sales-id');
  });

  it('管理员可以分配和筛选其他负责人', () => {
    expect(scopedOwnerId(admin, 'another-user')).toBe('another-user');
    expect(scopedOwnerId(admin)).toBe('admin-id');
    expect(listOwnerId(admin, 'another-user')).toBe('another-user');
    expect(listOwnerId(admin)).toBeUndefined();
  });
});

describe('上海时区边界', () => {
  it('本月边界正确转换为 UTC', () => {
    const now = new Date('2026-11-30T16:30:00.000Z');
    expect(currentShanghaiMonthStart(now).toISOString()).toBe('2026-11-30T16:00:00.000Z');
  });

  it('近六个月包含本月且月份连续', () => {
    const months = recentShanghaiMonths(new Date('2026-11-30T16:30:00.000Z'));
    expect(months.map((item) => item.month)).toEqual(['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']);
    expect(months[0]!.dateStart.toISOString()).toBe('2026-07-01T00:00:00.000Z');
    expect(months[5]!.end.toISOString()).toBe('2026-12-31T16:00:00.000Z');
  });
});
