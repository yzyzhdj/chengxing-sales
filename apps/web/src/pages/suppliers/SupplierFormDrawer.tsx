import { supplierInputSchema } from '@chengxing/contracts';
import type { SupplierDTO, SupplierInput } from '@chengxing/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { App, Button, Drawer, Form, Input } from 'antd';
import { useEffect } from 'react';
import { apiFetch } from '../../api/client';
import { queryKeys } from '../../api/keys';
import { applyApiFieldErrors, getErrorMessage, nullIfEmpty, validateWithSchema } from '../../utils/form';

interface Props {
  open: boolean;
  supplier: SupplierDTO | null;
  onClose: () => void;
}

interface FormValues {
  name: string;
  contactName?: string;
  phone?: string;
  address?: string;
  remark?: string;
}

export default function SupplierFormDrawer({ open, supplier, onClose }: Props) {
  const [form] = Form.useForm<FormValues>();
  const { message } = App.useApp();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    if (supplier) {
      form.setFieldsValue({
        name: supplier.name,
        contactName: supplier.contactName || undefined,
        phone: supplier.phone || undefined,
        address: supplier.address || undefined,
        remark: supplier.remark || undefined,
      });
    }
  }, [open, supplier, form]);

  const mutation = useMutation({
    mutationFn: (values: SupplierInput) => apiFetch<SupplierDTO>(
      supplier ? `/suppliers/${supplier.id}` : '/suppliers',
      { method: supplier ? 'PATCH' : 'POST', body: values },
    ),
    onSuccess: (saved) => {
      message.success(supplier ? '供应商资料已更新' : '供应商创建成功');
      void queryClient.invalidateQueries({ queryKey: queryKeys.suppliers.lists() });
      void queryClient.invalidateQueries({ queryKey: ['suppliers', 'options'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void saved;
      onClose();
    },
    onError: (error) => {
      if (!applyApiFieldErrors(form, error)) message.error(getErrorMessage(error));
    },
  });

  const handleFinish = (values: FormValues) => {
    const payload = {
      name: values.name,
      contactName: nullIfEmpty(values.contactName),
      phone: nullIfEmpty(values.phone),
      address: nullIfEmpty(values.address),
      remark: nullIfEmpty(values.remark),
    };
    const parsed = validateWithSchema(supplierInputSchema, payload, form);
    if (parsed && !mutation.isPending) mutation.mutate(parsed);
  };

  return (
    <Drawer
      title={supplier ? '编辑供应商' : '新增供应商'}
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
            {supplier ? '保存修改' : '创建供应商'}
          </Button>
        </div>
      }
    >
      <Form<FormValues> form={form} layout="vertical" requiredMark="optional" onFinish={handleFinish}>
        <div className="form-grid">
          <Form.Item className="form-span-2" name="name" label="供应商名称" rules={[{ required: true, message: '请输入供应商名称' }, { min: 2, max: 100 }]}>
            <Input placeholder="请输入供应商全称" maxLength={100} />
          </Form.Item>
          <Form.Item name="contactName" label="联系人" rules={[{ max: 30 }]}>
            <Input placeholder="请输入联系人姓名" maxLength={30} />
          </Form.Item>
          <Form.Item name="phone" label="联系电话" rules={[{ max: 30 }]}>
            <Input placeholder="请输入手机或座机号码" maxLength={30} />
          </Form.Item>
          <Form.Item className="form-span-2" name="address" label="地址" rules={[{ max: 200 }]}>
            <Input placeholder="请输入详细地址" maxLength={200} />
          </Form.Item>
          <Form.Item className="form-span-2" name="remark" label="备注" rules={[{ max: 1000 }]}>
            <Input.TextArea rows={4} placeholder="记录供应商合作说明或其他信息" maxLength={1000} showCount />
          </Form.Item>
        </div>
      </Form>
    </Drawer>
  );
}
