import { CheckCircleFilled, LockOutlined, UserOutlined, WechatWorkOutlined } from '@ant-design/icons';
import { loginSchema } from '@chengxing/contracts';
import { useQuery } from '@tanstack/react-query';
import { Alert, App, Button, Form, Input } from 'antd';
import { useState } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { apiFetch } from '../api/client';
import Brand from '../components/Brand';
import { FullPageLoader } from '../components/States';
import { useAuth } from '../auth/AuthContext';
import { applyApiFieldErrors, getErrorMessage, validateWithSchema } from '../utils/form';
import { defaultLandingPath } from '../utils/landing';

const WECOM_ERROR_TEXT: Record<string, string> = {
  notmember: '当前企业微信账号不在可见范围内，无法登录',
  unbound: '您的企业微信账号尚未绑定系统用户，请联系管理员',
  disabled: '账号已停用，请联系管理员',
  error: '企业微信登录失败，请重试或使用账号密码登录',
};

interface LoginValues {
  username: string;
  password: string;
}

export default function LoginPage() {
  const { user, loading, sessionExpired, login } = useAuth();
  const [form] = Form.useForm<LoginValues>();
  const [submitting, setSubmitting] = useState(false);
  const { message } = App.useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || defaultLandingPath();

  const [searchParams] = useSearchParams();
  const wecomError = searchParams.get('wecom');
  const { data: wecomStatus } = useQuery({
    queryKey: ['auth', 'wecom', 'status'],
    queryFn: () => apiFetch<{ enabled: boolean }>('/auth/wecom/status'),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
  const wecomEnabled = Boolean(wecomStatus?.enabled);

  if (loading) return <FullPageLoader tip="正在进入系统…" />;
  if (user) return <Navigate to={from} replace />;

  const handleWecomLogin = () => {
    const target = from.startsWith('/') ? from : defaultLandingPath();
    window.location.assign(`/api/auth/wecom/authorize?target=${encodeURIComponent(target)}`);
  };

  const handleSubmit = async (values: LoginValues) => {
    const parsed = validateWithSchema(loginSchema, values, form);
    if (!parsed || submitting) return;
    setSubmitting(true);
    try {
      const loggedInUser = await login(parsed);
      message.success(`欢迎回来，${loggedInUser.name}`);
      navigate(from, { replace: true });
    } catch (error) {
      if (!applyApiFieldErrors(form, error)) message.error(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="login-page">
      <section className="login-hero">
        <div className="hero-orb hero-orb-one" />
        <div className="hero-orb hero-orb-two" />
        <div className="login-hero-content">
          <Brand large />
          <div className="hero-badge">智慧招采 · 销售业务数字化</div>
          <h1>深耕客户经营，<br />驱动业务持续增长</h1>
          <p>
            面向智慧招采业务的一体化销售工作台，连接客户、订单与拜访过程，
            让每一次跟进都有据可依，让每一项决策更加从容。
          </p>
          <div className="hero-features">
            <span><CheckCircleFilled /> 客户全生命周期管理</span>
            <span><CheckCircleFilled /> 签约业绩实时洞察</span>
            <span><CheckCircleFilled /> 跟进任务高效协同</span>
          </div>
        </div>
        <div className="hero-company">甘肃成兴信息科技有限公司</div>
      </section>
      <section className="login-panel">
        <div className="login-mobile-brand"><Brand light={false} /></div>
        <div className="login-card">
          <div className="login-welcome">
            <span className="login-eyebrow">CHENGXING SALES</span>
            <h2>欢迎登录</h2>
            <p>成兴销售管理系统</p>
          </div>
          {sessionExpired && (
            <Alert className="login-alert" type="warning" showIcon message="登录状态已失效，请重新登录" />
          )}
          {wecomError && WECOM_ERROR_TEXT[wecomError] && (
            <Alert className="login-alert" type="error" showIcon message={WECOM_ERROR_TEXT[wecomError]} />
          )}
          <Form<LoginValues>
            form={form}
            layout="vertical"
            size="large"
            requiredMark={false}
            onFinish={handleSubmit}
            initialValues={{ username: '', password: '' }}
          >
            <Form.Item name="username" label="账号" rules={[{ required: true, message: '请输入用户名' }]}>
              <Input prefix={<UserOutlined />} placeholder="请输入账号" autoComplete="username" maxLength={50} />
            </Form.Item>
            <Form.Item name="password" label="密码" rules={[{ required: true, message: '请输入密码' }]}>
              <Input.Password prefix={<LockOutlined />} placeholder="请输入密码" autoComplete="current-password" maxLength={100} />
            </Form.Item>
            <Button className="login-submit" type="primary" htmlType="submit" block loading={submitting}>
              登 录
            </Button>
          </Form>
          {wecomEnabled && (
            <>
              <div className="login-divider"><span>或</span></div>
              <Button className="login-submit" block icon={<WechatWorkOutlined />} onClick={handleWecomLogin}>
                企业微信一键登录
              </Button>
            </>
          )}
          {import.meta.env.DEV && (
            <Alert
              className="demo-account"
              type="info"
              showIcon
              message="本地演示账号"
              description={
                <div className="demo-account-content">
                  <span>账号：<strong>admin</strong></span>
                  <span>密码：<strong>Chengxing@2026</strong></span>
                  <Button
                    type="link"
                    size="small"
                    onClick={() => form.setFieldsValue({ username: 'admin', password: 'Chengxing@2026' })}
                  >
                    一键填入
                  </Button>
                </div>
              }
            />
          )}
          <p className="login-security">请妥善保管登录凭证，正式部署后请及时修改初始密码。</p>
        </div>
        <div className="login-copyright">© 2026 甘肃成兴信息科技有限公司</div>
      </section>
    </main>
  );
}
