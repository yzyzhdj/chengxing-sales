import { DeleteOutlined, DownloadOutlined, EditOutlined, EyeOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { PURCHASE_ORDER_STATUSES, PURCHASE_STATUS_LABELS } from '@chengxing/contracts';
import type { Paginated, PurchaseOrderDTO } from '@chengxing/contracts';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App, Button, DatePicker, Input, Popconfirm, Select, Tag } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import { useMemo, useState } from 'react';
import { apiFetch, buildQuery, downloadExport } from '../../api/client';
import { queryKeys } from '../../api/keys';
import { useAuth } from '../../auth/AuthContext';
import PageHeader from '../../components/PageHeader';
import ResponsiveList from '../../components/ResponsiveList';
import { OwnerSelect, SupplierSelect } from '../../components/Selects';
import { ErrorState } from '../../components/States';
import { formatCurrency, formatDate, purchaseStatusColors } from '../../utils/format';
import { getErrorMessage } from '../../utils/form';
import PurchaseOrderDetailDrawer from './PurchaseOrderDetailDrawer';
import PurchaseOrderFormDrawer from './PurchaseOrderFormDrawer';

const { RangePicker } = DatePicker;

interface Filters {
  page: number;
  pageSize: number;
  keyword: string;
  status?: string;
  supplierId?: string;
  ownerId?: string;
  startDate?: string;
  endDate?: string;
}

const initialFilters: Filters = { page: 1, pageSize: 10, keyword: '' };

