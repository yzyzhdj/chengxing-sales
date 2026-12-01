import { CalendarOutlined, PlusOutlined, SearchOutlined, ShoppingCartOutlined, ShoppingOutlined, TeamOutlined, WalletOutlined } from '@ant-design/icons';
import { PAYMENT_METHODS, VISIT_METHODS, paymentInputSchema, receiptInputSchema, visitInputSchema } from '@chengxing/contracts';
import type { PaymentDTO, PaymentInput, ReceiptDTO, ReceiptInput, VisitDTO, VisitInput } from '@chengxing/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { App, Button, DatePicker, Form, Input, InputNumber, Select, Tabs } from 'antd';
import type { TabsProps } from 'antd';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../../api/client';
import { queryKeys } from '../../api/keys';
import { useAuth } from '../../auth/AuthContext';
import PageHeader from '../../components/PageHeader';
import { CustomerSelect, OrderSelect, OwnerSelect, PurchaseOrderSelect } from '../../components/Selects';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { getErrorMessage, nullIfEmpty, toDateOnly, toIso, validateWithSchema } from '../../utils/form';

const paymentMethodOptions = PAYMENT_METHODS.map((method) => ({ value: method, label: method }));
const visitMethodOptions = VISIT_METHODS.map((method) => ({ value: method, label: method }));

interface ReceiptFormValues {
  orderId?: string;
  amount?: number;
  receivedAt?: Dayjs | null;
  method?: string;
  remark?: string;
}

function ReceiptQuickForm() {
  const [form] = Form.useForm<ReceiptFormValues>();
  const { message } = App.useApp();
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: ({ orderId, values }: { orderId: string; values: ReceiptInput }) =>
      apiFetch<ReceiptDTO>(`/orders/${orderId}/receipts`, { method: 'POST', body: values }),
    onSuccess: (_data, variables) => {
      message.success('收款已登记');
      form.resetFields();
      void queryClient.invalidateQueries({ queryKey: queryKeys.orders.lists() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.orders.detail(variables.orderId) });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (error) => message.error(getErrorMessage(error)),
  });

  const handleFinish = (values: ReceiptFormValues) => {
    const orderId = values.orderId as string;
    const payload = {
      amount: Number(values.amount),
      receivedAt: toDateOnly(values.receivedAt),
      method: values.method as string,
      remark: nullIfEmpty(values.remark),
    };
    const parsed = validateWithSchema(receiptInputSchema, payload, form);
    if (parsed && !mutation.isPending) mutation.mutate({ orderId, values: parsed });
  };

  return (
    <Form<ReceiptFormValues>
      form={form}
      layout="vertical"
      requiredMark="optional"
      onFinish={handleFinish}
      initialValues={{ receivedAt: dayjs(), method: PAYMENT_METHODS[0] }}
    >
      <div className="form-grid">
        <Form.Item className="form-span-2" name="orderId" label="收款订单" rules={[{ required: true, message: '请选择收款订单' }]}>
          <OrderSelect placeholder="输入订单编号或名称搜索" />
        </Form.Item>
        <Form.Item name="amount" label="收款金额（元）" rules={[{ required: true, message: '请输入收款金额' }]}>
          <InputNumber min={0} precision={2} step={1000} style={{ width: '100%' }} placeholder="请输入收款金额" />
        </Form.Item>
        <Form.Item name="receivedAt" label="收款日期" rules={[{ required: true, message: '请选择收款日期' }]}>
          <DatePicker style={{ width: '100%' }} placeholder="请选择收款日期" />
        </Form.Item>
        <Form.Item name="method" label="收款方式" rules={[{ required: true, message: '请选择收款方式' }]}>
          <Select options={paymentMethodOptions} placeholder="请选择收款方式" />
        </Form.Item>
        <Form.Item name="remark" label="备注">
          <Input placeholder="备注（可选）" maxLength={200} />
        </Form.Item>
      </div>
      <Button type="primary" block htmlType="submit" icon={<PlusOutlined />} loading={mutation.isPending}>登记收款</Button>
    </Form>
  );
}

interface VisitFormValues {
  customerId?: string;
  ownerId?: string;
  visitAt?: Dayjs | null;
  method?: string;
  contactName?: string;
  content?: string;
  result?: string;
}

