import { changePasswordSchema } from '@chengxing/contracts';
import { useMutation } from '@tanstack/react-query';
import { App, Form, Input, Modal } from 'antd';
import { useEffect } from 'react';
import { apiFetch } from '../api/client';
import { applyApiFieldErrors, getErrorMessage, validateWithSchema } from '../utils/form';

interface Props {
  open: boolean;
  onClose: () => void;
}

interface PasswordValues {
  oldPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export default function ChangePasswordModal({ open, onClose }: Props) {
  const [form] = Form.useForm<PasswordValues>();
  const { message } = App.useApp();
  const mutation = useMutation({
    mutationFn: (values: { oldPassword: string; newPassword: string }) =>
      apiFetch('/auth/change-password', { method: 'POST', body: values }),
    onSuccess: () => {
      message.success('密码修改成功');
      form.resetFields();
      onClose();
    },
    onError: (error) => {
      if (!applyApiFieldErrors(form, error)) message.error(getErrorMessage(error));
    },
  });

  useEffect(() => {
    if (!open) form.resetFields();
  }, [open, form]);

  return (
    <Modal
      title="修改密码"
      open={open}
      onCancel={onClose}
      onOk={() => form.submit()}
      okText="确认修改"
      cancelText="取消"
      confirmLoading={mutation.isPending}
      destroyOnClose
    >
      <Form<PasswordValues>
        form={form}
        layout="vertical"
        className="modal-form"
        onFinish={(values) => {
          const parsed = validateWithSchema(changePasswordSchema, values, form);
          if (parsed) mutation.mutate(parsed);
        }}
      >
        <Form.Item name="oldPassword" label="原密码" rules={[{ required: true, message: '请输入原密码' }]}>
          <Input.Password autoComplete="current-password" placeholder="请输入原密码" />
        </Form.Item>
        <Form.Item
          name="newPassword"
          label="新密码"
          rules={[{ required: true, message: '请输入新密码' }, { min: 8, max: 72, message: '密码长度应为 8-72 位' }]}
        >
          <Input.Password autoComplete="new-password" placeholder="至少 8 位，建议包含字母、数字和符号" />
        </Form.Item>
        <Form.Item
          name="confirmPassword"
          label="确认新密码"
          dependencies={['newPassword']}
          rules={[
            { required: true, message: '请再次输入新密码' },
            ({ getFieldValue }) => ({
              validator: (_, value) => !value || value === getFieldValue('newPassword')
                ? Promise.resolve()
                : Promise.reject(new Error('两次输入的密码不一致')),
            }),
          ]}
        >
          <Input.Password autoComplete="new-password" placeholder="请再次输入新密码" />
        </Form.Item>
      </Form>
    </Modal>
  );
}
