export const queryKeys = {
  dashboard: (params?: object) => ['dashboard', params] as const,
  customers: {
    all: ['customers'] as const,
    lists: () => ['customers', 'list'] as const,
    list: (params: object) => ['customers', 'list', params] as const,
    details: () => ['customers', 'detail'] as const,
    detail: (id: string) => ['customers', 'detail', id] as const,
    options: (keyword: string) => ['customers', 'options', keyword] as const,
  },
  orders: {
    lists: () => ['orders', 'list'] as const,
    list: (params: object) => ['orders', 'list', params] as const,
  },
  visits: {
    lists: () => ['visits', 'list'] as const,
    list: (params: object) => ['visits', 'list', params] as const,
  },
  users: {
    lists: () => ['users', 'list'] as const,
    list: (params: object) => ['users', 'list', params] as const,
    options: ['users', 'options'] as const,
  },
};
