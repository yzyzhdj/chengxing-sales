import { VISIT_METHODS, visitInputSchema } from '@chengxing/contracts';
import type { VisitDTO, VisitInput } from '@chengxing/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { App, Button, DatePicker, Drawer, Form, Input, Select } from 'antd';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import { useEffect } from 'react';
import { apiFetch } from '../../api/client';
import { queryKeys } from '../../api/keys';
import { useAuth } from '../../auth/AuthContext';
import { CustomerSelect, OwnerSelect } from '../../components/Selects';
import { applyApiFieldErrors, getErrorMessage, nullIfEmpty, toIso, validateWithSchema } from '../../utils/form';

interface Props {
  open: boolean;
  visit: VisitDTO | null;
  onClose: () => void;
}

interface FormValues {
  customerId: string;
  ownerId?: string;
  visitAt: Dayjs;
  method: (typeof VISIT_METHODS)[number];
  contactName: string;
  content: string;
  result?: string;
  nextPlan?: string;
  nextVisitAt?: Dayjs | null;
}

export default function VisitFormDrawer({ open, visit, onClose }: Props) {
  const [form] = Form.useForm<FormValues>();
  const { user } = useAuth();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const isAdmin = user?.role === 'ADMIN';

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    if (visit) {
      form.setFieldsValue({
        customerId: visit.customerId,
        ownerId: visit.ownerId,
        visitAt: dayjs(visit.visitAt),
        method: visit.method as FormValues['method'],
        contactName: visit.contactName,
        content: visit.content,
        result: visit.result || undefined,
        nextPlan: visit.nextPlan || undefined,
        nextVisitAt: visit.nextVisitAt ? dayjs(visit.nextVisitAt) : null,
      });
    } else {
      form.setFieldsValue({ visitAt: dayjs(), method: '上门拜访', nextVisitAt: null });
    }
  }, [open, visit, form]);

  const mutation = useMutation({
    mutationFn: (values: VisitInput) => apiFetch<VisitDTO>(
      visit ? `/visits/${visit.id}` : '/visits',
      { method: visit ? 'PATCH' : 'POST', body: values },
    ),
    onSuccess: (saved) => {
      message.success(visit ? '拜访记录已更新' : '拜访记录已创建');
      void queryClient.invalidateQueries({ queryKey: queryKeys.visits.lists() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.customers.lists() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.customers.detail(saved.customerId) });
      if (visit && visit.customerId !== saved.customerId) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.customers.detail(visit.customerId) });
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
      visitAt: toIso(values.visitAt),
      result: nullIfEmpty(values.result),
      nextPlan: nullIfEmpty(values.nextPlan),
      nextVisitAt: toIso(values.nextVisitAt),
    };
    const parsed = validateWithSchema(visitInputSchema, payload, form);
    if (parsed && !mutation.isPending) mutation.mutate(parsed);
  };

  return (
    <Drawer
      title={visit ? '编辑拜访记录' : '新增拜访记录'}
      open={open}
      width={680}
      onClose={onClose}
      maskClosable={!mutation.isPending}
      closable={!mutation.isPending}
      destroyOnClose
      footer={
        <div className="drawer-footer">
          <Button onClick={onClose} disabled={mutation.isPending}>取消</Button>
          <Button type="primary" loading={mutation.isPending} onClick={() => form.submit()}>{visit ? '保存修改' : '创建记录'}</Button>
        </div>
      }
    >
      <Form<FormValues> form={form} layout="vertical" requiredMark="optional" onFinish={handleFinish}>
        <div className="form-grid">
          <div className="form-section-title">拜访安排</div>
          <Form.Item className="form-span-2" name="customerId" label="拜访客户" rules={[{ required: true, message: '请选择拜访客户' }]}>
            <CustomerSelect currentCustomer={visit?.customer} />
          </Form.Item>
          <Form.Item name="visitAt" label="拜访时间" rules={[{ required: true, message: '请选择拜访时间' }]}>
            <DatePicker style={{ width: '100%' }} showTime={{ format: 'HH:mm' }} format="YYYY-MM-DD HH:mm" placeholder="请选择拜访时间" />
          </Form.Item>
          <Form.Item name="method" label="拜访方式" rules={[{ required: true, message: '请选择拜访方式' }]}>
            <Select options={VISIT_METHODS.map((method) => ({ value: method, label: method }))} />
          </Form.Item>
          <Form.Item name="contactName" label="联系人" rules={[{ required: true, message: '请输入联系人' }, { max: 30 }]}>
            <Input placeholder="请输入本次沟通联系人" maxLength={30} />
          </Form.Item>
          {isAdmin && (
            <Form.Item name="ownerId" label="负责人">
              <OwnerSelect currentOwner={visit?.owner} placeholder="默认由当前管理员负责" />
            </Form.Item>
          )}
          <Form.Item className="form-span-2" name="content" label="拜访内容" rules={[{ required: true, message: '请输入拜访内容' }, { min: 2, max: 2000 }]}>
            <Input.TextArea rows={5} placeholder="详细记录沟通背景、客户需求、方案交流及关键反馈" maxLength={2000} showCount />
          </Form.Item>
          <Form.Item className="form-span-2" name="result" label="拜访结果" rules={[{ max: 1000 }]}>
            <Input.TextArea rows={3} placeholder="记录本次沟通结论、客户意向或待解决问题" maxLength={1000} showCount />
          </Form.Item>
          <div className="form-section-title">后续跟进</div>
          <Form.Item className="form-span-2" name="nextPlan" label="后续计划" rules={[{ max: 1000 }]}>
            <Input.TextArea rows={3} placeholder="明确下一步行动、责任人及关键事项" maxLength={1000} showCount />
          </Form.Item>
          <Form.Item name="nextVisitAt" label="下次拜访时间">
            <DatePicker style={{ width: '100%' }} showTime={{ format: 'HH:mm' }} format="YYYY-MM-DD HH:mm" placeholder="请选择下次拜访时间" />
          </Form.Item>
        </div>
      </Form>
    </Drawer>
  );
}
