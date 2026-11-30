import { Alert, Button, Spin } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { getErrorMessage } from '../utils/form';

export function FullPageLoader({ tip = '正在加载…' }: { tip?: string }) {
  return (
    <div className="full-page-loader">
      <Spin size="large" tip={tip}>
        <div className="loader-placeholder" />
      </Spin>
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <Alert
      className="error-state"
      type="error"
      showIcon
      message="数据加载失败"
      description={getErrorMessage(error)}
      action={
        onRetry && (
          <Button size="small" icon={<ReloadOutlined />} onClick={onRetry}>
            重新加载
          </Button>
        )
      }
    />
  );
}
