import { DeleteOutlined, DownloadOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import { CUSTOMER_LEVELS, CUSTOMER_SOURCES } from '@chengxing/contracts';
import type { CustomerDTO, CustomerLevel, Paginated } from '@chengxing/contracts';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App, Button, Input, Popconfirm, Select, Tag } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch, buildQuery, downloadExport } from '../../api/client';
import { queryKeys } from '../../api/keys';
import { useAuth } from '../../auth/AuthContext';
import PageHeader from '../../components/PageHeader';
import ResponsiveList from '../../components/ResponsiveList';
import { OwnerSelect } from '../../components/Selects';
import { ErrorState } from '../../components/States';
import { customerLevelColors, formatDate } from '../../utils/format';
import { getErrorMessage } from '../../utils/form';
import CustomerFormDrawer from './CustomerFormDrawer';

interface Filters {
  page: number;
  pageSize: number;
  keyword: string;
  level?: CustomerLevel;
  source?: string;
  ownerId?: string;
}

const initialFilters: Filters = { page: 1, pageSize: 10, keyword: '' };

export default function CustomersPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<Filters>(initialFilters);
  const [keywordInput, setKeywordInput] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CustomerDTO | null>(null);
  const [deletingId, setDeletingId] = useState<string>();

  const params = useMemo(() => ({
    ...filters,
    ownerId: isAdmin ? filters.ownerId : undefined,
  }), [filters, isAdmin]);
  const exportParams = useMemo(() => ({
    keyword: filters.keyword,
    level: filters.level,
    source: filters.source,
    ownerId: isAdmin ? filters.ownerId : undefined,
  }), [filters, isAdmin]);

  const { data, isFetching, error, refetch } = useQuery({
    queryKey: queryKeys.customers.list(params),
    queryFn: () => apiFetch<Paginated<CustomerDTO>>(`/customers${buildQuery(params)}`),
    placeholderData: keepPreviousData,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/customers/${id}`, { method: 'DELETE' }),
    onSuccess: (_, id) => {
      message.success('客户已删除');
      queryClient.removeQueries({ queryKey: queryKeys.customers.detail(id) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.customers.lists() });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (error) => message.error(getErrorMessage(error)),
    onSettled: () => setDeletingId(undefined),
  });

  const exportMutation = useMutation({
    mutationFn: () => downloadExport('customers', exportParams),
    onSuccess: (filename) => message.success(`已导出：${filename}`),
    onError: (error) => message.error(getErrorMessage(error)),
  });

  const openEdit = (customer: CustomerDTO) => {
    setEditing(customer);
    setFormOpen(true);
  };

  const columns = useMemo<ColumnsType<CustomerDTO>>(() => [
    { title: '客户编号', dataIndex: 'code', width: 165, render: (value) => <span className="muted-text">{value}</span> },
    {
      title: '客户名称',
      dataIndex: 'name',
      width: 230,
      render: (value, record) => <Link className="table-primary" to={`/customers/${record.id}`}>{value}</Link>,
    },
    { title: '等级', dataIndex: 'level', width: 80, render: (value: CustomerLevel) => <Tag color={customerLevelColors[value]}>{value} 级</Tag> },
    {
      title: '联系人',
      dataIndex: 'contactName',
      width: 155,
      render: (value, record) => <div>{value}<div className="table-secondary">{record.phone}</div></div>,
    },
    { title: '地区', dataIndex: 'region', width: 130, render: (value) => value || '—' },
    { title: '来源', dataIndex: 'source', width: 125, render: (value) => value || '—' },
    { title: '负责人', dataIndex: ['owner', 'name'], width: 105 },
    { title: '下次跟进', dataIndex: 'nextFollowUp', width: 125, render: formatDate },
    {
      title: '操作',
      key: 'actions',
      width: 140,
      fixed: 'right',
      render: (_, record) => (
        <div className="table-actions">
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEdit(record)}>编辑</Button>
          <Popconfirm
            title="删除客户"
            description={`确定删除“${record.name}”吗？关联数据可能受影响。`}
            okText="确认删除"
            cancelText="取消"
            okButtonProps={{ danger: true, loading: deletingId === record.id && deleteMutation.isPending }}
            onConfirm={() => {
              setDeletingId(record.id);
              deleteMutation.mutate(record.id);
            }}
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
        title="客户管理"
        description="沉淀客户资产，持续记录联系信息与合作进展"
        extra={
          <>
            <Button icon={<DownloadOutlined />} loading={exportMutation.isPending} onClick={() => exportMutation.mutate()}>导出</Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => { setEditing(null); setFormOpen(true); }}>新增客户</Button>
          </>
        }
      />
      <div className="filter-panel">
        <div className="filter-controls">
          <Input.Search
            className="filter-keyword"
            allowClear
            value={keywordInput}
            placeholder="搜索客户编号、名称或联系人"
            onChange={(event) => setKeywordInput(event.target.value)}
            onSearch={(value) => setFilters((current) => ({ ...current, keyword: value.trim(), page: 1 }))}
          />
          <Select
            className="filter-select"
            allowClear
            placeholder="客户等级"
            value={filters.level}
            options={CUSTOMER_LEVELS.map((level) => ({ value: level, label: `${level} 级` }))}
            onChange={(level) => setFilters((current) => ({ ...current, level, page: 1 }))}
          />
          <Select
            className="filter-select"
            allowClear
            placeholder="客户来源"
            value={filters.source}
            options={CUSTOMER_SOURCES.map((source) => ({ value: source, label: source }))}
            onChange={(source) => setFilters((current) => ({ ...current, source, page: 1 }))}
          />
          {isAdmin && (
            <OwnerSelect
              className="filter-select"
              placeholder="全部负责人"
              value={filters.ownerId}
              onChange={(ownerId) => setFilters((current) => ({ ...current, ownerId, page: 1 }))}
            />
          )}
          <Button onClick={() => { setKeywordInput(''); setFilters(initialFilters); }}>重置</Button>
        </div>
      </div>
      {error && !data ? <ErrorState error={error} onRetry={() => void refetch()} /> : (
        <div className="list-panel">
          <ResponsiveList<CustomerDTO>
            dataSource={data?.items || []}
            columns={columns}
            loading={isFetching}
            scrollX={1390}
            emptyText="暂无客户，点击“新增客户”建立第一份客户档案"
            pagination={{
              current: filters.page,
              pageSize: filters.pageSize,
              total: data?.total || 0,
              showSizeChanger: true,
              showQuickJumper: true,
              pageSizeOptions: [10, 20, 50],
              showTotal: (total) => `共 ${total} 位客户`,
              onChange: (page, pageSize) => setFilters((current) => ({ ...current, page, pageSize })),
            }}
            renderCard={(record) => (
              <article className="record-card" key={record.id}>
                <div className="record-card-header">
                  <div className="record-title">
                    <Link to={`/customers/${record.id}`}>{record.name}</Link>
                    <span className="record-subtitle">{record.code}</span>
                  </div>
                  <Tag color={customerLevelColors[record.level]}>{record.level} 级</Tag>
                </div>
                <div className="record-grid">
                  <div className="record-field"><span className="record-field-label">联系人</span><span className="record-field-value">{record.contactName} · {record.phone}</span></div>
                  <div className="record-field"><span className="record-field-label">地区</span><span className="record-field-value">{record.region || '—'}</span></div>
                  <div className="record-field"><span className="record-field-label">来源</span><span className="record-field-value">{record.source || '—'}</span></div>
                  <div className="record-field"><span className="record-field-label">负责人</span><span className="record-field-value">{record.owner.name}</span></div>
                  <div className="record-field record-field-full"><span className="record-field-label">下次跟进</span><span className="record-field-value">{formatDate(record.nextFollowUp)}</span></div>
                </div>
                <div className="record-actions">
                  <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEdit(record)}>编辑</Button>
                  <Popconfirm
                    title="删除客户"
                    description={`确定删除“${record.name}”吗？`}
                    okText="确认删除"
                    cancelText="取消"
                    okButtonProps={{ danger: true }}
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
      <CustomerFormDrawer open={formOpen} customer={editing} onClose={() => setFormOpen(false)} />
    </div>
  );
}
