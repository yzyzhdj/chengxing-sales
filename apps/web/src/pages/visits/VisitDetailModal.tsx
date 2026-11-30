import type { VisitDTO } from '@chengxing/contracts';
import { Descriptions, Modal, Tag } from 'antd';
import { formatDateTime, visitMethodColors } from '../../utils/format';

interface Props {
  visit: VisitDTO | null;
  onClose: () => void;
}

export default function VisitDetailModal({ visit, onClose }: Props) {
  return (
    <Modal
      title="拜访详情"
      open={!!visit}
      onCancel={onClose}
      footer={null}
      width={720}
      destroyOnClose
    >
      {visit && (
        <Descriptions className="modal-form" bordered column={1} size="small">
          <Descriptions.Item label="客户">{visit.customer.code} · {visit.customer.name}</Descriptions.Item>
          <Descriptions.Item label="拜访时间">{formatDateTime(visit.visitAt)}</Descriptions.Item>
          <Descriptions.Item label="联系人">{visit.contactName}</Descriptions.Item>
          <Descriptions.Item label="拜访方式"><Tag color={visitMethodColors[visit.method]}>{visit.method}</Tag></Descriptions.Item>
          <Descriptions.Item label="负责人">{visit.owner.name}</Descriptions.Item>
          <Descriptions.Item label="拜访内容"><p className="text-content">{visit.content}</p></Descriptions.Item>
          <Descriptions.Item label="拜访结果"><p className="text-content">{visit.result || '—'}</p></Descriptions.Item>
          <Descriptions.Item label="后续计划"><p className="text-content">{visit.nextPlan || '—'}</p></Descriptions.Item>
          <Descriptions.Item label="下次拜访">{formatDateTime(visit.nextVisitAt)}</Descriptions.Item>
          <Descriptions.Item label="创建时间">{formatDateTime(visit.createdAt)}</Descriptions.Item>
          <Descriptions.Item label="更新时间">{formatDateTime(visit.updatedAt)}</Descriptions.Item>
        </Descriptions>
      )}
    </Modal>
  );
}