function VisitQuickForm() {
  const [form] = Form.useForm<VisitFormValues>();
  const { user } = useAuth();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const isAdmin = user?.role === 'ADMIN';

  const mutation = useMutation({
    mutationFn: (values: VisitInput) => apiFetch<VisitDTO>('/visits', { method: 'POST', body: values }),
    onSuccess: (saved) => {
      message.success('拜访记录已创建');
      form.resetFields();
      void queryClient.invalidateQueries({ queryKey: queryKeys.visits.lists() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.customers.lists() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.customers.detail(saved.customerId) });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (error) => message.error(getErrorMessage(error)),
  });

  const handleFinish = (values: VisitFormValues) => {
    const payload = {
      customerId: values.customerId,
      ownerId: isAdmin ? values.ownerId || null : undefined,
      visitAt: toIso(values.visitAt),
      method: values.method,
      contactName: values.contactName,
      content: values.content,
      result: nullIfEmpty(values.result),
      nextPlan: null,
      nextVisitAt: null,
    };
    const parsed = validateWithSchema(visitInputSchema, payload, form);
    if (parsed && !mutation.isPending) mutation.mutate(parsed);
  };

  return (
    <Form<VisitFormValues>
      form={form}
      layout="vertical"
      requiredMark="optional"
      onFinish={handleFinish}
      initialValues={{ visitAt: dayjs(), method: VISIT_METHODS[0] }}
    >
      <div className="form-grid">
        <Form.Item className="form-span-2" name="customerId" label="拜访客户" rules={[{ required: true, message: '请选择拜访客户' }]}>
          <CustomerSelect placeholder="输入客户名称或编号搜索" />
        </Form.Item>
        <Form.Item name="visitAt" label="拜访时间" rules={[{ required: true, message: '请选择拜访时间' }]}>
          <DatePicker style={{ width: '100%' }} showTime={{ format: 'HH:mm' }} format="YYYY-MM-DD HH:mm" placeholder="请选择拜访时间" />
        </Form.Item>
        <Form.Item name="method" label="拜访方式" rules={[{ required: true, message: '请选择拜访方式' }]}>
          <Select options={visitMethodOptions} placeholder="请选择拜访方式" />
        </Form.Item>
        <Form.Item name="contactName" label="联系人" rules={[{ required: true, message: '请输入联系人' }, { max: 30 }]}>
          <Input placeholder="请输入本次沟通联系人" maxLength={30} />
        </Form.Item>
        {isAdmin && (
          <Form.Item name="ownerId" label="负责人">
            <OwnerSelect placeholder="默认由当前管理员负责" />
          </Form.Item>
        )}
        <Form.Item className="form-span-2" name="content" label="拜访内容" rules={[{ required: true, message: '请输入拜访内容' }, { min: 2, max: 2000 }]}>
          <Input.TextArea rows={3} placeholder="简要记录沟通背景、客户需求与关键反馈" maxLength={2000} showCount />
        </Form.Item>
        <Form.Item className="form-span-2" name="result" label="拜访结果" rules={[{ max: 1000 }]}>
          <Input.TextArea rows={2} placeholder="本次沟通结论、客户意向或待解决问题（可选）" maxLength={1000} showCount />
        </Form.Item>
      </div>
      <Button type="primary" block htmlType="submit" icon={<PlusOutlined />} loading={mutation.isPending}>保存拜访记录</Button>
    </Form>
  );
}

interface PaymentFormValues {
  purchaseOrderId?: string;
  amount?: number;
  paidAt?: Dayjs | null;
  method?: string;
  remark?: string;
}

function PaymentQuickForm() {
  const [form] = Form.useForm<PaymentFormValues>();
  const { message } = App.useApp();
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: ({ purchaseOrderId, values }: { purchaseOrderId: string; values: PaymentInput }) =>
      apiFetch<PaymentDTO>(`/purchase-orders/${purchaseOrderId}/payments`, { method: 'POST', body: values }),
    onSuccess: (_data, variables) => {
      message.success('付款已登记');
      form.resetFields();
      void queryClient.invalidateQueries({ queryKey: queryKeys.purchaseOrders.lists() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.purchaseOrders.detail(variables.purchaseOrderId) });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (error) => message.error(getErrorMessage(error)),
  });

  const handleFinish = (values: PaymentFormValues) => {
    const purchaseOrderId = values.purchaseOrderId as string;
    const payload = {
      amount: Number(values.amount),
      paidAt: toDateOnly(values.paidAt),
      method: values.method as string,
      remark: nullIfEmpty(values.remark),
    };
    const parsed = validateWithSchema(paymentInputSchema, payload, form);
    if (parsed && !mutation.isPending) mutation.mutate({ purchaseOrderId, values: parsed });
  };

  return (
    <Form<PaymentFormValues>
      form={form}
      layout="vertical"
      requiredMark="optional"
      onFinish={handleFinish}
      initialValues={{ paidAt: dayjs(), method: PAYMENT_METHODS[0] }}
    >
      <div className="form-grid">
        <Form.Item className="form-span-2" name="purchaseOrderId" label="采购订单" rules={[{ required: true, message: '请选择采购订单' }]}>
          <PurchaseOrderSelect placeholder="输入采购单号或供应商搜索" />
        </Form.Item>
        <Form.Item name="amount" label="付款金额（元）" rules={[{ required: true, message: '请输入付款金额' }]}>
          <InputNumber min={0} precision={2} step={100} style={{ width: '100%' }} placeholder="请输入付款金额" />
        </Form.Item>
        <Form.Item name="paidAt" label="付款日期" rules={[{ required: true, message: '请选择付款日期' }]}>
          <DatePicker style={{ width: '100%' }} placeholder="请选择付款日期" />
        </Form.Item>
        <Form.Item name="method" label="付款方式" rules={[{ required: true, message: '请选择付款方式' }]}>
          <Select options={paymentMethodOptions} placeholder="请选择付款方式" />
        </Form.Item>
        <Form.Item name="remark" label="备注">
          <Input placeholder="备注（可选）" maxLength={200} />
        </Form.Item>
      </div>
      <Button type="primary" block htmlType="submit" icon={<PlusOutlined />} loading={mutation.isPending}>登记付款</Button>
    </Form>
  );
}

