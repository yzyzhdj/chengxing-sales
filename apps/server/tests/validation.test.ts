import { describe, expect, it } from 'vitest';
import {
  customerListQuerySchema,
  orderListQuerySchema,
  paginationShape,
  visitListQuerySchema,
} from '../src/lib/validation.js';
import { z } from 'zod';

describe('查询参数校验', () => {
  it('提供统一分页默认值并限制 pageSize', () => {
    expect(customerListQuerySchema.parse({})).toMatchObject({ page: 1, pageSize: 10 });
    expect(customerListQuerySchema.parse({ page: '2', pageSize: '100' })).toMatchObject({ page: 2, pageSize: 100 });
    expect(customerListQuerySchema.safeParse({ pageSize: 101 }).success).toBe(false);
    expect(customerListQuerySchema.safeParse({ page: 0 }).success).toBe(false);
    expect(z.object(paginationShape).parse({}).pageSize).toBe(10);
  });

  it('拒绝非法日期范围、状态和客户等级', () => {
    expect(orderListQuerySchema.safeParse({ startDate: '2026-12-02', endDate: '2026-12-01' }).success).toBe(false);
    expect(orderListQuerySchema.safeParse({ startDate: '2026/12/01' }).success).toBe(false);
    expect(orderListQuerySchema.safeParse({ status: 'UNKNOWN' }).success).toBe(false);
    expect(customerListQuerySchema.safeParse({ level: 'D' }).success).toBe(false);
  });

  it('接受有效业务筛选并去除空关键字', () => {
    expect(visitListQuerySchema.parse({ keyword: '', method: '电话沟通', startDate: '2026-01-01', endDate: '2026-12-01' }))
      .toMatchObject({ keyword: undefined, method: '电话沟通', page: 1, pageSize: 10 });
    expect(customerListQuerySchema.parse({ keyword: ' 云澜 ', level: 'A' })).toMatchObject({ keyword: '云澜', level: 'A' });
  });
});
