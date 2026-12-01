import { purchaseOrderInputSchema } from '@chengxing/contracts';
import type { PurchaseOrderDTO, PurchaseOrderInput } from '@chengxing/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { App, Button, DatePicker, Drawer, Form, Input, InputNumber } from 'antd';
import dayjs from 'dayjs';
import { useEffect } from 'react';
import { apiFetch } from '../../api/client';
import { queryKeys } from '../../api/keys';
import { OrderSelect, OwnerSelect, SupplierSelect } from '../../components/Selects';
import { useAuth } from '../../auth/AuthContext';
import { applyApiFieldErrors, getErrorMessage, nullIfEmpty, toDateOnly, validateWithSchema } from '../../utils/form';

interface Props {
  open: boolean;
  purchaseOrder: PurchaseOrderDTO | null;
  onClose: () => void;
}

interface FormValues {
  purchaseNo: string;
  supplierId?: string;
  orderId?: string;
  ownerId?: string;
  amount?: number;
  expectedPayDate?: dayjs.Dayjs | null;
  actualPayDate?: dayjs.Dayjs | null;
  remark?: string;
}

export default function PurchaseOrderFormDrawer({ open, purchaseOrder, onClose }: Props) {
  const [form] = Form.useForm<FormValues>();
  const { user } = useAuth();
  const { message } = App.useApp();
  const isAdmin = user?.role === 'ADMIN';
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    if (purchaseOrder) {
      form.setFieldsValue({
        purchaseNo: purchaseOrder.purchaseNo,
        supplierId: purchaseOrder.supplier.id,
        orderId: purchaseOrder.orderId || undefined,
        ownerId: purchaseOrder.ownerId,
        amount: Number(purchaseOrder.amount),
        expectedPayDate: purchaseOrder.expectedPayDate ? dayjs(purchaseOrder.expectedPayDate) : null,
        actualPayDate: purchaseOrder.actualPayDate ? dayjs(purchaseOrder.actualPayDate) : null,
        remark: purchaseOrder.remark || undefined,
      });
    }
  }, [open, purchaseOrder, form]);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.purchaseOrders.lists() });
    void queryClient.invalidateQueries({ queryKey: queryKeys.orders.lists() });
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    if (purchaseOrder) void queryClient.invalidateQueries({ queryKey: queryKeys.purchaseOrders.detail(purchaseOrder.id) });
  };

  const mutation = useMutation({
    mutationFn: (values: PurchaseOrderInput) => apiFetch<PurchaseOrderDTO>(
      purchaseOrder ? `/purchase-orders/${purchaseOrder.id}` : '/purchase-orders',
      { method: purchaseOrder ? 'PATCH' : 'POST', body: values },
    ),
    onSuccess: () => {
      message.success(purchaseOrder ? '采购订单已更新' : '采购订单创建成功');
      invalidate();
      onClose();
    },
    onError: (error) => {
      if (!applyApiFieldErrors(form, error)) message.error(getErrorMessage(error));
    },
  });

  const handleFinish = (values: FormValues) => {
    const payload = {
      purchaseNo: values.purchaseNo,
      supplierId: values.supplierId as string,
      orderId: values.orderId || null,
      ownerId: isAdmin ? values.ownerId || null : undefined,
      amount: Number(values.amount),
      expectedPayDate: toDateOnly(values.expectedPayDate),
      actualPayDate: toDateOnly(values.actualPayDate),
      remark: nullIfEmpty(values.remark),
    };
    const parsed = validateWithSchema(purchaseOrderInputSchema, payload, form);
    if (parsed && !mutation.isPending) mutation.mutate(parsed);
  };

  return (
    <Drawer
      title={purchaseOrder ? '编辑采购订单' : '新增采购订单'}
      open={open}
      width={620}
      onClose={onClose}
      maskClosable={!mutation.isPending}
      closable={!mutation.isPending}
      destroyOnClose
      footer={
        <div className="drawer-footer">
          <Button onClick={onClose} disabled={mutation.isPending}>取消</Button>
          <Button type="primary" loading={mutation.isPending} onClick={() => form.submit()}>
            {purchaseOrder ? '保存修改' : '创建采购订单'}
          </Button>
        </div>
      }
    >
      <Form<FormValues> form={form} layout="vertical" requiredMark="optional" onFinish={handleFinish}>
        <div className="form-grid">
          <Form.Item name="purchaseNo" label="采购单号" rules={[{ required: true, message: '请输入采购单号' }, { max: 50 }]}>
            <Input placeholder="如：PO-2026-001" maxLength={50} />
          </Form.Item>
          <Form.Item name="supplierId" label="供应商" rules={[{ required: true, message: '请选择供应商' }]}>
            <SupplierSelect
              placeholder="选择或搜索供应商"
              currentSupplier={purchaseOrder ? purchaseOrder.supplier : undefined}
            />
          </Form.Item>
          <Form.Item name="orderId" label="关联销售订单（可选）">
            <OrderSelect
              placeholder="选择或搜索销售订单，留空为独立采购"
              allowClear
              currentOrder={purchaseOrder?.order ? { id: purchaseOrder.order.id, orderNo: purchaseOrder.order.orderNo, name: purchaseOrder.order.name } : undefined}
            />
          </Form.Item>
          {isAdmin && (
            <Form.Item name="ownerId" label="负责人">
              <OwnerSelect currentOwner={purchaseOrder?.owner} placeholder="默认由当前用户负责" />
            </Form.Item>
          )}
          <Form.Item name="amount" label="采购金额（元）" rules={[{ required: true, message: '请输入采购金额' }]}>
            <InputNumber className="full-width" min={0} precision={2} step={100} placeholder="0.00" />
          </Form.Item>
          <Form.Item name="expectedPayDate" label="预计付款日期">
            <DatePicker className="full-width" />
          </Form.Item>
          <Form.Item name="actualPayDate" label="实际付款日期">
            <DatePicker className="full-width" />
          </Form.Item>
          <Form.Item className="form-span-2" name="remark" label="备注" rules={[{ max: 1000 }]}>
            <Input.TextArea rows={4} placeholder="采购说明或备注" maxLength={1000} showCount />
          </Form.Item>
        </div>
      </Form>
    </Drawer>
  );
}
