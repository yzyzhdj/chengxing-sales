import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { PAYMENT_METHODS, PURCHASE_STATUS_LABELS, paymentInputSchema } from '@chengxing/contracts';
import type { PaymentDTO, PaymentInput, PurchaseOrderDetailDTO } from '@chengxing/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App, Button, DatePicker, Descriptions, Drawer, Form, Input, InputNumber, Popconfirm, Select, Spin, Table, Tag } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import { useMemo } from 'react';
import { apiFetch } from '../../api/client';
import { queryKeys } from '../../api/keys';
import { ErrorState } from '../../components/States';
import { formatCurrency, formatDate, purchaseStatusColors } from '../../utils/format';
import { getErrorMessage, nullIfEmpty, toDateOnly, validateWithSchema } from '../../utils/form';

interface Props {
  purchaseOrderId: string | null;
  onClose: () => void;
}

interface PaymentFormValues {
  amount?: number;
  paidAt?: dayjs.Dayjs | null;
  method?: string;
  remark?: string;
}

export default function PurchaseOrderDetailDrawer({ purchaseOrderId, onClose }: Props) {
  const [form] = Form.useForm<PaymentFormValues>();
  const { message } = App.useApp();
  const queryClient = useQueryClient();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.purchaseOrders.detail(purchaseOrderId || ''),
    queryFn: () => apiFetch<PurchaseOrderDetailDTO>(`/purchase-orders/${purchaseOrderId}`),
    enabled: !!purchaseOrderId,
  });

  const invalidate = () => {
    if (purchaseOrderId) void queryClient.invalidateQueries({ queryKey: queryKeys.purchaseOrders.detail(purchaseOrderId) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.purchaseOrders.lists() });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const addMutation = useMutation({
    mutationFn: (values: PaymentInput) => apiFetch<PaymentDTO>(`/purchase-orders/${purchaseOrderId}/payments`, { method: 'POST', body: values }),
    onSuccess: () => {
      message.success('付款已登记');
      form.resetFields();
      invalidate();
    },
    onError: (error) => message.error(getErrorMessage(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/payments/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      message.success('付款记录已删除');
      invalidate();
    },
    onError: (error) => message.error(getErrorMessage(error)),
  });

  const handleAddPayment = (values: PaymentFormValues) => {
    const payload = {
      amount: Number(values.amount),
      paidAt: toDateOnly(values.paidAt),
      method: values.method as string,
      remark: nullIfEmpty(values.remark),
    };
    const parsed = validateWithSchema(paymentInputSchema, payload, form);
    if (parsed && !addMutation.isPending) addMutation.mutate(parsed);
  };

  const paymentColumns = useMemo<ColumnsType<PaymentDTO>>(() => [
    { title: '付款日期', dataIndex: 'paidAt', width: 130, render: (value: string) => formatDate(value) },
    { title: '付款方式', dataIndex: 'method', width: 120 },
    { title: '金额（元）', dataIndex: 'amount', width: 150, align: 'right', render: (value: number) => formatCurrency(value) },
    { title: '备注', dataIndex: 'remark', render: (value) => value || '—' },
    {
      title: '操作', key: 'actions', width: 90, align: 'center',
      render: (_, record) => (
        <Popconfirm
          title="删除付款记录"
          description="确定删除该笔付款记录吗？删除后采购订单已付金额会同步回写。"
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
      title="采购订单详情"
      open={!!purchaseOrderId}
      width={860}
      onClose={onClose}
      destroyOnClose
      extra={data ? <Tag color={purchaseStatusColors[data.status]}>{PURCHASE_STATUS_LABELS[data.status]}</Tag> : null}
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
            items={[
              { key: 'purchaseNo', label: '采购单号', children: data.purchaseNo },
              { key: 'supplier', label: '供应商', children: data.supplier.name },
              { key: 'order', label: '关联销售订单', children: data.order ? `${data.order.orderNo} · ${data.order.name}` : '独立采购' },
              { key: 'amount', label: '采购金额（元）', children: formatCurrency(data.amount) },
              { key: 'paid', label: '已付金额（元）', children: formatCurrency(data.paidAmount) },
              { key: 'payable', label: '应付金额（元）', children: <span className={data.payable > 0 ? 'amount-negative' : ''}>{formatCurrency(data.payable)}</span> },
              { key: 'expected', label: '预计付款日期', children: data.expectedPayDate ? formatDate(data.expectedPayDate) : '—' },
              { key: 'actual', label: '实际付款日期', children: data.actualPayDate ? formatDate(data.actualPayDate) : '—' },
              { key: 'owner', label: '负责人', children: data.owner.name },
              { key: 'remark', label: '备注', children: data.remark || '—', span: 3 },
            ]}
          />

          <div className="section-title">付款流水</div>
          <div className="panel-subsection">
            <Form<PaymentFormValues> form={form} layout="inline" onFinish={handleAddPayment} className="inline-form">
              <Form.Item name="amount" rules={[{ required: true, message: '请输入金额' }]}>
                <InputNumber min={0} precision={2} step={100} placeholder="付款金额" style={{ width: 140 }} />
              </Form.Item>
              <Form.Item name="paidAt" rules={[{ required: true, message: '请选择付款日期' }]}>
                <DatePicker placeholder="付款日期" />
              </Form.Item>
              <Form.Item name="method" rules={[{ required: true, message: '请选择付款方式' }]}>
                <Select options={methodOptions} placeholder="付款方式" style={{ width: 130 }} />
              </Form.Item>
              <Form.Item name="remark">
                <Input placeholder="备注（可选）" style={{ width: 180 }} maxLength={200} />
              </Form.Item>
              <Form.Item>
                <Button type="primary" icon={<PlusOutlined />} htmlType="submit" loading={addMutation.isPending}>登记付款</Button>
              </Form.Item>
            </Form>
          </div>
          <Table<PaymentDTO>
            rowKey="id"
            size="small"
            columns={paymentColumns}
            dataSource={data.payments}
            pagination={false}
            locale={{ emptyText: '暂无付款记录' }}
          />
        </>
      ) : null}
    </Drawer>
  );
}
