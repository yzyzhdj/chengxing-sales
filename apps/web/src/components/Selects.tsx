import type { CustomerDTO, OrderDTO, Paginated, PurchaseOrderDTO, SupplierDTO, UserBrief } from '@chengxing/contracts';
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

interface SupplierSelectProps extends SelectProps {
  currentSupplier?: { id: string; name: string };
}

export function SupplierSelect({ currentSupplier, ...props }: SupplierSelectProps) {
  const [keyword, setKeyword] = useState('');
  const debouncedKeyword = useDebouncedValue(keyword);
  const { data, isFetching, error } = useQuery({
    queryKey: queryKeys.suppliers.options(debouncedKeyword),
    queryFn: () => apiFetch<Paginated<SupplierDTO>>(
      `/suppliers${buildQuery({ page: 1, pageSize: 50, keyword: debouncedKeyword })}`,
    ),
    placeholderData: keepPreviousData,
  });
  const options = useMemo(() => {
    const suppliers: Array<Pick<SupplierDTO, 'id' | 'name'>> = [...(data?.items || [])];
    if (currentSupplier && !suppliers.some((item) => item.id === currentSupplier.id)) suppliers.unshift(currentSupplier);
    return suppliers.map((supplier) => ({ value: supplier.id, label: supplier.name }));
  }, [data?.items, currentSupplier]);
  return (
    <Select
      {...props}
      allowClear={props.allowClear ?? true}
      showSearch
      filterOption={false}
      onSearch={(value) => setKeyword(value)}
      loading={isFetching}
      options={options}
      placeholder={props.placeholder || '输入供应商名称搜索'}
      notFoundContent={isFetching ? <Spin size="small" /> : error ? '供应商加载失败' : '未找到匹配供应商'}
    />
  );
}

interface OrderSelectProps extends SelectProps {
  currentOrder?: { id: string; orderNo: string; name: string };
}

export function OrderSelect({ currentOrder, ...props }: OrderSelectProps) {
  const [keyword, setKeyword] = useState('');
  const debouncedKeyword = useDebouncedValue(keyword);
  const { data, isFetching, error } = useQuery({
    queryKey: queryKeys.orders.list({ keyword: debouncedKeyword, page: 1, pageSize: 20 }),
    queryFn: () => apiFetch<Paginated<OrderDTO>>(
      `/orders${buildQuery({ page: 1, pageSize: 20, keyword: debouncedKeyword })}`,
    ),
    placeholderData: keepPreviousData,
  });
  const options = useMemo(() => {
    const orders: Array<Pick<OrderDTO, 'id' | 'orderNo' | 'name'>> = [...(data?.items || [])];
    if (currentOrder && !orders.some((item) => item.id === currentOrder.id)) orders.unshift(currentOrder);
    return orders.map((order) => ({ value: order.id, label: `${order.orderNo} · ${order.name}` }));
  }, [data?.items, currentOrder]);
  return (
    <Select
      {...props}
      allowClear={props.allowClear ?? true}
      showSearch
      filterOption={false}
      onSearch={(value) => setKeyword(value)}
      loading={isFetching}
      options={options}
      placeholder={props.placeholder || '输入订单编号或名称搜索'}
      notFoundContent={isFetching ? <Spin size="small" /> : error ? '订单加载失败' : '未找到匹配订单'}
    />
  );
}

interface PurchaseOrderSelectProps extends SelectProps {
  currentPurchaseOrder?: { id: string; purchaseNo: string; supplier: { id: string; name: string } };
}

export function PurchaseOrderSelect({ currentPurchaseOrder, ...props }: PurchaseOrderSelectProps) {
  const [keyword, setKeyword] = useState('');
  const debouncedKeyword = useDebouncedValue(keyword);
  const { data, isFetching, error } = useQuery({
    queryKey: queryKeys.purchaseOrders.list({ keyword: debouncedKeyword, page: 1, pageSize: 20 }),
    queryFn: () => apiFetch<Paginated<PurchaseOrderDTO>>(
      `/purchase-orders${buildQuery({ page: 1, pageSize: 20, keyword: debouncedKeyword })}`,
    ),
    placeholderData: keepPreviousData,
  });
  const options = useMemo(() => {
    const orders: Array<Pick<PurchaseOrderDTO, 'id' | 'purchaseNo' | 'supplier'>> = [...(data?.items || [])];
    if (currentPurchaseOrder && !orders.some((item) => item.id === currentPurchaseOrder.id)) orders.unshift(currentPurchaseOrder);
    return orders.map((po) => ({ value: po.id, label: `${po.purchaseNo} · ${po.supplier.name}` }));
  }, [data?.items, currentPurchaseOrder]);
  return (
    <Select
      {...props}
      allowClear={props.allowClear ?? true}
      showSearch
      filterOption={false}
      onSearch={(value) => setKeyword(value)}
      loading={isFetching}
      options={options}
      placeholder={props.placeholder || '输入采购单号或供应商搜索'}
      notFoundContent={isFetching ? <Spin size="small" /> : error ? '采购订单加载失败' : '未找到匹配采购单'}
    />
  );
}