export default function PurchaseOrdersPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const { message } = App.useApp();
  const queryClient = useQueryClient();

  const [filters, setFilters] = useState<Filters>(initialFilters);
  const [draft, setDraft] = useState<Filters>(initialFilters);
  const [dateRange, setDateRange] = useState<[dayjs.Dayjs, dayjs.Dayjs] | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<PurchaseOrderDTO | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string>();

  const params = useMemo(() => {
    const { page, pageSize, keyword, status, supplierId, ownerId, startDate, endDate } = filters;
    return { page, pageSize, keyword, ...(status ? { status } : {}), ...(supplierId ? { supplierId } : {}), ...(ownerId ? { ownerId } : {}), ...(startDate ? { startDate } : {}), ...(endDate ? { endDate } : {}) };
  }, [filters]);

  const { data, isFetching, error, refetch } = useQuery({
    queryKey: queryKeys.purchaseOrders.list(params),
    queryFn: () => apiFetch<Paginated<PurchaseOrderDTO>>(`/purchase-orders${buildQuery(params)}`),
    placeholderData: keepPreviousData,
  });

  const applyFilters = () => {
    const [start, end] = dateRange || [];
    setFilters({ ...draft, startDate: start ? start.format('YYYY-MM-DD') : undefined, endDate: end ? end.format('YYYY-MM-DD') : undefined, page: 1 });
  };

  const resetFilters = () => {
    setDraft(initialFilters);
    setDateRange(null);
    setFilters(initialFilters);
  };

  const exportMutation = useMutation({
    mutationFn: () => downloadExport('purchase-orders', params),
    onSuccess: () => message.success('采购订单导出成功'),
    onError: (error) => message.error(getErrorMessage(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/purchase-orders/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      message.success('采购订单已删除');
      void queryClient.invalidateQueries({ queryKey: queryKeys.purchaseOrders.lists() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.orders.lists() });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (error) => message.error(getErrorMessage(error)),
    onSettled: () => setDeletingId(undefined),
  });

  const columns = useMemo<ColumnsType<PurchaseOrderDTO>>(() => [
    { title: '采购单号', dataIndex: 'purchaseNo', width: 150, fixed: 'left', render: (value) => <span className="table-primary">{value}</span> },
    { title: '供应商', dataIndex: ['supplier', 'name'], width: 200 },
    { title: '关联销售订单', dataIndex: 'order', width: 220, render: (value) => (value ? `${value.orderNo} · ${value.name}` : '独立采购') },
    { title: '采购金额（元）', dataIndex: 'amount', width: 140, align: 'right', render: (value: number) => formatCurrency(value) },
    { title: '已付（元）', dataIndex: 'paidAmount', width: 130, align: 'right', render: (value: number) => formatCurrency(value) },
    { title: '应付（元）', dataIndex: 'payable', width: 130, align: 'right', render: (value: number) => <span className={value > 0 ? 'amount-negative' : ''}>{formatCurrency(value)}</span> },
    { title: '状态', dataIndex: 'status', width: 100, render: (value: keyof typeof PURCHASE_STATUS_LABELS) => <Tag color={purchaseStatusColors[value]}>{PURCHASE_STATUS_LABELS[value]}</Tag> },
    { title: '预计付款', dataIndex: 'expectedPayDate', width: 120, render: (value: string) => value ? formatDate(value) : '—' },
    { title: '负责人', dataIndex: ['owner', 'name'], width: 100 },
    {
      title: '操作', key: 'actions', width: 200, fixed: 'right',
      render: (_, record) => (
        <div className="table-actions">
          <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => setDetailId(record.id)}>详情</Button>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => { setEditing(record); setFormOpen(true); }}>编辑</Button>
          <Popconfirm
            title="删除采购订单"
            description={`确定删除采购单“${record.purchaseNo}”吗？关联订单成本会同步回写。`}
            okText="确认删除" cancelText="取消" okButtonProps={{ danger: true, loading: deletingId === record.id && deleteMutation.isPending }}
            onConfirm={() => { setDeletingId(record.id); deleteMutation.mutate(record.id); }}
          >
            <Button type="link" size="small" danger icon={<DeleteOutlined />} loading={deletingId === record.id && deleteMutation.isPending}>删除</Button>
          </Popconfirm>
        </div>
      ),
    },
  ], [deletingId, deleteMutation]);

  const statusOptions = PURCHASE_ORDER_STATUSES.map((status) => ({ value: status, label: PURCHASE_STATUS_LABELS[status] }));

  return (
    <div>
      <PageHeader
        title="采购管理"
        description="登记采购订单归集成本，记录付款流水，自动计算应付账款"
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => { setEditing(null); setFormOpen(true); }}>新增采购订单</Button>
        }
      />
      <div className="filter-panel">
        <div className="filter-controls">
          <Input
            className="filter-keyword"
            allowClear
            value={draft.keyword}
            placeholder="搜索采购单号或备注"
            onChange={(event) => setDraft((current) => ({ ...current, keyword: event.target.value }))}
            onPressEnter={applyFilters}
          />
          <Select
            allowClear
            value={draft.status}
            placeholder="采购状态"
            options={statusOptions}
            style={{ width: 130 }}
            onChange={(value) => setDraft((current) => ({ ...current, status: value }))}
          />
          <SupplierSelect
            value={draft.supplierId}
            placeholder="全部供应商"
            style={{ width: 220 }}
            onChange={(value) => setDraft((current) => ({ ...current, supplierId: value ?? undefined }))}
          />
          {isAdmin && (
            <OwnerSelect
              value={draft.ownerId}
              placeholder="全部负责人"
              style={{ width: 140 }}
              onChange={(value) => setDraft((current) => ({ ...current, ownerId: value ?? undefined }))}
            />
          )}
          <RangePicker value={dateRange} onChange={(value) => setDateRange(value as [dayjs.Dayjs, dayjs.Dayjs] | null)} />
          <Button type="primary" icon={<SearchOutlined />} onClick={applyFilters}>查询</Button>
          <Button onClick={resetFilters}>重置</Button>
          <Button icon={<DownloadOutlined />} loading={exportMutation.isPending} onClick={() => exportMutation.mutate()}>导出</Button>
        </div>
      </div>
      {error && !data ? <ErrorState error={error} onRetry={() => void refetch()} /> : (
        <div className="list-panel">
          <ResponsiveList<PurchaseOrderDTO>
            dataSource={data?.items || []}
            columns={columns}
            loading={isFetching}
            scrollX={1500}
            emptyText="暂无符合条件的采购订单"
            pagination={{
              current: filters.page, pageSize: filters.pageSize, total: data?.total || 0,
              showSizeChanger: true, showQuickJumper: true, pageSizeOptions: [10, 20, 50],
              showTotal: (total) => `共 ${total} 条采购订单`,
              onChange: (page, pageSize) => setFilters((current) => ({ ...current, page, pageSize })),
            }}
            renderCard={(record) => (
              <article className="record-card" key={record.id}>
                <div className="record-card-header">
                  <div className="record-title">
                    <strong>{record.supplier.name}</strong>
                    <span className="record-subtitle">{record.purchaseNo}</span>
                  </div>
                  <Tag color={purchaseStatusColors[record.status]}>{PURCHASE_STATUS_LABELS[record.status]}</Tag>
                </div>
                <div className="record-grid">
                  <div className="record-field record-field-full">
                    <span className="record-field-label">关联销售订单</span>
                    <span className="record-field-value">{record.order ? `${record.order.orderNo} · ${record.order.name}` : '独立采购'}</span>
                  </div>
                  <div className="record-field"><span className="record-field-label">采购金额</span><span className="record-field-value amount-text">{formatCurrency(record.amount)}</span></div>
                  <div className="record-field"><span className="record-field-label">已付</span><span className="record-field-value">{formatCurrency(record.paidAmount)}</span></div>
                  <div className="record-field"><span className="record-field-label">应付</span><span className={record.payable > 0 ? 'record-field-value amount-negative' : 'record-field-value'}>{formatCurrency(record.payable)}</span></div>
                  <div className="record-field"><span className="record-field-label">预计付款</span><span className="record-field-value">{record.expectedPayDate ? formatDate(record.expectedPayDate) : '—'}</span></div>
                  <div className="record-field"><span className="record-field-label">负责人</span><span className="record-field-value">{record.owner.name}</span></div>
                </div>
                <div className="record-actions">
                  <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => setDetailId(record.id)}>详情</Button>
                  <Button type="link" size="small" icon={<EditOutlined />} onClick={() => { setEditing(record); setFormOpen(true); }}>编辑</Button>
                  <Popconfirm
                    title="删除采购订单"
                    description={`确定删除采购单“${record.purchaseNo}”吗？关联订单成本会同步回写。`}
                    okText="确认删除" cancelText="取消" okButtonProps={{ danger: true, loading: deletingId === record.id && deleteMutation.isPending }}
                    onConfirm={() => { setDeletingId(record.id); deleteMutation.mutate(record.id); }}
                  >
                    <Button type="link" size="small" danger icon={<DeleteOutlined />} loading={deletingId === record.id && deleteMutation.isPending}>删除</Button>
                  </Popconfirm>
                </div>
              </article>
            )}
          />
        </div>
      )}
      <PurchaseOrderFormDrawer open={formOpen} purchaseOrder={editing} onClose={() => setFormOpen(false)} />
      <PurchaseOrderDetailDrawer purchaseOrderId={detailId} onClose={() => setDetailId(null)} />
    </div>
  );
}
