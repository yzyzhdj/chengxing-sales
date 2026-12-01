import { EditOutlined, KeyOutlined, PlusOutlined, StopOutlined, CheckCircleOutlined, WechatWorkOutlined } from '@ant-design/icons';
import {
  resetPasswordSchema,
  ROLE_LABELS,
  userCreateSchema,
  userUpdateSchema,
  USER_ROLES,
  USER_STATUS_LABELS,
  USER_STATUSES,
  wecomBindSchema,
} from '@chengxing/contracts';
import type { Paginated, Role, SessionUser, UserBrief, UserCreateInput, UserStatus, UserUpdateInput } from '@chengxing/contracts';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { App, Button, Form, Input, Modal, Popconfirm, Select, Tag } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useEffect, useMemo, useState } from 'react';
import { apiFetch, buildQuery } from '../../api/client';
import { queryKeys } from '../../api/keys';
import PageHeader from '../../components/PageHeader';
import ResponsiveList from '../../components/ResponsiveList';
import { ErrorState } from '../../components/States';
import { roleColors, userStatusColors } from '../../utils/format';
import { applyApiFieldErrors, getErrorMessage, validateWithSchema } from '../../utils/form';

interface CreateValues {
  username: string;
  password: string;
  confirmPassword: string;
  name: string;
  role: Role;
  status: UserStatus;
}

interface EditValues {
  name: string;
  role: Role;
  status: UserStatus;
}

interface ResetValues {
  password: string;
  confirmPassword: string;
}

