import { DeleteOutlined, DownloadOutlined, EditOutlined, EyeOutlined, PlusOutlined } from '@ant-design/icons';
import { VISIT_METHODS } from '@chengxing/contracts';
import type { Paginated, VisitDTO } from '@chengxing/contracts';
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
import { formatDateTime, visitMethodColors } from '../../utils/format';
import { getErrorMessage } from '../../utils/form';
import VisitDetailModal from './VisitDetailModal';
import VisitFormDrawer from './VisitFormDrawer';

interface Filters {
  page: number;
  pageSize: number;
  keyword: string;
  customerId?: string;
  ownerId?: string;
  method?: string;
}

type DateRange = [Dayjs | null, Dayjs | null] | null;
const initialFilters: Filters = { page: 1, pageSize: 10, keyword: '' };

export default function VisitsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<Filters>(initialFilters);
  const [keywordInput, setKeywordInput] = useState('');
  const [visitRange, setVisitRange] = useState<DateRange>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<VisitDTO | null>(null);
  const [selectedVisit, setSelectedVisit] = useState<VisitDTO | null>(null);
  const [deletingId, setDeletingId] = useState<string>();

  const filterParams = useMemo(() => ({
    keyword: filters.keyword,
    customerId: filters.customerId,
    ownerId: isAdmin ? filters.ownerId : undefined,
    method: filters.method,
    startDate: visitRange?.[0]?.format('YYYY-MM-DD'),
    endDate: visitRange?.[1]?.format('YYYY-MM-DD'),
  }), [filters, isAdmin, visitRange]);
  const params = useMemo(() => ({ ...filterParams, page: filters.page, pageSize: filters.pageSize }), [filterParams, filters.page, filters.pageSize]);

  const { data, isFetching, error, refetch } = useQuery({
    queryKey: queryKeys.visits.list(params),
    queryFn: () => apiFetch<Paginated<VisitDTO>>(`/visits${buildQuery(params)}`),
    placeholderData: keepPreviousData,
  });

  const deleteMutation = useMutation({
    mutationFn: (visit: VisitDTO) => apiFetch(`/visits/${visit.id}`, { method: 'DELETE' }),
    onSuccess: (_, visit) => {
      message.success('拜访记录已删除');
      void queryClient.invalidateQueries({ queryKey: queryKeys.visits.lists() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.customers.lists() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.customers.detail(visit.customerId) });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (error) => message.error(getErrorMessage(error)),
    onSettled: () => setDeletingId(undefined),
  });

  const exportMutation = useMutation({
    mutationFn: () => downloadExport('visits', filterParams),
    onSuccess: (filename) => message.success(`已导出：${filename}`),
    onError: (error) => message.error(getErrorMessage(error)),
  });

  const openEdit = (visit: VisitDTO) => {
    setEditing(visit);
    setFormOpen(true);
  };

  const columns = useMemo<ColumnsType<VisitDTO>>(() => [
    { title: '拜访时间', dataIndex: 'visitAt', width: 155, render: formatDateTime },
    {
      title: '客户', dataIndex: ['customer', 'name'], width: 210,
      render: (value, record) => <Link className="table-primary" to={`/customers/${record.customerId}`}>{value}</Link>,
    },
    { title: '联系人', dataIndex: 'contactName', width: 100 },
    { title: '方式', dataIndex: 'method', width: 105, render: (value) => <Tag color={visitMethodColors[value as string]}>{value}</Tag> },
    {
      title: '拜访内容', dataIndex: 'content', width: 250,
      render: (value, record) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <Typography.Text ellipsis={{ tooltip: value }} style={{ width: 195 }}>{value}</Typography.Text>
          <Button type="link" size="small" aria-label="查看拜访详情" icon={<EyeOutlined />} onClick={() => setSelectedVisit(record)} />
        </div>
      ),
    },
    { title: '结果', dataIndex: 'result', width: 200, render: (value) => value ? <Typography.Text ellipsis={{ tooltip: value }} style={{ width: 180 }}>{value}</Typography.Text> : '—' },
    { title: '下次拜访', dataIndex: 'nextVisitAt', width: 155, render: formatDateTime },
    { title: '负责人', dataIndex: ['owner', 'name'], width: 100 },
    {
      title: '操作', key: 'actions', width: 190, fixed: 'right',
      render: (_, record) => (
        <div className="table-actions">
          <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => setSelectedVisit(record)}>详情</Button>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEdit(record)}>编辑</Button>
          <Popconfirm
            title="删除拜访记录"
            description="确定删除这条拜访记录吗？此操作不可撤销。"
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
        title="拜访管理"
        description="记录每一次客户沟通，让跟进计划清晰可追踪"
        extra={
          <>
            <Button icon={<DownloadOutlined />} loading={exportMutation.isPending} onClick={() => exportMutation.mutate()}>导出</Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => { setEditing(null); setFormOpen(true); }}>新增拜访</Button>
          </>
        }
      />
      <div className="filter-panel">
        <div className="filter-controls">
          <Input.Search
            className="filter-keyword"
            allowClear
            value={keywordInput}
            placeholder="搜索客户、联系人或拜访内容"
            onChange={(event) => setKeywordInput(event.target.value)}
            onSearch={(value) => setFilters((current) => ({ ...current, keyword: value.trim(), page: 1 }))}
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
          <Select
            className="filter-select"
            allowClear
            placeholder="拜访方式"
            value={filters.method}
            options={VISIT_METHODS.map((method) => ({ value: method, label: method }))}
            onChange={(method) => setFilters((current) => ({ ...current, method, page: 1 }))}
          />
          <DatePicker.RangePicker
            className="filter-date"
            value={visitRange}
            placeholder={['拜访开始日期', '拜访结束日期']}
            onChange={(dates) => { setVisitRange(dates); setFilters((current) => ({ ...current, page: 1 })); }}
          />
          <Button onClick={() => { setKeywordInput(''); setVisitRange(null); setFilters(initialFilters); }}>重置</Button>
        </div>
      </div>
      {error && !data ? <ErrorState error={error} onRetry={() => void refetch()} /> : (
        <div className="list-panel">
          <ResponsiveList<VisitDTO>
            dataSource={data?.items || []}
            columns={columns}
            loading={isFetching}
            scrollX={1630}
            emptyText="暂无拜访记录，及时记录客户沟通情况"
            pagination={{
              current: filters.page,
              pageSize: filters.pageSize,
              total: data?.total || 0,
              showSizeChanger: true,
              showQuickJumper: true,
              pageSizeOptions: [10, 20, 50],
              showTotal: (total) => `共 ${total} 次拜访`,
              onChange: (page, pageSize) => setFilters((current) => ({ ...current, page, pageSize })),
            }}
            renderCard={(record) => (
              <article className="record-card" key={record.id}>
                <div className="record-card-header">
                  <div className="record-title"><strong>{formatDateTime(record.visitAt)}</strong><span className="record-subtitle">联系人：{record.contactName} · 负责人：{record.owner.name}</span></div>
                  <Tag color={visitMethodColors[record.method]}>{record.method}</Tag>
                </div>
                <div className="record-grid">
                  <div className="record-field record-field-full"><span className="record-field-label">客户</span><Link to={`/customers/${record.customerId}`}>{record.customer.name}</Link></div>
                  <div className="record-field record-field-full"><span className="record-field-label">拜访内容</span><Typography.Paragraph className="record-field-value" ellipsis={{ rows: 2 }}>{record.content}</Typography.Paragraph></div>
                  <div className="record-field record-field-full"><span className="record-field-label">拜访结果</span><Typography.Paragraph className="record-field-value" ellipsis={{ rows: 2 }}>{record.result || '—'}</Typography.Paragraph></div>
                  <div className="record-field record-field-full"><span className="record-field-label">后续计划</span><span className="record-field-value">{record.nextPlan || '—'}</span></div>
                  <div className="record-field record-field-full"><span className="record-field-label">下次拜访</span><span className="record-field-value">{formatDateTime(record.nextVisitAt)}</span></div>
                </div>
                <div className="record-actions">
                  <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => setSelectedVisit(record)}>完整详情</Button>
                  <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEdit(record)}>编辑</Button>
                  <Popconfirm title="删除拜访记录" description="确定删除这条拜访记录吗？" okText="确认删除" cancelText="取消" okButtonProps={{ danger: true }} onConfirm={() => { setDeletingId(record.id); deleteMutation.mutate(record); }}>
                    <Button type="link" size="small" danger icon={<DeleteOutlined />} loading={deletingId === record.id && deleteMutation.isPending}>删除</Button>
                  </Popconfirm>
                </div>
              </article>
            )}
          />
        </div>
      )}
      <VisitFormDrawer open={formOpen} visit={editing} onClose={() => setFormOpen(false)} />
      <VisitDetailModal visit={selectedVisit} onClose={() => setSelectedVisit(null)} />
    </div>
  );
}
