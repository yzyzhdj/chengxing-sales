import { CUSTOMER_LEVELS, CUSTOMER_SOURCES, customerInputSchema } from '@chengxing/contracts';
import type { CustomerDTO, CustomerInput } from '@chengxing/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { App, Button, DatePicker, Drawer, Form, Input, Select } from 'antd';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import { useEffect } from 'react';
import { apiFetch } from '../../api/client';
import { queryKeys } from '../../api/keys';
import { useAuth } from '../../auth/AuthContext';
import { OwnerSelect } from '../../components/Selects';
import { applyApiFieldErrors, getErrorMessage, nullIfEmpty, toDateOnly, validateWithSchema } from '../../utils/form';

interface Props {
  open: boolean;
  customer: CustomerDTO | null;
  onClose: () => void;
}

interface FormValues {
  code: string;
  name: string;
  industry?: string;
  region?: string;
  source?: (typeof CUSTOMER_SOURCES)[number];
  level: CustomerInput['level'];
  contactName: string;
  phone: string;
  address?: string;
  ownerId?: string;
  nextFollowUp?: Dayjs | null;
  remark?: string;
}

export default function CustomerFormDrawer({ open, customer, onClose }: Props) {
  const [form] = Form.useForm<FormValues>();
  const { user } = useAuth();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const isAdmin = user?.role === 'ADMIN';

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    if (customer) {
      form.setFieldsValue({
        ...customer,
        source: customer.source as FormValues['source'],
        industry: customer.industry || undefined,
        region: customer.region || undefined,
        address: customer.address || undefined,
        remark: customer.remark || undefined,
        nextFollowUp: customer.nextFollowUp ? dayjs(customer.nextFollowUp) : null,
      });
    } else {
      form.setFieldsValue({
        code: `KH${dayjs().format('YYYYMMDDHHmmss')}`,
        level: 'B',
        nextFollowUp: null,
      });
    }
  }, [open, customer, form]);

  const mutation = useMutation({
    mutationFn: (values: CustomerInput) => apiFetch<CustomerDTO>(
      customer ? `/customers/${customer.id}` : '/customers',
      { method: customer ? 'PATCH' : 'POST', body: values },
    ),
    onSuccess: (saved) => {
      message.success(customer ? '客户资料已更新' : '客户创建成功');
      void queryClient.invalidateQueries({ queryKey: queryKeys.customers.lists() });
      void queryClient.invalidateQueries({ queryKey: ['customers', 'options'] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.customers.detail(saved.id) });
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
      industry: nullIfEmpty(values.industry),
      region: nullIfEmpty(values.region),
      source: values.source || null,
      address: nullIfEmpty(values.address),
      ownerId: isAdmin ? values.ownerId || null : undefined,
      nextFollowUp: toDateOnly(values.nextFollowUp),
      remark: nullIfEmpty(values.remark),
    };
    const parsed = validateWithSchema(customerInputSchema, payload, form);
    if (parsed && !mutation.isPending) mutation.mutate(parsed);
  };

  return (
    <Drawer
      title={customer ? '编辑客户' : '新增客户'}
      open={open}
      width={680}
      onClose={onClose}
      maskClosable={!mutation.isPending}
      closable={!mutation.isPending}
      destroyOnClose
      footer={
        <div className="drawer-footer">
          <Button onClick={onClose} disabled={mutation.isPending}>取消</Button>
          <Button type="primary" loading={mutation.isPending} onClick={() => form.submit()}>
            {customer ? '保存修改' : '创建客户'}
          </Button>
        </div>
      }
    >
      <Form<FormValues> form={form} layout="vertical" requiredMark="optional" onFinish={handleFinish}>
        <div className="form-grid">
          <div className="form-section-title">基础信息</div>
          <Form.Item name="code" label="客户编号" rules={[{ required: true, message: '请输入客户编号' }, { max: 50 }]}>
            <Input placeholder="请输入客户编号" maxLength={50} />
          </Form.Item>
          <Form.Item name="name" label="客户名称" rules={[{ required: true, message: '请输入客户名称' }, { min: 2, max: 100 }]}>
            <Input placeholder="请输入企业或客户全称" maxLength={100} />
          </Form.Item>
          <Form.Item name="level" label="客户等级" rules={[{ required: true, message: '请选择客户等级' }]}>
            <Select options={CUSTOMER_LEVELS.map((level) => ({ value: level, label: `${level} 级客户` }))} />
          </Form.Item>
          <Form.Item name="source" label="客户来源">
            <Select allowClear placeholder="请选择客户来源" options={CUSTOMER_SOURCES.map((source) => ({ value: source, label: source }))} />
          </Form.Item>
          <Form.Item name="industry" label="所属行业" rules={[{ max: 50 }]}>
            <Input placeholder="如：政务服务、医疗卫生" maxLength={50} />
          </Form.Item>
          <Form.Item name="region" label="所在地区" rules={[{ max: 50 }]}>
            <Input placeholder="如：甘肃省兰州市" maxLength={50} />
          </Form.Item>
          <div className="form-section-title">联系与跟进</div>
          <Form.Item name="contactName" label="联系人" rules={[{ required: true, message: '请输入联系人' }, { max: 30 }]}>
            <Input placeholder="请输入联系人姓名" maxLength={30} />
          </Form.Item>
          <Form.Item name="phone" label="联系电话" rules={[{ required: true, message: '请输入联系电话' }, { min: 5, max: 30 }]}>
            <Input placeholder="请输入手机或座机号码" maxLength={30} />
          </Form.Item>
          {isAdmin && (
            <Form.Item name="ownerId" label="负责人">
              <OwnerSelect currentOwner={customer?.owner} placeholder="默认由当前管理员负责" />
            </Form.Item>
          )}
          <Form.Item name="nextFollowUp" label="下次跟进日期">
            <DatePicker style={{ width: '100%' }} placeholder="请选择下次跟进日期" />
          </Form.Item>
          <Form.Item className="form-span-2" name="address" label="联系地址" rules={[{ max: 200 }]}>
            <Input placeholder="请输入详细联系地址" maxLength={200} />
          </Form.Item>
          <Form.Item className="form-span-2" name="remark" label="备注" rules={[{ max: 1000 }]}>
            <Input.TextArea rows={4} placeholder="记录客户需求、决策链或其他重要信息" maxLength={1000} showCount />
          </Form.Item>
        </div>
      </Form>
    </Drawer>
  );
}
