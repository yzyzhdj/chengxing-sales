import { DeleteOutlined, DownloadOutlined, EditOutlined, FundOutlined, PlusOutlined } from '@ant-design/icons';
import { ORDER_STATUSES, ORDER_STATUS_LABELS } from '@chengxing/contracts';
import type { OrderDTO, OrderStatus, Paginated } from '@chengxing/contracts';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App, Button, DatePicker, Input, Popconfirm, Select, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { Dayjs } from 'dayjs';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch, buildQuery, downloadExport } from '../../api/client';
import { queryKeys } from '../../api/keys';
import { useAuth } from '../../auth/AuthContext';
import PageHeader from '../../components/PageHeader';
import ResponsiveList from '../../components/ResponsiveList';
import { CustomerSelect, OwnerSelect } from '../../components/Selects';
import { ErrorState } from '../../components/States';
import { formatCurrency, formatDate, formatPercent, orderStatusColors } from '../../utils/format';
import { getErrorMessage } from '../../utils/form';
import OrderDetailDrawer from './OrderDetailDrawer';
import OrderFormDrawer from './OrderFormDrawer';

interface Filters {
  page: number;
  pageSize: number;
  keyword: string;
  status?: OrderStatus;
  customerId?: string;
  ownerId?: string;
}

type DateRange = [Dayjs | null, Dayjs | null] | null;
const initialFilters: Filters = { page: 1, pageSize: 10, keyword: '' };

