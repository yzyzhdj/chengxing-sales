import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { ORDER_STATUS_LABELS, PAYMENT_METHODS, receiptInputSchema } from '@chengxing/contracts';
import type { OrderDetailDTO, ReceiptDTO, ReceiptInput } from '@chengxing/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App, Button, DatePicker, Descriptions, Drawer, Form, Input, InputNumber, Popconfirm, Select, Spin, Table, Tag } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import { useMemo } from 'react';
import { apiFetch } from '../../api/client';
import { queryKeys } from '../../api/keys';
import { ErrorState } from '../../components/States';
import { formatCurrency, formatDate, formatPercent, orderStatusColors } from '../../utils/format';
import { getErrorMessage, nullIfEmpty, toDateOnly, validateWithSchema } from '../../utils/form';

interface Props {
  orderId: string | null;
  onClose: () => void;
}

interface ReceiptFormValues {
  amount?: number;
  receivedAt?: dayjs.Dayjs | null;
  method?: string;
  remark?: string;
}

export default function OrderDetailDrawer({ orderId, onClose }: Props) {
  const [form] = Form.useForm<ReceiptFormValues>();
  const { message } = App.useApp();
  const queryClient = useQueryClient();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.orders.detail(orderId || ''),
    queryFn: () => apiFetch<OrderDetailDTO>(`/orders/${orderId}`),
    enabled: !!orderId,
  });

  const invalidate = () => {
    if (orderId) void queryClient.invalidateQueries({ queryKey: queryKeys.orders.detail(orderId) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.orders.lists() });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const addMutation = useMutation({
    mutationFn: (values: ReceiptInput) => apiFetch<ReceiptDTO>(`/orders/${orderId}/receipts`, { method: 'POST', body: values }),
    onSuccess: () => {
      message.success('收款已登记');
      form.resetFields();
      invalidate();
    },
    onError: (error) => message.error(getErrorMessage(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/receipts/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      message.success('收款记录已删除');
      invalidate();
    },
    onError: (error) => message.error(getErrorMessage(error)),
  });

  const handleAddReceipt = (values: ReceiptFormValues) => {
    const payload = {
      amount: Number(values.amount),
      receivedAt: toDateOnly(values.receivedAt),
      method: values.method as string,
      remark: nullIfEmpty(values.remark),
    };
    const parsed = validateWithSchema(receiptInputSchema, payload, form);
    if (parsed && !addMutation.isPending) addMutation.mutate(parsed);
  };

  const receiptColumns = useMemo<ColumnsType<ReceiptDTO>>(() => [
    { title: '收款日期', dataIndex: 'receivedAt', width: 130, render: (value: string) => formatDate(value) },
    { title: '收款方式', dataIndex: 'method', width: 120 },
    { title: '金额（元）', dataIndex: 'amount', width: 150, align: 'right', render: (value: number) => formatCurrency(value) },
    { title: '备注', dataIndex: 'remark', render: (value) => value || '—' },
    {
      title: '操作', key: 'actions', width: 90, align: 'center',
      render: (_, record) => (
        <Popconfirm
          title="删除收款记录"
          description="确定删除该笔收款记录吗？删除后订单已收金额会同步回写。"
          okText="确认删除" cancelText="取消" okButtonProps={{ danger: true }}
          onConfirm={() => deleteMutation.mutate(record.id)}
        >
          <Button type="link" size="small" danger icon={<DeleteOutlined />} loading={deleteMutation.isPending}>删除</Button>
        </Popconfirm>
      ),
    },
  ], [deleteMutation]);

  const methodOptions = PAYMENT_METHODS.map((method) => ({ value: method, label: method }));

  return (
    <Drawer
      title="订单财务详情"
      open={!!orderId}
      width={860}
      onClose={onClose}
      destroyOnClose
      extra={data ? <Tag color={orderStatusColors[data.status]}>{ORDER_STATUS_LABELS[data.status]}</Tag> : null}
    >
      {isLoading ? (
        <div className="loading-panel"><Spin /></div>
      ) : error && !data ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : data ? (
        <>
          <Descriptions
            column={3}
            bordered
            size="small"
            title={`${data.orderNo} · ${data.name}`}
            items={[
              { key: 'amount', label: '订单金额（元）', children: formatCurrency(data.amount) },
              { key: 'cost', label: '成本（元）', children: formatCurrency(data.costAmount) },
              { key: 'profit', label: '毛利（元）', children: formatCurrency(data.grossProfit) },
              { key: 'margin', label: '毛利率', children: data.grossMargin === null ? '—' : formatPercent(data.grossMargin) },
              { key: 'received', label: '已收（元）', children: formatCurrency(data.receivedAmount) },
              { key: 'receivable', label: '应收（元）', children: <span className={data.receivable > 0 ? 'amount-negative' : ''}>{formatCurrency(data.receivable)}</span> },
            ]}
          />

          <div className="section-title">收款流水</div>
          <div className="panel-subsection">
            <Form<ReceiptFormValues> form={form} layout="inline" onFinish={handleAddReceipt} className="inline-form">
              <Form.Item name="amount" rules={[{ required: true, message: '请输入金额' }]}>
                <InputNumber min={0} precision={2} step={1000} placeholder="收款金额" style={{ width: 140 }} />
              </Form.Item>
              <Form.Item name="receivedAt" rules={[{ required: true, message: '请选择收款日期' }]}>
                <DatePicker placeholder="收款日期" />
              </Form.Item>
              <Form.Item name="method" rules={[{ required: true, message: '请选择收款方式' }]}>
                <Select options={methodOptions} placeholder="收款方式" style={{ width: 130 }} />
              </Form.Item>
              <Form.Item name="remark">
                <Input placeholder="备注（可选）" style={{ width: 180 }} maxLength={200} />
              </Form.Item>
              <Form.Item>
                <Button type="primary" icon={<PlusOutlined />} htmlType="submit" loading={addMutation.isPending}>登记收款</Button>
              </Form.Item>
            </Form>
          </div>
          <Table<ReceiptDTO>
            rowKey="id"
            size="small"
            columns={receiptColumns}
            dataSource={data.receipts}
            pagination={false}
            locale={{ emptyText: '暂无收款记录' }}
          />
        </>
      ) : null}
    </Drawer>
  );
}
