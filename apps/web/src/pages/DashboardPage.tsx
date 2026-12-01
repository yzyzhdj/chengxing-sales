import {
  AccountBookOutlined,
  CalendarOutlined,
  ClockCircleOutlined,
  DollarOutlined,
  PercentageOutlined,
  ReloadOutlined,
  RiseOutlined,
  ShoppingCartOutlined,
  TeamOutlined,
  UserAddOutlined,
  WalletOutlined,
} from '@ant-design/icons';
import { ORDER_STATUS_LABELS, ORDER_STATUSES } from '@chengxing/contracts';
import type { DashboardDTO, OrderStatus } from '@chengxing/contracts';
import { useQuery } from '@tanstack/react-query';
import { Button, Empty, Segmented, Skeleton } from 'antd';
import type { EChartsOption } from 'echarts';
import { lazy, Suspense, useMemo, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch, buildQuery } from '../api/client';
import { queryKeys } from '../api/keys';
import { useAuth } from '../auth/AuthContext';
import PageHeader from '../components/PageHeader';
import { OwnerSelect } from '../components/Selects';
import { ErrorState } from '../components/States';
import { formatCompactCurrency, formatCurrency, formatDate, formatDateTime, formatPercent } from '../utils/format';

const EChart = lazy(() => import('../components/EChart'));

const statusHex: Record<OrderStatus, string> = {
  PENDING: '#faad14',
  SIGNED: '#1677ff',
  COMPLETED: '#52c41a',
  CANCELLED: '#b8c1ce',
};