export default function OrdersPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<Filters>(initialFilters);
  const [keywordInput, setKeywordInput] = useState('');
  const [signRange, setSignRange] = useState<DateRange>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<OrderDTO | null>(null);
  const [detailOrderId, setDetailOrderId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string>();

  const filterParams = useMemo(() => ({
    keyword: filters.keyword,
    status: filters.status,
    customerId: filters.customerId,
    ownerId: isAdmin ? filters.ownerId : undefined,
    startDate: signRange?.[0]?.format('YYYY-MM-DD'),
    endDate: signRange?.[1]?.format('YYYY-MM-DD'),
  }), [filters, isAdmin, signRange]);
  const params = useMemo(() => ({ ...filterParams, page: filters.page, pageSize: filters.pageSize }), [filterParams, filters.page, filters.pageSize]);

  const { data, isFetching, error, refetch } = useQuery({
    queryKey: queryKeys.orders.list(params),
    queryFn: () => apiFetch<Paginated<OrderDTO>>(`/orders${buildQuery(params)}`),
    placeholderData: keepPreviousData,
  });

  const deleteMutation = useMutation({
    mutationFn: (order: OrderDTO) => apiFetch(`/orders/${order.id}`, { method: 'DELETE' }),
    onSuccess: (_, order) => {
      message.success('订单已删除');
      void queryClient.invalidateQueries({ queryKey: queryKeys.orders.lists() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.customers.lists() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.customers.detail(order.customerId) });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (error) => message.error(getErrorMessage(error)),
    onSettled: () => setDeletingId(undefined),
  });

  const exportMutation = useMutation({
    mutationFn: () => downloadExport('orders', filterParams),
    onSuccess: (filename) => message.success(`已导出：${filename}`),
    onError: (error) => message.error(getErrorMessage(error)),
  });

  const openEdit = (order: OrderDTO) => {
    setEditing(order);
    setFormOpen(true);
  };

  const columns = useMemo<ColumnsType<OrderDTO>>(() => [
    { title: '订单编号', dataIndex: 'orderNo', width: 165, render: (value) => <span className="muted-text">{value}</span> },
    { title: '订单 / 项目名称', dataIndex: 'name', width: 230, render: (value) => <span className="table-primary">{value}</span> },
    {
      title: '客户', dataIndex: ['customer', 'name'], width: 210,
      render: (value, record) => <Link className="table-primary" to={`/customers/${record.customerId}`}>{value}</Link>,
    },
    { title: '订单金额', dataIndex: 'amount', width: 140, align: 'right', render: (value) => <span className="amount-text">{formatCurrency(value)}</span> },
    { title: '成本', dataIndex: 'costAmount', width: 110, align: 'right', render: (value: number) => formatCurrency(value) },
    { title: '毛利', dataIndex: 'grossProfit', width: 110, align: 'right', render: (value: number) => formatCurrency(value) },
    { title: '毛利率', dataIndex: 'grossMargin', width: 95, align: 'right', render: (value: number | null) => (value === null ? '—' : formatPercent(value)) },
    { title: '已收', dataIndex: 'receivedAmount', width: 110, align: 'right', render: (value: number) => formatCurrency(value) },
    { title: '应收', dataIndex: 'receivable', width: 110, align: 'right', render: (value: number) => <span className={value > 0 ? 'amount-negative' : ''}>{formatCurrency(value)}</span> },
    { title: '状态', dataIndex: 'status', width: 100, render: (value: OrderStatus) => <Tag color={orderStatusColors[value]}>{ORDER_STATUS_LABELS[value]}</Tag> },
    { title: '签约日期', dataIndex: 'signDate', width: 120, render: formatDate },
    { title: '预计签约', dataIndex: 'expectedDate', width: 120, render: formatDate },
    { title: '负责人', dataIndex: ['owner', 'name'], width: 100 },
    { title: '产品摘要', dataIndex: 'productSummary', width: 190, render: (value) => value ? <Typography.Text ellipsis={{ tooltip: value }} style={{ width: 170 }}>{value}</Typography.Text> : '—' },
    {
      title: '操作', key: 'actions', width: 200, fixed: 'right',
      render: (_, record) => (
        <div className="table-actions">
          <Button type="link" size="small" icon={<FundOutlined />} onClick={() => setDetailOrderId(record.id)}>财务</Button>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEdit(record)}>编辑</Button>
          <Popconfirm
            title="删除订单"
            description={`确定删除订单“${record.orderNo}”吗？此操作不可撤销。`}
            okText="确认删除"
            cancelText="取消"
            okButtonProps={{ danger: true, loading: deletingId === record.id && deleteMutation.isPending }}
            onConfirm={() => { setDeletingId(record.id); deleteMutation.mutate(record); }}
          >
            <Button type="link" size="small" danger icon={<DeleteOutlined />} loading={deletingId === record.id && deleteMutation.isPending}>删除</Button>
          </Popconfirm>
        </div>
      ),
    },
  ], [deletingId, deleteMutation]);

  return (
    <div>
      <PageHeader
        title="订单管理"
        description="跟踪项目签约进程，规范订单与合同信息管理"
        extra={
          <>
            <Button icon={<DownloadOutlined />} loading={exportMutation.isPending} onClick={() => exportMutation.mutate()}>导出</Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => { setEditing(null); setFormOpen(true); }}>新增订单</Button>
          </>
        }
      />
      <div className="filter-panel">
        <div className="filter-controls">
          <Input.Search
            className="filter-keyword"
            allowClear
            value={keywordInput}
            placeholder="搜索订单编号、名称或客户"
            onChange={(event) => setKeywordInput(event.target.value)}
            onSearch={(value) => setFilters((current) => ({ ...current, keyword: value.trim(), page: 1 }))}
          />
          <Select
            className="filter-select"
            allowClear
            placeholder="订单状态"
            value={filters.status}
            options={ORDER_STATUSES.map((status) => ({ value: status, label: ORDER_STATUS_LABELS[status] }))}
            onChange={(status) => setFilters((current) => ({ ...current, status, page: 1 }))}
          />
          <CustomerSelect
            className="filter-customer-select"
            placeholder="全部客户"
            value={filters.customerId}
            onChange={(customerId) => setFilters((current) => ({ ...current, customerId, page: 1 }))}
          />
          {isAdmin && (
            <OwnerSelect
              className="filter-select"
              placeholder="全部负责人"
              value={filters.ownerId}
              onChange={(ownerId) => setFilters((current) => ({ ...current, ownerId, page: 1 }))}
            />
          )}
          <DatePicker.RangePicker
            className="filter-date"
            value={signRange}
            placeholder={['签约开始日期', '签约结束日期']}
            onChange={(dates) => { setSignRange(dates); setFilters((current) => ({ ...current, page: 1 })); }}
          />
          <Button onClick={() => { setKeywordInput(''); setSignRange(null); setFilters(initialFilters); }}>重置</Button>
        </div>
      </div>
      {error && !data ? <ErrorState error={error} onRetry={() => void refetch()} /> : (
        <div className="list-panel">
          <ResponsiveList<OrderDTO>
            dataSource={data?.items || []}
            columns={columns}
            loading={isFetching}
            scrollX={2220}
            emptyText="暂无符合条件的订单"
            pagination={{
              current: filters.page,
              pageSize: filters.pageSize,
              total: data?.total || 0,
              showSizeChanger: true,
              showQuickJumper: true,
              pageSizeOptions: [10, 20, 50],
              showTotal: (total) => `共 ${total} 笔订单`,
              onChange: (page, pageSize) => setFilters((current) => ({ ...current, page, pageSize })),
            }}
            renderCard={(record) => (
              <article className="record-card" key={record.id}>
                <div className="record-card-header">
                  <div className="record-title"><strong>{record.name}</strong><span className="record-subtitle">{record.orderNo}</span></div>
                  <Tag color={orderStatusColors[record.status]}>{ORDER_STATUS_LABELS[record.status]}</Tag>
                </div>
                <div className="record-grid">
                  <div className="record-field record-field-full"><span className="record-field-label">客户</span><Link to={`/customers/${record.customerId}`}>{record.customer.name}</Link></div>
                  <div className="record-field"><span className="record-field-label">订单金额</span><span className="record-field-value amount-text">{formatCurrency(record.amount)}</span></div>
                  <div className="record-field"><span className="record-field-label">负责人</span><span className="record-field-value">{record.owner.name}</span></div>
                  <div className="record-field"><span className="record-field-label">签约日期</span><span className="record-field-value">{formatDate(record.signDate)}</span></div>
                  <div className="record-field"><span className="record-field-label">预计签约</span><span className="record-field-value">{formatDate(record.expectedDate)}</span></div>
                  <div className="record-field record-field-full"><span className="record-field-label">产品摘要</span><span className="record-field-value">{record.productSummary || '—'}</span></div>
                  <div className="record-field record-field-full"><span className="record-field-label">备注</span><span className="record-field-value">{record.remark || '—'}</span></div>
                </div>
                <div className="record-actions">
                  <Button type="link" size="small" icon={<FundOutlined />} onClick={() => setDetailOrderId(record.id)}>财务</Button>
                  <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEdit(record)}>编辑</Button>
                  <Popconfirm title="删除订单" description={`确定删除订单“${record.orderNo}”吗？`} okText="确认删除" cancelText="取消" okButtonProps={{ danger: true }} onConfirm={() => { setDeletingId(record.id); deleteMutation.mutate(record); }}>
                    <Button type="link" size="small" danger icon={<DeleteOutlined />} loading={deletingId === record.id && deleteMutation.isPending}>删除</Button>
                  </Popconfirm>
                </div>
              </article>
            )}
          />
        </div>
      )}
      <OrderFormDrawer open={formOpen} order={editing} onClose={() => setFormOpen(false)} />
      <OrderDetailDrawer orderId={detailOrderId} onClose={() => setDetailOrderId(null)} />
    </div>
  );
}
