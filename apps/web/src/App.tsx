import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { lazy, Suspense, type ReactNode } from 'react';
import { Spin } from 'antd';
import AppLayout from './components/AppLayout';
import { FullPageLoader } from './components/States';
import { useAuth } from './auth/AuthContext';
import { defaultLandingPath } from './utils/landing';

const LoginPage = lazy(() => import('./pages/LoginPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const QuickEntryPage = lazy(() => import('./pages/quick-entry/QuickEntryPage'));
const CustomersPage = lazy(() => import('./pages/customers/CustomersPage'));
const CustomerDetailPage = lazy(() => import('./pages/customers/CustomerDetailPage'));
const OrdersPage = lazy(() => import('./pages/orders/OrdersPage'));
const PurchaseOrdersPage = lazy(() => import('./pages/purchases/PurchaseOrdersPage'));
const SuppliersPage = lazy(() => import('./pages/suppliers/SuppliersPage'));
const VisitsPage = lazy(() => import('./pages/visits/VisitsPage'));
const UsersPage = lazy(() => import('./pages/users/UsersPage'));

const withPageLoader = (page: ReactNode) => (
  <Suspense fallback={<div className="page-loading"><Spin size="large" /></div>}>{page}</Suspense>
);

function ProtectedRoute({ children }: { children?: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <FullPageLoader tip="正在恢复登录状态…" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  return children || <Outlet />;
}

function AdminRoute() {
  const { user } = useAuth();
  return user?.role === 'ADMIN' ? withPageLoader(<UsersPage />) : <Navigate to="/dashboard" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={withPageLoader(<LoginPage />)} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={<Navigate to={defaultLandingPath()} replace />} />
          <Route path="/dashboard" element={withPageLoader(<DashboardPage />)} />
          <Route path="/quick-entry" element={withPageLoader(<QuickEntryPage />)} />
          <Route path="/customers" element={withPageLoader(<CustomersPage />)} />
          <Route path="/customers/:id" element={withPageLoader(<CustomerDetailPage />)} />
          <Route path="/orders" element={withPageLoader(<OrdersPage />)} />
          <Route path="/purchases" element={withPageLoader(<PurchaseOrdersPage />)} />
          <Route path="/suppliers" element={withPageLoader(<SuppliersPage />)} />
          <Route path="/visits" element={withPageLoader(<VisitsPage />)} />
          <Route path="/users" element={<AdminRoute />} />
          <Route path="*" element={<Navigate to={defaultLandingPath()} replace />} />
        </Route>
      </Route>
    </Routes>
  );
}