interface Metric {
  title: string;
  value: string;
  note: string;
  icon: ReactNode;
  color: string;
  soft: string;
  currency?: boolean;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [ownerId, setOwnerId] = useState<string>();
  const [period, setPeriod] = useState<'all' | 'month'>('all');
  const isAdmin = user?.role === 'ADMIN';
  const params = useMemo(() => ({ ownerId: isAdmin ? ownerId : undefined, period }), [isAdmin, ownerId, period]);
  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: queryKeys.dashboard(params),
    queryFn: () => apiFetch<DashboardDTO>(`/dashboard/summary${buildQuery(params)}`),
  });

  const metrics = useMemo<Metric[]>(() => {
    if (!data) return [];
    return [
      {
        title: '客户总数',
        value: data.metrics.customerTotal.toLocaleString('zh-CN'),
        note: '当前负责范围内的客户资产',
        icon: <TeamOutlined />,
        color: '#1677ff',
        soft: '#eaf3ff',
      },
      {
        title: '本月新增客户',
        value: data.metrics.monthNewCustomers.toLocaleString('zh-CN'),
        note: '本月新建立的客户档案',
        icon: <UserAddOutlined />,
        color: '#13a8a8',
        soft: '#e6fffb',
      },
      {
        title: '本月签约额',
        value: formatCurrency(data.metrics.monthSignedAmount),
        note: '本月已签约订单金额合计',
        icon: <AccountBookOutlined />,
        color: '#fa8c16',
        soft: '#fff7e6',
        currency: true,
      },
      {
        title: '本月订单',
        value: data.metrics.monthOrderCount.toLocaleString('zh-CN'),
        note: '本月新增订单数量',
        icon: <ShoppingCartOutlined />,
        color: '#722ed1',
        soft: '#f9f0ff',
      },
      {
        title: '本月拜访',
        value: data.metrics.monthVisitCount.toLocaleString('zh-CN'),
        note: '本月已记录的客户触达',
        icon: <CalendarOutlined />,
        color: '#eb2f96',
        soft: '#fff0f6',
      },
    ];
  }, [data]);

  const financeMetrics = useMemo<Metric[]>(() => {
    if (!data) return [];
    const finance = data.finance;
    const scope = period === 'month' ? '本月签约订单' : '全部签约订单';
    return [
      { title: '应收总额', value: formatCurrency(finance.receivableTotal), note: `${scope}应收余额（订单金额 − 已收）`, icon: <DollarOutlined />, color: '#f5222d', soft: '#fff1f0', currency: true },
      { title: '应付总额', value: formatCurrency(finance.payableTotal), note: period === 'month' ? '本月采购应付余额（采购金额 − 已付）' : '全部采购应付余额（采购金额 − 已付）', icon: <WalletOutlined />, color: '#fa8c16', soft: '#fff7e6', currency: true },
      { title: '毛利总额', value: formatCurrency(finance.grossProfitTotal), note: `${scope}毛利合计（订单金额 − 成本）`, icon: <RiseOutlined />, color: '#52c41a', soft: '#f6ffed', currency: true },
      { title: '毛利率', value: finance.grossMargin === null ? '—' : formatPercent(finance.grossMargin), note: `${scope}毛利 ÷ 订单金额`, icon: <PercentageOutlined />, color: '#722ed1', soft: '#f9f0ff' },
    ];
  }, [data, period]);

  const trendOption = useMemo<EChartsOption>(() => {
    const trend = data?.trend.slice(-6) || [];
    return {
      color: ['#1677ff', '#13a8a8'],
      tooltip: { trigger: 'axis' },
      legend: { top: 4, data: ['签约金额', '订单数量'] },
      grid: { left: 18, right: 18, top: 52, bottom: 12, containLabel: true },
      xAxis: {
        type: 'category',
        data: trend.map((item) => `${Number(item.month.slice(5, 7))}月`),
        axisLine: { lineStyle: { color: '#dce5f0' } },
        axisTick: { show: false },
        axisLabel: { color: '#758399' },
      },
      yAxis: [
        {
          type: 'value',
          name: '签约金额',
          axisLabel: { color: '#8a97a9', formatter: (value: number) => formatCompactCurrency(value) },
          splitLine: { lineStyle: { color: '#edf1f6' } },
        },
        {
          type: 'value',
          name: '订单数',
          minInterval: 1,
          axisLabel: { color: '#8a97a9' },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: '签约金额',
          type: 'bar',
          data: trend.map((item) => item.signedAmount),
          barMaxWidth: 32,
          itemStyle: { borderRadius: [5, 5, 0, 0] },
        },
        {
          name: '订单数量',
          type: 'line',
          yAxisIndex: 1,
          data: trend.map((item) => item.orderCount),
          smooth: true,
          symbolSize: 7,
          lineStyle: { width: 3 },
        },
      ],
    };
  }, [data?.trend]);

  const statusOption = useMemo<EChartsOption>(() => {
    const distribution = ORDER_STATUSES.map((status) => ({
      name: ORDER_STATUS_LABELS[status],
      value: data?.statusDistribution.find((item) => item.status === status)?.count || 0,
      itemStyle: { color: statusHex[status] },
    }));
    return {
      tooltip: { trigger: 'item' },
      legend: { bottom: 0, icon: 'circle' },
      series: [
        {
          name: '订单状态',
          type: 'pie',
          radius: ['48%', '70%'],
          center: ['50%', '43%'],
          avoidLabelOverlap: true,
          itemStyle: { borderColor: '#fff', borderWidth: 3, borderRadius: 5 },
          label: { formatter: '{b}\n{c} 单', color: '#44546f' },
          data: distribution,
        },
      ],
    };
  }, [data?.statusDistribution]);

  if (error && !data) return <ErrorState error={error} onRetry={() => void refetch()} />;

  return (
    <div>
      <PageHeader
        title="数据看板"
        description="聚焦客户经营与签约表现，实时掌握销售业务进展"
        extra={
          <div className="dashboard-filters">
            <Segmented
              value={period}
              onChange={(value) => setPeriod(value as 'all' | 'month')}
              options={[{ label: '本月', value: 'month' }, { label: '累计', value: 'all' }]}
            />
            {isAdmin && (
              <OwnerSelect
                value={ownerId}
                onChange={setOwnerId}
                placeholder="全部负责人"
                style={{ width: 200 }}
              />
            )}
            <Button icon={<ReloadOutlined />} loading={isFetching} onClick={() => void refetch()}>
              刷新
            </Button>
          </div>
        }
      />

      <section className="metric-grid" aria-label="核心业务指标">
        {isLoading || !data
          ? Array.from({ length: 5 }, (_, index) => (
              <div className="metric-card" key={index}><Skeleton active paragraph={{ rows: 2 }} /></div>
            ))
          : metrics.map((metric) => (
              <div
                className="metric-card"
                key={metric.title}
                style={{ '--metric-color': metric.color, '--metric-soft': metric.soft } as CSSProperties}
              >
                <div className="metric-top">
                  <span>{metric.title}</span>
                  <span className="metric-icon">{metric.icon}</span>
                </div>
                <div className={`metric-value ${metric.currency ? 'metric-currency' : ''}`}>{metric.value}</div>
                <div className="metric-note">{metric.note}</div>
              </div>
            ))}
      </section>

      <section className="metric-grid" aria-label="财务指标">
        <div className="dashboard-card-header" style={{ gridColumn: '1 / -1', marginBottom: -8 }}>
          <h3>财务概览</h3>
          <span>{period === 'month' ? '本月口径（按签约月份归集）' : '累计口径'}</span>
        </div>
        {isLoading || !data
          ? Array.from({ length: 4 }, (_, index) => (
              <div className="metric-card" key={index}><Skeleton active paragraph={{ rows: 2 }} /></div>
            ))
          : financeMetrics.map((metric) => (
              <div
                className="metric-card"
                key={metric.title}
                style={{ '--metric-color': metric.color, '--metric-soft': metric.soft } as CSSProperties}
              >
                <div className="metric-top">
                  <span>{metric.title}</span>
                  <span className="metric-icon">{metric.icon}</span>
                </div>
                <div className={`metric-value ${metric.currency ? 'metric-currency' : ''}`}>{metric.value}</div>
                <div className="metric-note">{metric.note}</div>
              </div>
            ))}
      </section>

      <section className="chart-grid">
        <div className="dashboard-card">
          <div className="dashboard-card-header">
            <h3>近 6 个月签约趋势</h3>
            <span>签约金额 / 订单数量</span>
          </div>
          <div className="dashboard-card-body">
            {isLoading ? <Skeleton active paragraph={{ rows: 8 }} /> : !data?.trend.length ? (
              <div className="chart-loading"><Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无趋势数据" /></div>
            ) : (
              <Suspense fallback={<div className="chart-loading"><Skeleton active /></div>}>
                <EChart option={trendOption} height={320} />
              </Suspense>
            )}
          </div>
        </div>
        <div className="dashboard-card">
          <div className="dashboard-card-header">
            <h3>订单状态分布</h3>
            <span>全部订单</span>
          </div>
          <div className="dashboard-card-body">
            {isLoading ? <Skeleton active paragraph={{ rows: 8 }} /> : !data?.statusDistribution.some((item) => item.count > 0) ? (
              <div className="chart-loading"><Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无订单数据" /></div>
            ) : (
              <Suspense fallback={<div className="chart-loading"><Skeleton active /></div>}>
                <EChart option={statusOption} height={320} />
              </Suspense>
            )}
          </div>
        </div>
      </section>

      <section className="dashboard-list-grid">
        <div className="dashboard-card">
          <div className="dashboard-card-header">
            <h3>最近拜访</h3>
            <Button type="link" size="small" onClick={() => navigate('/visits')}>查看全部</Button>
          </div>
          {data?.recentVisits.length ? (
            <ul className="dashboard-list">
              {data.recentVisits.map((visit) => (
                <li
                  className="dashboard-list-item"
                  key={visit.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => navigate(`/customers/${visit.customerId}`)}
                  onKeyDown={(event) => event.key === 'Enter' && navigate(`/customers/${visit.customerId}`)}
                >
                  <span className="dashboard-list-icon"><CalendarOutlined /></span>
                  <div className="dashboard-list-content">
                    <div className="dashboard-list-title">{visit.customer.name}</div>
                    <div className="dashboard-list-meta">{visit.method} · {visit.contactName} · {visit.content}</div>
                  </div>
                  <span className="dashboard-list-date">{formatDateTime(visit.visitAt)}</span>
                </li>
              ))}
            </ul>
          ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无拜访记录" />}
        </div>
        <div className="dashboard-card">
          <div className="dashboard-card-header">
            <h3>待跟进客户</h3>
            <Button type="link" size="small" onClick={() => navigate('/customers')}>客户管理</Button>
          </div>
          {data?.followUps.length ? (
            <ul className="dashboard-list">
              {data.followUps.map((customer) => (
                <li
                  className="dashboard-list-item"
                  key={customer.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => navigate(`/customers/${customer.id}`)}
                  onKeyDown={(event) => event.key === 'Enter' && navigate(`/customers/${customer.id}`)}
                >
                  <span className="dashboard-list-icon"><ClockCircleOutlined /></span>
                  <div className="dashboard-list-content">
                    <div className="dashboard-list-title">{customer.name}</div>
                    <div className="dashboard-list-meta">{customer.code} · 负责人 {customer.owner.name}</div>
                  </div>
                  <span className="dashboard-list-date">{formatDate(customer.nextFollowUp)}</span>
                </li>
              ))}
            </ul>
          ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无待跟进客户" />}
        </div>
      </section>
    </div>
  );
}
