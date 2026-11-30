import { ArrowLeftOutlined, EyeOutlined } from '@ant-design/icons';
import { ORDER_STATUS_LABELS } from '@chengxing/contracts';
import type { CustomerDetailDTO, OrderDTO, VisitDTO } from '@chengxing/contracts';
import { useQuery } from '@tanstack/react-query';
import { Button, Descriptions, Skeleton, Tabs, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { apiFetch } from '../../api/client';
import { queryKeys } from '../../api/keys';
import PageHeader from '../../components/PageHeader';
import ResponsiveList from '../../components/ResponsiveList';
import { ErrorState } from '../../components/States';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { customerLevelColors, formatCurrency, formatDate, formatDateTime, orderStatusColors, visitMethodColors } from '../../utils/format';
import VisitDetailModal from '../visits/VisitDetailModal';

export default function CustomerDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const isMobile = useMediaQuery('(max-width: 768px)');
  const [selectedVisit, setSelectedVisit] = useState<VisitDTO | null>(null);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.customers.detail(id),
    queryFn: () => apiFetch<CustomerDetailDTO>(`/customers/${id}`),
    enabled: !!id,
  });

  const orderColumns = useMemo<ColumnsType<OrderDTO>>(() => [
    { title: '订单编号', dataIndex: 'orderNo', width: 160 },
    { title: '订单 / 项目名称', dataIndex: 'name', width: 210, render: (value) => <span className="table-primary">{value}</span> },
    { title: '金额', dataIndex: 'amount', width: 140, align: 'right', render: (value) => <span className="amount-text">{formatCurrency(value)}</span> },
    { title: '状态', dataIndex: 'status', width: 100, render: (value) => <Tag color={orderStatusColors[value as keyof typeof orderStatusColors]}>{ORDER_STATUS_LABELS[value as keyof typeof ORDER_STATUS_LABELS]}</Tag> },
    { title: '签约日期', dataIndex: 'signDate', width: 115, render: formatDate },
    { title: '预计签约', dataIndex: 'expectedDate', width: 115, render: formatDate },
    { title: '负责人', dataIndex: ['owner', 'name'], width: 95 },
    { title: '产品摘要', dataIndex: 'productSummary', width: 180, render: (value) => value ? <Typography.Text ellipsis={{ tooltip: value }} style={{ width: 160 }}>{value}</Typography.Text> : '—' },
    { title: '备注', dataIndex: 'remark', width: 180, render: (value) => value ? <Typography.Text ellipsis={{ tooltip: value }} style={{ width: 160 }}>{value}</Typography.Text> : '—' },
    { title: '创建时间', dataIndex: 'createdAt', width: 155, render: formatDateTime },
    { title: '更新时间', dataIndex: 'updatedAt', width: 155, render: formatDateTime },
  ], []);

  const visitColumns = useMemo<ColumnsType<VisitDTO>>(() => [
    { title: '拜访时间', dataIndex: 'visitAt', width: 155, render: formatDateTime },
    { title: '联系人', dataIndex: 'contactName', width: 100 },
    { title: '方式', dataIndex: 'method', width: 105, render: (value) => <Tag color={visitMethodColors[value as string]}>{value}</Tag> },
    { title: '拜访内容', dataIndex: 'content', width: 220, render: (value) => <Typography.Text ellipsis={{ tooltip: value }} style={{ width: 200 }}>{value}</Typography.Text> },
    { title: '结果', dataIndex: 'result', width: 180, render: (value) => value ? <Typography.Text ellipsis={{ tooltip: value }} style={{ width: 160 }}>{value}</Typography.Text> : '—' },
    { title: '后续计划', dataIndex: 'nextPlan', width: 180, render: (value) => value ? <Typography.Text ellipsis={{ tooltip: value }} style={{ width: 160 }}>{value}</Typography.Text> : '—' },
    { title: '下次拜访', dataIndex: 'nextVisitAt', width: 155, render: formatDateTime },
    { title: '负责人', dataIndex: ['owner', 'name'], width: 95 },
    { title: '操作', key: 'action', width: 90, fixed: 'right', render: (_, record) => <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => setSelectedVisit(record)}>详情</Button> },
  ], []);

  if (isLoading) {
    return <div><PageHeader title="客户详情" /><div className="detail-panel"><Skeleton active paragraph={{ rows: 12 }} /></div></div>;
  }
  if (error || !data) return <ErrorState error={error || new Error('未找到客户资料')} onRetry={() => void refetch()} />;

  const signedAmount = data.orders
    .filter((order) => ['SIGNED', 'COMPLETED'].includes(order.status))
    .reduce((total, order) => total + order.amount, 0);

  return (
    <div>
      <PageHeader
        title={data.name}
        description={`${data.code} · 客户全景资料与业务往来`}
        extra={<Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/customers')}>返回客户列表</Button>}
      />
      <div className="summary-grid">
        <div className="summary-card"><div className="summary-card-label">关联订单</div><div className="summary-card-value">{data.orderCount ?? data.orders.length} 笔</div></div>
        <div className="summary-card"><div className="summary-card-label">累计签约额</div><div className="summary-card-value">{formatCurrency(signedAmount)}</div></div>
        <div className="summary-card"><div className="summary-card-label">拜访记录</div><div className="summary-card-value">{data.visitCount ?? data.visits.length} 次</div></div>
      </div>
      <section className="detail-panel">
        <Descriptions title="客户资料" bordered column={isMobile ? 1 : 2} size={isMobile ? 'small' : 'middle'}>
          <Descriptions.Item label="客户编号">{data.code}</Descriptions.Item>
          <Descriptions.Item label="客户名称">{data.name}</Descriptions.Item>
          <Descriptions.Item label="客户等级"><Tag color={customerLevelColors[data.level]}>{data.level} 级</Tag></Descriptions.Item>
          <Descriptions.Item label="客户来源">{data.source || '—'}</Descriptions.Item>
          <Descriptions.Item label="所属行业">{data.industry || '—'}</Descriptions.Item>
          <Descriptions.Item label="所在地区">{data.region || '—'}</Descriptions.Item>
          <Descriptions.Item label="联系人">{data.contactName}</Descriptions.Item>
          <Descriptions.Item label="联系电话">{data.phone}</Descriptions.Item>
          <Descriptions.Item label="负责人">{data.owner.name}（{data.owner.username}）</Descriptions.Item>
          <Descriptions.Item label="下次跟进">{formatDate(data.nextFollowUp)}</Descriptions.Item>
          <Descriptions.Item label="联系地址" span={isMobile ? 1 : 2}>{data.address || '—'}</Descriptions.Item>
          <Descriptions.Item label="备注" span={isMobile ? 1 : 2}><p className="text-content">{data.remark || '—'}</p></Descriptions.Item>
          <Descriptions.Item label="创建时间">{formatDateTime(data.createdAt)}</Descriptions.Item>
          <Descriptions.Item label="更新时间">{formatDateTime(data.updatedAt)}</Descriptions.Item>
        </Descriptions>
      </section>
      <section className="list-panel detail-tabs">
        <Tabs
          defaultActiveKey="orders"
          items={[
            {
              key: 'orders',
              label: `关联订单（${data.orders.length}）`,
              children: (
                <ResponsiveList<OrderDTO>
                  dataSource={data.orders}
                  columns={orderColumns}
                  scrollX={1760}
                  emptyText="该客户暂无关联订单"
                  renderCard={(order) => (
                    <article className="record-card" key={order.id}>
                      <div className="record-card-header"><div className="record-title"><strong>{order.name}</strong><span className="record-subtitle">{order.orderNo}</span></div><Tag color={orderStatusColors[order.status]}>{ORDER_STATUS_LABELS[order.status]}</Tag></div>
                      <div className="record-grid">
                        <div className="record-field"><span className="record-field-label">订单金额</span><span className="record-field-value amount-text">{formatCurrency(order.amount)}</span></div>
                        <div className="record-field"><span className="record-field-label">负责人</span><span className="record-field-value">{order.owner.name}</span></div>
                        <div className="record-field"><span className="record-field-label">签约日期</span><span className="record-field-value">{formatDate(order.signDate)}</span></div>
                        <div className="record-field"><span className="record-field-label">预计签约</span><span className="record-field-value">{formatDate(order.expectedDate)}</span></div>
                        <div className="record-field record-field-full"><span className="record-field-label">产品摘要</span><span className="record-field-value">{order.productSummary || '—'}</span></div>
                        <div className="record-field record-field-full"><span className="record-field-label">备注</span><span className="record-field-value">{order.remark || '—'}</span></div>
                        <div className="record-field"><span className="record-field-label">创建时间</span><span className="record-field-value">{formatDateTime(order.createdAt)}</span></div>
                        <div className="record-field"><span className="record-field-label">更新时间</span><span className="record-field-value">{formatDateTime(order.updatedAt)}</span></div>
                      </div>
                    </article>
                  )}
                />
              ),
            },
            {
              key: 'visits',
              label: `拜访记录（${data.visits.length}）`,
              children: (
                <ResponsiveList<VisitDTO>
                  dataSource={data.visits}
                  columns={visitColumns}
                  scrollX={1450}
                  emptyText="该客户暂无拜访记录"
                  renderCard={(visit) => (
                    <article className="record-card" key={visit.id}>
                      <div className="record-card-header"><div className="record-title"><strong>{formatDateTime(visit.visitAt)}</strong><span className="record-subtitle">联系人：{visit.contactName}</span></div><Tag color={visitMethodColors[visit.method]}>{visit.method}</Tag></div>
                      <div className="record-grid">
                        <div className="record-field record-field-full"><span className="record-field-label">拜访内容</span><span className="record-field-value">{visit.content}</span></div>
                        <div className="record-field record-field-full"><span className="record-field-label">拜访结果</span><span className="record-field-value">{visit.result || '—'}</span></div>
                        <div className="record-field record-field-full"><span className="record-field-label">后续计划</span><span className="record-field-value">{visit.nextPlan || '—'}</span></div>
                        <div className="record-field"><span className="record-field-label">下次拜访</span><span className="record-field-value">{formatDateTime(visit.nextVisitAt)}</span></div>
                        <div className="record-field"><span className="record-field-label">负责人</span><span className="record-field-value">{visit.owner.name}</span></div>
                      </div>
                      <div className="record-actions"><Button type="link" size="small" icon={<EyeOutlined />} onClick={() => setSelectedVisit(visit)}>查看完整详情</Button></div>
                    </article>
                  )}
                />
              ),
            },
          ]}
        />
      </section>
      <VisitDetailModal visit={selectedVisit} onClose={() => setSelectedVisit(null)} />
    </div>
  );
}
