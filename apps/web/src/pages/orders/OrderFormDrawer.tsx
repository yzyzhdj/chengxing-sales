import { ORDER_STATUSES, ORDER_STATUS_LABELS, orderInputSchema } from '@chengxing/contracts';
import type { OrderDTO, OrderInput, OrderStatus } from '@chengxing/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { App, Button, DatePicker, Drawer, Form, Input, InputNumber, Select } from 'antd';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import { useEffect } from 'react';
import { apiFetch } from '../../api/client';
import { queryKeys } from '../../api/keys';
import { useAuth } from '../../auth/AuthContext';
import { CustomerSelect, OwnerSelect } from '../../components/Selects';
import { applyApiFieldErrors, getErrorMessage, nullIfEmpty, toDateOnly, validateWithSchema } from '../../utils/form';

interface Props {
  open: boolean;
  order: OrderDTO | null;
  onClose: () => void;
}

interface FormValues {
  orderNo: string;
  customerId: string;
  ownerId?: string;
  name: string;
  amount: number;
  status: OrderStatus;
  signDate?: Dayjs | null;
  expectedDate?: Dayjs | null;
  productSummary?: string;
  remark?: string;
}

export default function OrderFormDrawer({ open, order, onClose }: Props) {
  const [form] = Form.useForm<FormValues>();
  const { user } = useAuth();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const isAdmin = user?.role === 'ADMIN';

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    if (order) {
      form.setFieldsValue({
        orderNo: order.orderNo,
        customerId: order.customerId,
        ownerId: order.ownerId,
        name: order.name,
        amount: order.amount,
        status: order.status,
        signDate: order.signDate ? dayjs(order.signDate) : null,
        expectedDate: order.expectedDate ? dayjs(order.expectedDate) : null,
        productSummary: order.productSummary || undefined,
        remark: order.remark || undefined,
      });
    } else {
      form.setFieldsValue({
        orderNo: `DD${dayjs().format('YYYYMMDDHHmmss')}`,
        status: 'PENDING',
        signDate: null,
        expectedDate: null,
      });
    }
  }, [open, order, form]);

  const mutation = useMutation({
    mutationFn: (values: OrderInput) => apiFetch<OrderDTO>(
      order ? `/orders/${order.id}` : '/orders',
      { method: order ? 'PATCH' : 'POST', body: values },
    ),
    onSuccess: (saved) => {
      message.success(order ? '订单已更新' : '订单创建成功');
      void queryClient.invalidateQueries({ queryKey: queryKeys.orders.lists() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.customers.lists() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.customers.detail(saved.customerId) });
      if (order && order.customerId !== saved.customerId) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.customers.detail(order.customerId) });
      }
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      onClose();
    },
    onError: (error) => {
      if (!applyApiFieldErrors(form, error)) message.error(getErrorMessage(error));
    },
  });

  const handleFinish = (values: FormValues) => {
    const payload = {
      ...values,
      ownerId: isAdmin ? values.ownerId || null : undefined,
      signDate: toDateOnly(values.signDate),
      expectedDate: toDateOnly(values.expectedDate),
      productSummary: nullIfEmpty(values.productSummary),
      remark: nullIfEmpty(values.remark),
    };
    const parsed = validateWithSchema(orderInputSchema, payload, form);
    if (parsed && !mutation.isPending) mutation.mutate(parsed);
  };

  return (
    <Drawer
      title={order ? '编辑订单' : '新增订单'}
      open={open}
      width={680}
      onClose={onClose}
      maskClosable={!mutation.isPending}
      closable={!mutation.isPending}
      destroyOnClose
      footer={
        <div className="drawer-footer">
          <Button onClick={onClose} disabled={mutation.isPending}>取消</Button>
          <Button type="primary" loading={mutation.isPending} onClick={() => form.submit()}>{order ? '保存修改' : '创建订单'}</Button>
        </div>
      }
    >
      <Form<FormValues> form={form} layout="vertical" requiredMark="optional" onFinish={handleFinish}>
        <div className="form-grid">
          <div className="form-section-title">订单信息</div>
          <Form.Item name="orderNo" label="订单编号" rules={[{ required: true, message: '请输入订单编号' }, { max: 50 }]}>
            <Input placeholder="请输入订单编号" maxLength={50} />
          </Form.Item>
          <Form.Item name="customerId" label="关联客户" rules={[{ required: true, message: '请选择关联客户' }]}>
            <CustomerSelect currentCustomer={order?.customer} />
          </Form.Item>
          <Form.Item className="form-span-2" name="name" label="订单 / 项目名称" rules={[{ required: true, message: '请输入订单或项目名称' }, { min: 2, max: 150 }]}>
            <Input placeholder="如：某单位智慧招采平台建设项目" maxLength={150} />
          </Form.Item>
          <Form.Item name="amount" label="订单金额（元）" rules={[{ required: true, message: '请输入订单金额' }]}>
            <InputNumber
              style={{ width: '100%' }}
              min={0.01}
              max={999999999999.99}
              precision={2}
              step={1000}
              addonBefore="¥"
              placeholder="0.00"
            />
          </Form.Item>
          <Form.Item name="status" label="订单状态" rules={[{ required: true, message: '请选择订单状态' }]}>
            <Select options={ORDER_STATUSES.map((status) => ({ value: status, label: ORDER_STATUS_LABELS[status] }))} />
          </Form.Item>
          {isAdmin && (
            <Form.Item name="ownerId" label="负责人">
              <OwnerSelect currentOwner={order?.owner} placeholder="默认由当前管理员负责" />
            </Form.Item>
          )}
          <Form.Item
            name="signDate"
            label="签约日期"
            dependencies={['status']}
            rules={[
              ({ getFieldValue }) => ({
                validator: (_, value) => ['SIGNED', 'COMPLETED'].includes(getFieldValue('status')) && !value
                  ? Promise.reject(new Error('已签约或已完成订单必须填写签约日期'))
                  : Promise.resolve(),
              }),
            ]}
          >
            <DatePicker style={{ width: '100%' }} placeholder="已签约 / 已完成时必填" />
          </Form.Item>
          <Form.Item name="expectedDate" label="预计签约日期">
            <DatePicker style={{ width: '100%' }} placeholder="请选择预计签约日期" />
          </Form.Item>
          <Form.Item className="form-span-2" name="productSummary" label="产品与服务摘要" rules={[{ max: 500 }]}>
            <Input.TextArea rows={3} placeholder="简述智慧招采平台、实施服务或其他产品内容" maxLength={500} showCount />
          </Form.Item>
          <Form.Item className="form-span-2" name="remark" label="备注" rules={[{ max: 1000 }]}>
            <Input.TextArea rows={4} placeholder="记录合同、回款、交付等补充信息" maxLength={1000} showCount />
          </Form.Item>
        </div>
      </Form>
    </Drawer>
  );
}
