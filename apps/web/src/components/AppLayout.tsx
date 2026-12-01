import {
  CalendarOutlined,
  DashboardOutlined,
  DownOutlined,
  LockOutlined,
  LogoutOutlined,
  MenuOutlined,
  ShoppingCartOutlined,
  ShoppingOutlined,
  ShopOutlined,
  TeamOutlined,
  ThunderboltOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { ROLE_LABELS } from '@chengxing/contracts';
import { App, Avatar, Button, Drawer, Dropdown, Layout, Menu, Tag } from 'antd';
import type { MenuProps } from 'antd';
import { useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { useMediaQuery } from '../hooks/useMediaQuery';
import Brand from './Brand';
import ChangePasswordModal from './ChangePasswordModal';

const { Header, Sider, Content } = Layout;

const pageTitles: Record<string, string> = {
  '/dashboard': '数据看板',
  '/quick-entry': '快捷录入',
  '/customers': '客户管理',
  '/orders': '订单管理',
  '/purchases': '采购管理',
  '/suppliers': '供应商管理',
  '/visits': '拜访管理',
  '/users': '账号管理',
};

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { message } = App.useApp();
  const isNarrow = useMediaQuery('(max-width: 992px)');
  const [menuOpen, setMenuOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);

  const selectedKey = location.pathname.startsWith('/customers')
    ? '/customers'
    : `/${location.pathname.split('/')[1]}`;
  const title = location.pathname.match(/^\/customers\/[^/]+$/)
    ? '客户详情'
    : pageTitles[location.pathname] || '成兴销售管理系统';

  const menuItems: MenuProps['items'] = [
    { key: '/dashboard', icon: <DashboardOutlined />, label: '数据看板' },
    { key: '/quick-entry', icon: <ThunderboltOutlined />, label: '快捷录入' },
    { key: '/customers', icon: <TeamOutlined />, label: '客户管理' },
    { key: '/orders', icon: <ShoppingCartOutlined />, label: '订单管理' },
    { key: '/purchases', icon: <ShoppingOutlined />, label: '采购管理' },
    { key: '/suppliers', icon: <ShopOutlined />, label: '供应商管理' },
    { key: '/visits', icon: <CalendarOutlined />, label: '拜访管理' },
    ...(user?.role === 'ADMIN' ? [{ key: '/users', icon: <UserOutlined />, label: '账号管理' }] : []),
  ];

  const sidebar = (
    <div className="sidebar-inner">
      <div className="sidebar-brand"><Brand /></div>
      <div className="menu-caption">业务工作台</div>
      <Menu
        theme="dark"
        mode="inline"
        selectedKeys={[selectedKey]}
        items={menuItems}
        onClick={({ key }) => {
          navigate(key);
          setMenuOpen(false);
        }}
      />
      <div className="sidebar-footer">
        <span className="status-dot" />
        智慧招采 · 专业服务
      </div>
    </div>
  );

  const handleLogout = async () => {
    await logout();
    message.success('已安全退出登录');
    navigate('/login', { replace: true });
  };

  return (
    <Layout className="app-shell">
      {!isNarrow && (
        <Sider width={240} className="desktop-sider" theme="dark">
          {sidebar}
        </Sider>
      )}
      <Drawer
        className="mobile-nav-drawer"
        placement="left"
        width={280}
        open={isNarrow && menuOpen}
        onClose={() => setMenuOpen(false)}
        closable={false}
        styles={{ body: { padding: 0, background: '#102f52' } }}
      >
        {sidebar}
      </Drawer>
      <Layout className={!isNarrow ? 'desktop-main-layout' : ''}>
        <Header className="app-header">
          <div className="header-left">
            {isNarrow && (
              <Button
                type="text"
                className="menu-trigger"
                icon={<MenuOutlined />}
                aria-label="打开导航菜单"
                onClick={() => setMenuOpen(true)}
              />
            )}
            <div>
              <div className="header-page-title">{title}</div>
              <div className="header-company">甘肃成兴信息科技有限公司</div>
            </div>
          </div>
          <Dropdown
            placement="bottomRight"
            arrow
            menu={{
              items: [
                { key: 'password', icon: <LockOutlined />, label: '修改密码' },
                { type: 'divider' },
                { key: 'logout', icon: <LogoutOutlined />, label: '退出登录', danger: true },
              ],
              onClick: ({ key }) => {
                if (key === 'password') setPasswordOpen(true);
                if (key === 'logout') void handleLogout();
              },
            }}
          >
            <button className="user-menu-button" type="button">
              <Avatar className="user-avatar">{user?.name.slice(0, 1)}</Avatar>
              <span className="user-summary">
                <strong>{user?.name}</strong>
                <span>{user?.username}</span>
              </span>
              {user && <Tag className="user-role" color={user.role === 'ADMIN' ? 'purple' : 'blue'}>{ROLE_LABELS[user.role]}</Tag>}
              <DownOutlined className="user-dropdown-icon" />
            </button>
          </Dropdown>
        </Header>
        <Content className="app-content">
          <div className="content-container"><Outlet /></div>
          <footer className="app-footer">成兴销售管理系统 · 让销售过程更清晰，让业务增长更稳健</footer>
        </Content>
      </Layout>
      <ChangePasswordModal open={passwordOpen} onClose={() => setPasswordOpen(false)} />
    </Layout>
  );
}
