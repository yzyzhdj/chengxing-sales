import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import type { Paginated, SupplierDTO } from '@chengxing/contracts';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App, Button, Input, Popconfirm } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useMemo, useState } from 'react';
import { apiFetch, buildQuery } from '../../api/client';
import { queryKeys } from '../../api/keys';
import { useAuth } from '../../auth/AuthContext';
import PageHeader from '../../components/PageHeader';
import ResponsiveList from '../../components/ResponsiveList';
import { ErrorState } from '../../components/States';
import { formatDate } from '../../utils/format';
import { getErrorMessage } from '../../utils/form';
import SupplierFormDrawer from './SupplierFormDrawer';

interface Filters {
  page: number;
  pageSize: number;
  keyword: string;
}

const initialFilters: Filters = { page: 1, pageSize: 10, keyword: '' };

export default function SuppliersPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<Filters>(initialFilters);
  const [keywordInput, setKeywordInput] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SupplierDTO | null>(null);
  const [deletingId, setDeletingId] = useState<string>();

  const params = useMemo(() => ({ ...filters }), [filters]);

  const { data, isFetching, error, refetch } = useQuery({
    queryKey: queryKeys.suppliers.list(params),
    queryFn: () => apiFetch<Paginated<SupplierDTO>>(`/suppliers${buildQuery(params)}`),
    placeholderData: keepPreviousData,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/suppliers/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      message.success('供应商已删除');
      void queryClient.invalidateQueries({ queryKey: queryKeys.suppliers.lists() });
      void queryClient.invalidateQueries({ queryKey: ['suppliers', 'options'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (error) => message.error(getErrorMessage(error)),
    onSettled: () => setDeletingId(undefined),
  });

  const openEdit = (supplier: SupplierDTO) => {
    setEditing(supplier);
    setFormOpen(true);
  };

  const columns = useMemo<ColumnsType<SupplierDTO>>(() => [
    { title: '供应商名称', dataIndex: 'name', width: 260, render: (value) => <span className="table-primary">{value}</span> },
    {
      title: '联系人', dataIndex: 'contactName', width: 170,
      render: (value, record) => <div>{value || '—'}<div className="table-secondary">{record.phone || '—'}</div></div>,
    },
    { title: '地址', dataIndex: 'address', width: 240, render: (value) => value || '—' },
    { title: '备注', dataIndex: 'remark', width: 220, render: (value) => value || '—' },
    { title: '创建时间', dataIndex: 'createdAt', width: 170, render: (value: string) => formatDate(value) },
    {
      title: '操作', key: 'actions', width: 140, fixed: 'right',
      render: (_, record) => (
        <div className="table-actions">
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEdit(record)}>编辑</Button>
          {isAdmin && (
            <Popconfirm
              title="删除供应商"
              description={`确定删除“${record.name}”吗？此操作不可撤销。`}
              okText="确认删除"
              cancelText="取消"
              okButtonProps={{ danger: true, loading: deletingId === record.id && deleteMutation.isPending }}
              onConfirm={() => { setDeletingId(record.id); deleteMutation.mutate(record.id); }}
            >
              <Button type="link" size="small" danger icon={<DeleteOutlined />} loading={deletingId === record.id && deleteMutation.isPending}>删除</Button>
            </Popconfirm>
          )}
        </div>
      ),
    },
  ], [deletingId, deleteMutation, isAdmin]);

  return (
    <div>
      <PageHeader
        title="供应商管理"
        description="维护供应商档案，为采购成本归集与应付管理提供基础数据"
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => { setEditing(null); setFormOpen(true); }}>新增供应商</Button>
        }
      />
      <div className="filter-panel">
        <div className="filter-controls">
          <Input.Search
            className="filter-keyword"
            allowClear
            value={keywordInput}
            placeholder="搜索供应商名称、联系人或电话"
            onChange={(event) => setKeywordInput(event.target.value)}
            onSearch={(value) => setFilters((current) => ({ ...current, keyword: value.trim(), page: 1 }))}
          />
          <Button onClick={() => { setKeywordInput(''); setFilters(initialFilters); }}>重置</Button>
        </div>
      </div>
      {error && !data ? <ErrorState error={error} onRetry={() => void refetch()} /> : (
        <div className="list-panel">
          <ResponsiveList<SupplierDTO>
            dataSource={data?.items || []}
            columns={columns}
            loading={isFetching}
            scrollX={1100}
            emptyText="暂无供应商，点击“新增供应商”建立第一份档案"
            pagination={{
              current: filters.page,
              pageSize: filters.pageSize,
              total: data?.total || 0,
              showSizeChanger: true,
              showQuickJumper: true,
              pageSizeOptions: [10, 20, 50],
              showTotal: (total) => `共 ${total} 家供应商`,
              onChange: (page, pageSize) => setFilters((current) => ({ ...current, page, pageSize })),
            }}
            renderCard={(record) => (
              <article className="record-card" key={record.id}>
                <div className="record-card-header">
                  <div className="record-title"><strong>{record.name}</strong></div>
                </div>
                <div className="record-grid">
                  <div className="record-field"><span className="record-field-label">联系人</span><span className="record-field-value">{record.contactName || '—'}</span></div>
                  <div className="record-field"><span className="record-field-label">联系电话</span><span className="record-field-value">{record.phone || '—'}</span></div>
                  <div className="record-field record-field-full"><span className="record-field-label">地址</span><span className="record-field-value">{record.address || '—'}</span></div>
                  <div className="record-field record-field-full"><span className="record-field-label">备注</span><span className="record-field-value">{record.remark || '—'}</span></div>
                </div>
                <div className="record-actions">
                  <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEdit(record)}>编辑</Button>
                  {isAdmin && (
                    <Popconfirm title="删除供应商" description={`确定删除“${record.name}”吗？`} okText="确认删除" cancelText="取消" okButtonProps={{ danger: true }} onConfirm={() => { setDeletingId(record.id); deleteMutation.mutate(record.id); }}>
                      <Button type="link" size="small" danger icon={<DeleteOutlined />} loading={deletingId === record.id && deleteMutation.isPending}>删除</Button>
                    </Popconfirm>
                  )}
                </div>
              </article>
            )}
          />
        </div>
      )}
      <SupplierFormDrawer open={formOpen} supplier={editing} onClose={() => setFormOpen(false)} />
    </div>
  );
}
