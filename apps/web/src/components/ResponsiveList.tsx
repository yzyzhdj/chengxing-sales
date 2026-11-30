import { Empty, Pagination, Spin, Table } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { TablePaginationConfig } from 'antd/es/table';
import type { ReactNode } from 'react';
import { useMediaQuery } from '../hooks/useMediaQuery';

interface ResponsiveListProps<T> {
  dataSource: T[];
  columns: ColumnsType<T>;
  renderCard: (record: T) => ReactNode;
  loading?: boolean;
  pagination?: TablePaginationConfig | false;
  rowKey?: string;
  scrollX?: number;
  emptyText?: string;
}

export default function ResponsiveList<T>({
  dataSource,
  columns,
  renderCard,
  loading = false,
  pagination = false,
  rowKey = 'id',
  scrollX = 1000,
  emptyText = '暂无数据',
}: ResponsiveListProps<T>) {
  const isMobile = useMediaQuery('(max-width: 768px)');

  if (!isMobile) {
    return (
      <div className="responsive-table">
        <Table<T>
          rowKey={rowKey}
          columns={columns}
          dataSource={dataSource}
          loading={loading}
          pagination={pagination}
          scroll={{ x: scrollX }}
          locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyText} /> }}
        />
      </div>
    );
  }

  return (
    <div className="responsive-mobile-list">
      <Spin spinning={loading}>
        {dataSource.length ? (
          <div className="record-card-list">{dataSource.map((record) => renderCard(record))}</div>
        ) : (
          !loading && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyText} />
        )}
      </Spin>
      {pagination && !!pagination.total && (
        <div className="mobile-pagination">
          <Pagination
            size="small"
            current={pagination.current}
            pageSize={pagination.pageSize}
            total={pagination.total}
            showSizeChanger={pagination.showSizeChanger}
            showTotal={pagination.showTotal}
            onChange={pagination.onChange}
          />
        </div>
      )}
    </div>
  );
}
