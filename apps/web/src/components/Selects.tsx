import type { CustomerDTO, Paginated, UserBrief } from '@chengxing/contracts';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Select, Spin } from 'antd';
import type { SelectProps } from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { apiFetch, buildQuery } from '../api/client';
import { queryKeys } from '../api/keys';

function useDebouncedValue(value: string) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), 250);
    return () => window.clearTimeout(timer);
  }, [value]);
  return debounced;
}

interface OwnerSelectProps extends SelectProps {
  currentOwner?: UserBrief;
}

export function OwnerSelect({ currentOwner, ...props }: OwnerSelectProps) {
  const { data, isFetching, error } = useQuery({
    queryKey: queryKeys.users.options,
    queryFn: () => apiFetch<Paginated<UserBrief>>(`/users${buildQuery({ page: 1, pageSize: 100, status: 'ACTIVE' })}`),
  });
  const options = useMemo(() => {
    const users = [...(data?.items || [])];
    if (currentOwner && !users.some((item) => item.id === currentOwner.id)) users.unshift(currentOwner);
    return users.map((user) => ({
      value: user.id,
      label: `${user.name}（${user.username}）${user.status === 'DISABLED' ? ' · 已停用' : ''}`,
    }));
  }, [data?.items, currentOwner]);
  return (
    <Select
      {...props}
      allowClear={props.allowClear ?? true}
      showSearch
      optionFilterProp="label"
      loading={isFetching}
      options={options}
      placeholder={props.placeholder || '请选择负责人'}
      notFoundContent={isFetching ? <Spin size="small" /> : error ? '负责人加载失败' : '暂无负责人'}
    />
  );
}

interface CustomerSelectProps extends SelectProps {
  currentCustomer?: { id: string; code: string; name: string };
}

export function CustomerSelect({ currentCustomer, onSearch, ...props }: CustomerSelectProps) {
  const [keyword, setKeyword] = useState('');
  const debouncedKeyword = useDebouncedValue(keyword);
  const { data, isFetching, error } = useQuery({
    queryKey: queryKeys.customers.options(debouncedKeyword),
    queryFn: () => apiFetch<Paginated<CustomerDTO>>(
      `/customers${buildQuery({ page: 1, pageSize: 20, keyword: debouncedKeyword })}`,
    ),
    placeholderData: keepPreviousData,
  });

  const options = useMemo(() => {
    const customers: Array<Pick<CustomerDTO, 'id' | 'code' | 'name'>> = [...(data?.items || [])];
    if (currentCustomer && !customers.some((item) => item.id === currentCustomer.id)) {
      customers.unshift(currentCustomer);
    }
    return customers.map((customer) => ({
      value: customer.id,
      label: `${customer.code} · ${customer.name}`,
    }));
  }, [data?.items, currentCustomer]);

  return (
    <Select
      {...props}
      allowClear={props.allowClear ?? true}
      showSearch
      filterOption={false}
      onSearch={(value) => {
        setKeyword(value);
        onSearch?.(value);
      }}
      loading={isFetching}
      options={options}
      placeholder={props.placeholder || '输入客户名称或编号搜索'}
      notFoundContent={isFetching ? <Spin size="small" /> : error ? '客户加载失败' : '未找到匹配客户'}
    />
  );
}