export default function UsersPage() {
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<UserBrief | null>(null);
  const [resetting, setResetting] = useState<UserBrief | null>(null);
  const [binding, setBinding] = useState<SessionUser | null>(null);
  const [createForm] = Form.useForm<CreateValues>();
  const [editForm] = Form.useForm<EditValues>();
  const [resetForm] = Form.useForm<ResetValues>();
  const [bindForm] = Form.useForm<{ wecomUserId?: string }>();
  const params = useMemo(() => ({ page, pageSize }), [page, pageSize]);

  const { data, isFetching, error, refetch } = useQuery({
    queryKey: queryKeys.users.list(params),
    queryFn: () => apiFetch<Paginated<SessionUser>>(`/users${buildQuery(params)}`),
    placeholderData: keepPreviousData,
  });

  const invalidateUsers = () => void queryClient.invalidateQueries({ queryKey: ['users'] });
  const handleError = (form: typeof createForm | typeof editForm | typeof resetForm, error: unknown) => {
    if (!applyApiFieldErrors(form, error)) message.error(getErrorMessage(error));
  };

  const createMutation = useMutation({
    mutationFn: (values: UserCreateInput) => apiFetch<UserBrief>('/users', { method: 'POST', body: values }),
    onSuccess: (created) => {
      message.success(`账号 ${created.username} 创建成功`);
      invalidateUsers();
      setCreateOpen(false);
    },
    onError: (error) => handleError(createForm, error),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: string; values: UserUpdateInput }) =>
      apiFetch<UserBrief>(`/users/${id}`, { method: 'PATCH', body: values }),
    onSuccess: () => {
      message.success('账号信息已更新');
      invalidateUsers();
      setEditing(null);
    },
    onError: (error) => handleError(editForm, error),
  });

  const toggleMutation = useMutation({
    mutationFn: (account: UserBrief) => apiFetch<UserBrief>(`/users/${account.id}`, {
      method: 'PATCH',
      body: { status: account.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE' },
    }),
    onSuccess: (updated) => {
      message.success(updated.status === 'ACTIVE' ? '账号已启用' : '账号已停用');
      invalidateUsers();
    },
    onError: (error) => message.error(getErrorMessage(error)),
  });

  const resetMutation = useMutation({
    mutationFn: ({ id, password }: { id: string; password: string }) =>
      apiFetch(`/users/${id}/reset-password`, { method: 'POST', body: { password } }),
    onSuccess: () => {
      message.success('密码已重置');
      setResetting(null);
    },
    onError: (error) => handleError(resetForm, error),
  });

  const bindMutation = useMutation({
    mutationFn: ({ id, wecomUserId }: { id: string; wecomUserId: string | null }) =>
      apiFetch<SessionUser>(`/users/${id}/wecom`, { method: 'PATCH', body: { wecomUserId } }),
    onSuccess: () => {
      message.success('企业微信绑定已更新');
      invalidateUsers();
      setBinding(null);
    },
    onError: (error) => {
      if (!applyApiFieldErrors(bindForm, error)) message.error(getErrorMessage(error));
    },
  });

  useEffect(() => {
    if (createOpen) {
      createForm.resetFields();
      createForm.setFieldsValue({ role: 'SALES', status: 'ACTIVE' });
    }
  }, [createOpen, createForm]);

  useEffect(() => {
    if (editing) {
      editForm.resetFields();
      editForm.setFieldsValue({ name: editing.name, role: editing.role, status: editing.status });
    }
  }, [editing, editForm]);

  useEffect(() => {
    if (resetting) resetForm.resetFields();
  }, [resetting, resetForm]);

  useEffect(() => {
    if (binding) {
      bindForm.resetFields();
      bindForm.setFieldsValue({ wecomUserId: binding.wecomUserId ?? '' });
    }
  }, [binding, bindForm]);

  const columns = useMemo<ColumnsType<SessionUser>>(() => [
    { title: '登录账号', dataIndex: 'username', width: 190, render: (value) => <span className="table-primary">{value}</span> },
    { title: '姓名', dataIndex: 'name', width: 160 },
    { title: '角色', dataIndex: 'role', width: 130, render: (value: Role) => <Tag color={roleColors[value]}>{ROLE_LABELS[value]}</Tag> },
    { title: '状态', dataIndex: 'status', width: 110, render: (value: UserStatus) => <Tag color={userStatusColors[value]}>{USER_STATUS_LABELS[value]}</Tag> },
    {
      title: '企业微信', dataIndex: 'wecomUserId', width: 180,
      render: (value: string | null) => value ? <Tag color="green">{value}</Tag> : <Tag>未绑定</Tag>,
    },
    {
      title: '操作', key: 'actions', width: 430, fixed: 'right',
      render: (_, record) => (
        <div className="table-actions">
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => setEditing(record)}>编辑</Button>
          <Popconfirm
            title={record.status === 'ACTIVE' ? '停用账号' : '启用账号'}
            description={record.status === 'ACTIVE' ? `停用后 ${record.name} 将无法登录，确定继续吗？` : `确定恢复 ${record.name} 的登录权限吗？`}
            okText="确认"
            cancelText="取消"
            okButtonProps={{ danger: record.status === 'ACTIVE', loading: toggleMutation.isPending && toggleMutation.variables?.id === record.id }}
            onConfirm={() => toggleMutation.mutate(record)}
          >
            <Button type="link" size="small" danger={record.status === 'ACTIVE'} icon={record.status === 'ACTIVE' ? <StopOutlined /> : <CheckCircleOutlined />}>
              {record.status === 'ACTIVE' ? '停用' : '启用'}
            </Button>
          </Popconfirm>
          <Button type="link" size="small" icon={<KeyOutlined />} onClick={() => setResetting(record)}>重置密码</Button>
          <Button type="link" size="small" icon={<WechatWorkOutlined />} onClick={() => setBinding(record)}>绑定企微</Button>
        </div>
      ),
    },
  ], [toggleMutation]);

  return (
    <div>
      <PageHeader
        title="账号管理"
        description="配置销售团队账号、角色与启停状态，保障业务协同"
        extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>新增账号</Button>}
      />
      {error && !data ? <ErrorState error={error} onRetry={() => void refetch()} /> : (
        <div className="list-panel">
          <ResponsiveList<SessionUser>
            dataSource={data?.items || []}
            columns={columns}
            loading={isFetching}
            scrollX={1070}
            emptyText="暂无团队账号"
            pagination={{
              current: page,
              pageSize,
              total: data?.total || 0,
              showSizeChanger: true,
              showQuickJumper: true,
              pageSizeOptions: [10, 20, 50],
              showTotal: (total) => `共 ${total} 个账号`,
              onChange: (nextPage, nextPageSize) => { setPage(nextPage); setPageSize(nextPageSize); },
            }}
            renderCard={(record) => (
              <article className="record-card" key={record.id}>
                <div className="record-card-header">
                  <div className="record-title"><strong>{record.name}</strong><span className="record-subtitle">{record.username}</span></div>
                  <Tag color={userStatusColors[record.status]}>{USER_STATUS_LABELS[record.status]}</Tag>
                </div>
                <div className="record-grid">
                  <div className="record-field"><span className="record-field-label">角色</span><span className="record-field-value"><Tag color={roleColors[record.role]}>{ROLE_LABELS[record.role]}</Tag></span></div>
                  <div className="record-field"><span className="record-field-label">账号状态</span><span className="record-field-value">{USER_STATUS_LABELS[record.status]}</span></div>
                  <div className="record-field"><span className="record-field-label">企业微信</span><span className="record-field-value">{record.wecomUserId || '未绑定'}</span></div>
                </div>
                <div className="record-actions">
                  <Button type="link" size="small" icon={<EditOutlined />} onClick={() => setEditing(record)}>编辑</Button>
                  <Popconfirm title={record.status === 'ACTIVE' ? '停用账号' : '启用账号'} description="确定执行此操作吗？" okText="确认" cancelText="取消" onConfirm={() => toggleMutation.mutate(record)}>
                    <Button type="link" size="small" danger={record.status === 'ACTIVE'}>{record.status === 'ACTIVE' ? '停用' : '启用'}</Button>
                  </Popconfirm>
                  <Button type="link" size="small" icon={<KeyOutlined />} onClick={() => setResetting(record)}>重置密码</Button>
                  <Button type="link" size="small" icon={<WechatWorkOutlined />} onClick={() => setBinding(record)}>绑定企微</Button>
                </div>
              </article>
            )}
          />
        </div>
      )}

      <Modal
        title="新增账号"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => createForm.submit()}
        okText="创建账号"
        cancelText="取消"
        confirmLoading={createMutation.isPending}
        destroyOnClose
      >
        <Form<CreateValues>
          form={createForm}
          layout="vertical"
          className="modal-form"
          onFinish={(values) => {
            const parsed = validateWithSchema(userCreateSchema, values, createForm);
            if (parsed && !createMutation.isPending) createMutation.mutate(parsed);
          }}
        >
          <Form.Item name="username" label="登录账号" rules={[{ required: true, message: '请输入登录账号' }, { pattern: /^[A-Za-z0-9_]{3,30}$/, message: '用户名为 3-30 位字母、数字或下划线' }]}>
            <Input placeholder="3-30 位字母、数字或下划线" autoComplete="off" maxLength={30} />
          </Form.Item>
          <Form.Item name="name" label="姓名" rules={[{ required: true, message: '请输入姓名' }, { min: 2, max: 30 }]}>
            <Input placeholder="请输入真实姓名" maxLength={30} />
          </Form.Item>
          <Form.Item name="role" label="角色" rules={[{ required: true }]}>
            <Select options={USER_ROLES.map((role) => ({ value: role, label: ROLE_LABELS[role] }))} />
          </Form.Item>
          <Form.Item name="status" label="初始状态" rules={[{ required: true }]}>
            <Select options={USER_STATUSES.map((status) => ({ value: status, label: USER_STATUS_LABELS[status] }))} />
          </Form.Item>
          <Form.Item name="password" label="初始密码" rules={[{ required: true, message: '请输入初始密码' }, { min: 8, max: 72, message: '密码长度应为 8-72 位' }]}>
            <Input.Password placeholder="至少 8 位" autoComplete="new-password" maxLength={72} />
          </Form.Item>
          <Form.Item
            name="confirmPassword"
            label="确认密码"
            dependencies={['password']}
            rules={[
              { required: true, message: '请再次输入密码' },
              ({ getFieldValue }) => ({ validator: (_, value) => !value || value === getFieldValue('password') ? Promise.resolve() : Promise.reject(new Error('两次输入的密码不一致')) }),
            ]}
          >
            <Input.Password placeholder="请再次输入初始密码" autoComplete="new-password" maxLength={72} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`编辑账号${editing ? ` · ${editing.username}` : ''}`}
        open={!!editing}
        onCancel={() => setEditing(null)}
        onOk={() => editForm.submit()}
        okText="保存修改"
        cancelText="取消"
        confirmLoading={updateMutation.isPending}
        destroyOnClose
      >
        <Form<EditValues>
          form={editForm}
          layout="vertical"
          className="modal-form"
          onFinish={(values) => {
            const parsed = validateWithSchema(userUpdateSchema, values, editForm);
            if (parsed && editing && !updateMutation.isPending) updateMutation.mutate({ id: editing.id, values: parsed });
          }}
        >
          <Form.Item name="name" label="姓名" rules={[{ required: true, message: '请输入姓名' }, { min: 2, max: 30 }]}>
            <Input maxLength={30} />
          </Form.Item>
          <Form.Item name="role" label="角色" rules={[{ required: true }]}>
            <Select options={USER_ROLES.map((role) => ({ value: role, label: ROLE_LABELS[role] }))} />
          </Form.Item>
          <Form.Item name="status" label="账号状态" rules={[{ required: true }]}>
            <Select options={USER_STATUSES.map((status) => ({ value: status, label: USER_STATUS_LABELS[status] }))} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`重置密码${resetting ? ` · ${resetting.name}` : ''}`}
        open={!!resetting}
        onCancel={() => setResetting(null)}
        onOk={() => resetForm.submit()}
        okText="确认重置"
        cancelText="取消"
        confirmLoading={resetMutation.isPending}
        destroyOnClose
      >
        <Form<ResetValues>
          form={resetForm}
          layout="vertical"
          className="modal-form"
          onFinish={(values) => {
            const parsed = validateWithSchema(resetPasswordSchema, values, resetForm);
            if (parsed && resetting && !resetMutation.isPending) resetMutation.mutate({ id: resetting.id, password: parsed.password });
          }}
        >
          <Form.Item name="password" label="新密码" rules={[{ required: true, message: '请输入新密码' }, { min: 8, max: 72, message: '密码长度应为 8-72 位' }]}>
            <Input.Password placeholder="至少 8 位" autoComplete="new-password" maxLength={72} />
          </Form.Item>
          <Form.Item
            name="confirmPassword"
            label="确认新密码"
            dependencies={['password']}
            rules={[
              { required: true, message: '请再次输入新密码' },
              ({ getFieldValue }) => ({ validator: (_, value) => !value || value === getFieldValue('password') ? Promise.resolve() : Promise.reject(new Error('两次输入的密码不一致')) }),
            ]}
          >
            <Input.Password placeholder="请再次输入新密码" autoComplete="new-password" maxLength={72} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`绑定企业微信${binding ? ` · ${binding.name}` : ''}`}
        open={!!binding}
        onCancel={() => setBinding(null)}
        onOk={() => bindForm.submit()}
        okText="保存绑定"
        cancelText="取消"
        confirmLoading={bindMutation.isPending}
        destroyOnClose
      >
        <Form
          form={bindForm}
          layout="vertical"
          className="modal-form"
          onFinish={(values) => {
            const raw = values.wecomUserId?.trim() || null;
            const parsed = validateWithSchema(wecomBindSchema, { wecomUserId: raw }, bindForm);
            if (parsed && binding && !bindMutation.isPending) bindMutation.mutate({ id: binding.id, wecomUserId: parsed.wecomUserId ?? null });
          }}
        >
          <Form.Item
            name="wecomUserId"
            label="企业微信 UserID"
            extra="填写该成员在企业微信通讯录中的 UserID（成员账号）；留空表示解绑。绑定后该成员可在企业微信工作台直接免登。"
          >
            <Input placeholder="例如 zhangsan" maxLength={64} autoComplete="off" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