interface CustomerNavValues {
  customerId?: string;
}

function CustomerQuickPanel() {
  const [form] = Form.useForm<CustomerNavValues>();
  const navigate = useNavigate();

  const handleGo = (values: CustomerNavValues) => {
    if (values.customerId) navigate(`/customers/${values.customerId}`);
  };

  return (
    <>
      <Form<CustomerNavValues> form={form} layout="vertical" onFinish={handleGo}>
        <div className="form-grid">
          <Form.Item className="form-span-2" name="customerId" label="查找客户" rules={[{ required: true, message: '请选择客户' }]}>
            <CustomerSelect placeholder="输入客户名称或编号搜索" />
          </Form.Item>
        </div>
        <Button type="primary" block htmlType="submit" icon={<SearchOutlined />}>进入客户详情</Button>
      </Form>
      <div className="quick-links">
        <button type="button" className="quick-link-card" onClick={() => navigate('/customers')}>
          <span className="quick-link-icon"><TeamOutlined /></span>
          <span className="quick-link-text"><strong>客户管理</strong><span>查找与维护客户资料</span></span>
        </button>
        <button type="button" className="quick-link-card" onClick={() => navigate('/visits')}>
          <span className="quick-link-icon"><CalendarOutlined /></span>
          <span className="quick-link-text"><strong>拜访记录</strong><span>查看全部拜访历史</span></span>
        </button>
        <button type="button" className="quick-link-card" onClick={() => navigate('/orders')}>
          <span className="quick-link-icon"><ShoppingCartOutlined /></span>
          <span className="quick-link-text"><strong>订单管理</strong><span>跟进签署订单与金额</span></span>
        </button>
      </div>
    </>
  );
}

export default function QuickEntryPage() {
  const isNarrow = useMediaQuery('(max-width: 992px)');

  // 常用功能前置：拜访第一、客户管理其次；收款/付款以电脑端为主，移动端不展示。
  const items: TabsProps['items'] = [
    { key: 'visit', label: <span><CalendarOutlined /> 记录拜访</span>, children: <VisitQuickForm /> },
    { key: 'customer', label: <span><TeamOutlined /> 客户管理</span>, children: <CustomerQuickPanel /> },
    ...(!isNarrow ? [
      { key: 'receipt', label: <span><WalletOutlined /> 登记收款</span>, children: <ReceiptQuickForm /> },
      { key: 'payment', label: <span><ShoppingOutlined /> 采购付款</span>, children: <PaymentQuickForm /> },
    ] : []),
  ];

  return (
    <>
      <PageHeader title="快捷录入" description="一屏完成常用业务登记，移动端登录即达。" />
      <div className="list-panel quick-entry-panel">
        <Tabs className="quick-entry-tabs" defaultActiveKey="visit" items={items} />
      </div>
    </>
  );
}
