import type { CustomerLevel, OrderStatus, Role, UserStatus } from '@chengxing/contracts';
import dayjs from 'dayjs';

const currencyFormatter = new Intl.NumberFormat('zh-CN', {
  style: 'currency',
  currency: 'CNY',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatCurrency(value: number | null | undefined) {
  return typeof value === 'number' && Number.isFinite(value) ? currencyFormatter.format(value) : '—';
}

export function formatCompactCurrency(value: number) {
  if (Math.abs(value) >= 100000000) return `¥${(value / 100000000).toFixed(2)}亿`;
  if (Math.abs(value) >= 10000) return `¥${(value / 10000).toFixed(1)}万`;
  return formatCurrency(value);
}

export function formatDate(value: string | null | undefined) {
  if (!value) return '—';
  const date = dayjs(value);
  return date.isValid() ? date.format('YYYY-MM-DD') : '—';
}

export function formatDateTime(value: string | null | undefined) {
  if (!value) return '—';
  const date = dayjs(value);
  return date.isValid() ? date.format('YYYY-MM-DD HH:mm') : '—';
}

export const orderStatusColors: Record<OrderStatus, string> = {
  PENDING: 'gold',
  SIGNED: 'blue',
  COMPLETED: 'green',
  CANCELLED: 'default',
};

export const customerLevelColors: Record<CustomerLevel, string> = {
  A: 'red',
  B: 'geekblue',
  C: 'default',
};

export const roleColors: Record<Role, string> = {
  ADMIN: 'purple',
  SALES: 'blue',
};

export const userStatusColors: Record<UserStatus, string> = {
  ACTIVE: 'green',
  DISABLED: 'default',
};

export const visitMethodColors: Record<string, string> = {
  上门拜访: 'geekblue',
  电话沟通: 'green',
  视频会议: 'purple',
  微信沟通: 'cyan',
  其他: 'default',
};
