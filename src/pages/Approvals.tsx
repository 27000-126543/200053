import React, { useState, useEffect } from 'react';
import {
  Table,
  Tag,
  Button,
  Space,
  Modal,
  Steps,
  Form,
  Input,
  message,
  Card,
  Row,
  Col,
  Statistic,
  Alert,
  Timeline,
} from 'antd';
import {
  CheckOutlined,
  ClockCircleOutlined,
  CloseOutlined,
  UserOutlined,
  BellOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { useSelector } from 'react-redux';
import { selectApprovalNotifications } from '@/store';
import {
  useGetApprovalsQuery,
  useConfirmApprovalMutation,
  useApproveApprovalMutation,
  useFileApprovalMutation,
  useRejectApprovalMutation,
} from '@/services/api';
import { REGION_COLORS } from '@/utils/constants';
import { formatTime } from '@/utils/helpers';
import { ApprovalWorkflow } from '@/types';

const { TextArea } = Input;

const Approvals: React.FC = () => {
  const [detailModal, setDetailModal] = useState<{ visible: boolean; approval: ApprovalWorkflow | null }>({
    visible: false,
    approval: null,
  });
  const [actionModal, setActionModal] = useState<{ visible: boolean; approval: ApprovalWorkflow | null; action: string }>({
    visible: false,
    approval: null,
    action: '',
  });
  const [form] = Form.useForm();
  const approvalNotifications = useSelector(selectApprovalNotifications);

  const { data: approvals, refetch } = useGetApprovalsQuery({});
  const [confirmApproval] = useConfirmApprovalMutation();
  const [approveApproval] = useApproveApprovalMutation();
  const [fileApproval] = useFileApprovalMutation();
  const [rejectApproval] = useRejectApprovalMutation();

  useEffect(() => {
    if (approvalNotifications.length > 0) {
      refetch();
    }
  }, [approvalNotifications.length, refetch]);

  const stats = React.useMemo(() => {
    const data = approvals || [];
    return {
      total: data.length,
      pending: data.filter(a => a.status === 'pending').length,
      inProgress: data.filter(a => a.status === 'trader_confirmed' || a.status === 'deputy_approved').length,
      completed: data.filter(a => a.status === 'director_filed').length,
      rejected: data.filter(a => a.status === 'rejected').length,
    };
  }, [approvals]);

  const getStepStatus = (approval: ApprovalWorkflow) => {
    const steps = ['pending', 'trader_confirmed', 'deputy_approved', 'director_filed'];
    const currentIndex = steps.indexOf(approval.status);

    return [
      { title: '交易员确认', status: (currentIndex >= 1 ? 'finish' : currentIndex === 0 ? 'process' : 'wait') as 'finish' | 'process' | 'wait' },
      { title: '调度副主任批准', status: (currentIndex >= 2 ? 'finish' : currentIndex === 1 ? 'process' : 'wait') as 'finish' | 'process' | 'wait' },
      { title: '市场总监备案', status: (currentIndex >= 3 ? 'finish' : currentIndex === 2 ? 'process' : 'wait') as 'finish' | 'process' | 'wait' },
    ];
  };

  const getCurrentStep = (approval: ApprovalWorkflow) => {
    if (approval.status === 'pending') return 0;
    if (approval.status === 'trader_confirmed') return 1;
    if (approval.status === 'deputy_approved') return 2;
    return 3;
  };

  const handleAction = async (values: any) => {
    if (!actionModal.approval) return;

    try {
      const { id } = actionModal.approval;

      if (actionModal.action === 'confirm') {
        await confirmApproval({ id, comment: values.comment }).unwrap();
        message.success('已确认');
      } else if (actionModal.action === 'approve') {
        await approveApproval({ id, comment: values.comment }).unwrap();
        message.success('已批准');
      } else if (actionModal.action === 'file') {
        await fileApproval({ id, comment: values.comment }).unwrap();
        message.success('已备案');
      } else if (actionModal.action === 'reject') {
        await rejectApproval(id).unwrap();
        message.success('已驳回');
      }

      setActionModal({ visible: false, approval: null, action: '' });
      form.resetFields();
      refetch();
    } catch (e) {
      message.error('操作失败');
    }
  };

  const columns = [
    {
      title: '审批编号',
      dataIndex: 'id',
      key: 'id',
      width: 180,
      render: (id: string) => id.slice(0, 16) + '...',
    },
    {
      title: '区域',
      dataIndex: 'region',
      key: 'region',
      width: 80,
      render: (region: string) => (
        <span
          className="region-tag"
          style={{ background: REGION_COLORS[region as keyof typeof REGION_COLORS] }}
        >
          {region}
        </span>
      ),
    },
    {
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      width: 120,
      render: (type: string) => (
        <Tag color={type === 'price_strategy' ? 'blue' : 'orange'}>
          {type === 'price_strategy' ? '报价策略调整' : '紧急购电'}
        </Tag>
      ),
    },
    {
      title: '描述',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
    },
    {
      title: '当前步骤',
      key: 'step',
      width: 120,
      render: (_: any, record: ApprovalWorkflow) => {
        const steps = [
          { key: 'pending', text: '待交易员确认' },
          { key: 'trader_confirmed', text: '待副主任批准' },
          { key: 'deputy_approved', text: '待总监备案' },
          { key: 'director_filed', text: '已完成' },
          { key: 'rejected', text: '已驳回' },
        ];
        const step = steps.find(s => s.key === record.status);
        return step ? (
          <Tag color={record.status === 'rejected' ? 'red' : record.status === 'director_filed' ? 'green' : 'processing'}>
            {step.text}
          </Tag>
        ) : null;
      },
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (t: number) => formatTime(t),
    },
    {
      title: '操作',
      key: 'action',
      width: 180,
      render: (_: any, record: ApprovalWorkflow) => (
        <Space size="small">
          <Button size="small" onClick={() => setDetailModal({ visible: true, approval: record })}>
            详情
          </Button>
          {record.status === 'pending' && (
            <Space direction="vertical" size="small">
              <Button
                size="small"
                type="primary"
                onClick={() => setActionModal({ visible: true, approval: record, action: 'confirm' })}
              >
                确认
              </Button>
              <Button
                size="small"
                danger
                onClick={() => setActionModal({ visible: true, approval: record, action: 'reject' })}
              >
                驳回
              </Button>
            </Space>
          )}
          {record.status === 'trader_confirmed' && (
            <Space direction="vertical" size="small">
              <Button
                size="small"
                type="primary"
                onClick={() => setActionModal({ visible: true, approval: record, action: 'approve' })}
              >
                批准
              </Button>
              <Button
                size="small"
                danger
                onClick={() => setActionModal({ visible: true, approval: record, action: 'reject' })}
              >
                驳回
              </Button>
            </Space>
          )}
          {record.status === 'deputy_approved' && (
            <Button
              size="small"
              type="primary"
              onClick={() => setActionModal({ visible: true, approval: record, action: 'file' })}
            >
              备案
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="审批总数"
              value={stats.total}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="待处理"
              value={stats.pending}
              prefix={<ClockCircleOutlined />}
              valueStyle={{ color: '#faad14' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="进行中"
              value={stats.inProgress}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="已完成"
              value={stats.completed}
              prefix={<CheckOutlined />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
      </Row>

      {approvalNotifications.length > 0 && (
        <Card
          title={<span><BellOutlined /> 实时审批通知</span>}
          size="small"
          style={{ marginBottom: 16 }}
        >
          <Timeline
            items={approvalNotifications.slice(0, 5).map((n, i) => ({
              color: n.action === 'rejected' ? 'red' : n.action === 'created' ? 'blue' : 'green',
              children: (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>{n.message}</span>
                  <span style={{ fontSize: 11, color: 'rgba(0,0,0,0.45)' }}>
                    {n.timestamp ? formatTime(n.timestamp) : ''}
                  </span>
                </div>
              ),
            }))}
          />
        </Card>
      )}

      <div className="panel-card">
        <div className="panel-card-header">
          <span className="panel-card-title">审批流程列表</span>
          <Button onClick={() => refetch()}>刷新</Button>
        </div>
        <div className="panel-card-body">
          <Table
            size="small"
            dataSource={approvals}
            rowKey="id"
            columns={columns}
            pagination={{ pageSize: 10 }}
          />
        </div>
      </div>

      <Modal
        title="审批详情"
        open={detailModal.visible}
        onCancel={() => setDetailModal({ visible: false, approval: null })}
        footer={[
          <Button key="close" onClick={() => setDetailModal({ visible: false, approval: null })}>
            关闭
          </Button>,
        ]}
        width={700}
      >
        {detailModal.approval && (
          <div>
            <Steps
              current={getCurrentStep(detailModal.approval)}
              status={detailModal.approval.status === 'rejected' ? 'error' : 'process'}
              items={getStepStatus(detailModal.approval)}
              style={{ marginBottom: 24 }}
            />

            <div style={{ marginBottom: 16 }}>
              <p><strong>审批编号:</strong> {detailModal.approval.id}</p>
              <p><strong>关联预警ID:</strong> {detailModal.approval.alertId}</p>
              <p><strong>区域:</strong> {detailModal.approval.region}</p>
              <p><strong>类型:</strong> {detailModal.approval.type === 'price_strategy' ? '报价策略调整' : '紧急购电'}</p>
              <p><strong>描述:</strong> {detailModal.approval.description}</p>
              <p><strong>创建时间:</strong> {formatTime(detailModal.approval.createdAt)}</p>
            </div>

            {detailModal.approval.adjustmentPlan && (
              <Card title="调整方案" size="small" style={{ marginBottom: 16 }}>
                {detailModal.approval.adjustmentPlan.priceAdjustment !== undefined && (
                  <p><strong>电价调整:</strong> {detailModal.approval.adjustmentPlan.priceAdjustment}%</p>
                )}
                {detailModal.approval.adjustmentPlan.purchaseQuantity !== undefined && (
                  <p><strong>购电数量:</strong> {detailModal.approval.adjustmentPlan.purchaseQuantity} MWh</p>
                )}
                {detailModal.approval.adjustmentPlan.targetRegion !== undefined && (
                  <p><strong>目标区域:</strong> {detailModal.approval.adjustmentPlan.targetRegion}</p>
                )}
              </Card>
            )}

            <Card title="审批记录" size="small">
              {detailModal.approval.traderConfirmation && (
                <div className={`approval-step completed`}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span><UserOutlined /> 交易员确认</span>
                    <span style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>
                      {detailModal.approval.traderConfirmation.by} · {formatTime(detailModal.approval.traderConfirmation.time)}
                    </span>
                  </div>
                  {detailModal.approval.traderConfirmation.comment && (
                    <p style={{ margin: '8px 0 0 0', fontSize: 13 }}>
                      意见: {detailModal.approval.traderConfirmation.comment}
                    </p>
                  )}
                </div>
              )}
              {detailModal.approval.deputyApproval && (
                <div className={`approval-step completed`}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span><UserOutlined /> 调度副主任批准</span>
                    <span style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>
                      {detailModal.approval.deputyApproval.by} · {formatTime(detailModal.approval.deputyApproval.time)}
                    </span>
                  </div>
                  {detailModal.approval.deputyApproval.comment && (
                    <p style={{ margin: '8px 0 0 0', fontSize: 13 }}>
                      意见: {detailModal.approval.deputyApproval.comment}
                    </p>
                  )}
                </div>
              )}
              {detailModal.approval.directorFiling && (
                <div className={`approval-step completed`}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span><UserOutlined /> 市场总监备案</span>
                    <span style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>
                      {detailModal.approval.directorFiling.by} · {formatTime(detailModal.approval.directorFiling.time)}
                    </span>
                  </div>
                  {detailModal.approval.directorFiling.comment && (
                    <p style={{ margin: '8px 0 0 0', fontSize: 13 }}>
                      意见: {detailModal.approval.directorFiling.comment}
                    </p>
                  )}
                </div>
              )}
              {detailModal.approval.status === 'pending' && (
                <div className="approval-step active">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <ClockCircleOutlined style={{ color: '#1890ff' }} />
                    <span>等待交易员确认...</span>
                  </div>
                </div>
              )}
              {detailModal.approval.status === 'trader_confirmed' && (
                <div className="approval-step active">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <ClockCircleOutlined style={{ color: '#1890ff' }} />
                    <span>等待调度副主任批准...</span>
                  </div>
                </div>
              )}
              {detailModal.approval.status === 'deputy_approved' && (
                <div className="approval-step active">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <ClockCircleOutlined style={{ color: '#1890ff' }} />
                    <span>等待市场总监备案...</span>
                  </div>
                </div>
              )}
              {detailModal.approval.status === 'rejected' && (
                <div className="approval-step" style={{ color: '#ff4d4f' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <CloseOutlined />
                    <span>审批已驳回 — 驳回人: {detailModal.approval.rejectedBy}</span>
                  </div>
                  {detailModal.approval.rejectReason && (
                    <p style={{ margin: '8px 0 0 0', fontSize: 13 }}>
                      驳回原因: {detailModal.approval.rejectReason}
                    </p>
                  )}
                </div>
              )}
            </Card>
          </div>
        )}
      </Modal>

      <Modal
        title={
          actionModal.action === 'confirm' ? '交易员确认' :
          actionModal.action === 'approve' ? '调度副主任批准' :
          actionModal.action === 'file' ? '市场总监备案' :
          '驳回审批'
        }
        open={actionModal.visible}
        onCancel={() => {
          setActionModal({ visible: false, approval: null, action: '' });
          form.resetFields();
        }}
        footer={null}
      >
        <Form form={form} layout="vertical" onFinish={handleAction}>
          <Form.Item
            name="comment"
            label={actionModal.action === 'reject' ? '驳回原因' : '审批意见'}
          >
            <TextArea rows={3} placeholder={actionModal.action === 'reject' ? '请输入驳回原因...' : '请输入审批意见（可选）...'} />
          </Form.Item>
          <Form.Item style={{ marginBottom: 0 }}>
            <Space>
              <Button type="primary" htmlType="submit" danger={actionModal.action === 'reject'}>
                {actionModal.action === 'confirm' ? '确认' :
                 actionModal.action === 'approve' ? '批准' :
                 actionModal.action === 'file' ? '备案' :
                 '驳回'}
              </Button>
              <Button onClick={() => {
                setActionModal({ visible: false, approval: null, action: '' });
                form.resetFields();
              }}>
                取消
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default Approvals;
