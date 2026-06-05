import React, { useState } from 'react';
import {
  Table,
  Tag,
  Button,
  Space,
  Modal,
  Form,
  Input,
  Select,
  Radio,
  message,
  Row,
  Col,
  Statistic,
  Card,
} from 'antd';
import {
  WarningOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import {
  useGetAlertsQuery,
  useAcknowledgeAlertMutation,
  useResolveAlertMutation,
  useCreateApprovalMutation,
} from '@/services/api';
import { REGION_COLORS } from '@/utils/constants';
import { formatTime, formatRatio } from '@/utils/helpers';
import { Alert, Region } from '@/types';

const { Option } = Select;
const { TextArea } = Input;

const Alerts: React.FC = () => {
  const navigate = useNavigate();
  const [selectedLevel, setSelectedLevel] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedRegion, setSelectedRegion] = useState<string>('all');
  const [detailModal, setDetailModal] = useState<{ visible: boolean; alert: Alert | null }>({
    visible: false,
    alert: null,
  });
  const [approvalModal, setApprovalModal] = useState<{ visible: boolean; alert: Alert | null }>({
    visible: false,
    alert: null,
  });
  const [form] = Form.useForm();

  const { data: alerts, refetch } = useGetAlertsQuery({ limit: 100 });
  const [acknowledgeAlert] = useAcknowledgeAlertMutation();
  const [resolveAlert] = useResolveAlertMutation();
  const [createApproval] = useCreateApprovalMutation();

  const filteredAlerts = React.useMemo(() => {
    return (alerts || []).filter(a => {
      if (selectedLevel !== 'all' && a.level !== selectedLevel) return false;
      if (selectedStatus !== 'all' && a.status !== selectedStatus) return false;
      if (selectedRegion !== 'all' && a.region !== selectedRegion) return false;
      return true;
    });
  }, [alerts, selectedLevel, selectedStatus, selectedRegion]);

  const stats = React.useMemo(() => {
    const data = alerts || [];
    return {
      total: data.length,
      pending: data.filter(a => a.status === 'pending').length,
      level2: data.filter(a => a.level === 'level2' && a.status !== 'resolved').length,
      resolved: data.filter(a => a.status === 'resolved').length,
    };
  }, [alerts]);

  const handleAcknowledge = async (alert: Alert) => {
    try {
      await acknowledgeAlert(alert.id).unwrap();
      message.success('预警已确认');
      refetch();
    } catch (e) {
      message.error('操作失败');
    }
  };

  const handleResolve = async (alert: Alert) => {
    try {
      await resolveAlert(alert.id).unwrap();
      message.success('预警已解除');
      refetch();
    } catch (e) {
      message.error('操作失败');
    }
  };

  const handleCreateApproval = async (values: any) => {
    if (!approvalModal.alert) return;
    
    try {
      await createApproval({
        alertId: approvalModal.alert.id,
        region: approvalModal.alert.region,
        type: values.type,
        description: values.description,
        adjustmentPlan: {
          priceAdjustment: values.priceAdjustment,
          purchaseQuantity: values.purchaseQuantity,
          targetRegion: values.targetRegion,
        },
      }).unwrap();
      
      message.success('已启动审批流程');
      setApprovalModal({ visible: false, alert: null });
      form.resetFields();
      navigate('/approvals');
    } catch (e) {
      message.error('创建审批失败');
    }
  };

  const columns = [
    {
      title: '预警级别',
      dataIndex: 'level',
      key: 'level',
      width: 100,
      render: (level: string) => (
        <span className={`alert-badge ${level}`}>
          {level === 'level1' ? '一级预警' : '二级预警'}
        </span>
      ),
    },
    {
      title: '预警类型',
      dataIndex: 'type',
      key: 'type',
      width: 120,
      render: (type: string) => (
        <Tag color={type === 'supply_demand' ? 'orange' : 'red'}>
          {type === 'supply_demand' ? '供需比异常' : '电价波动率'}
        </Tag>
      ),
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
      title: '指标',
      dataIndex: 'metric',
      key: 'metric',
      width: 100,
    },
    {
      title: '当前值',
      dataIndex: 'value',
      key: 'value',
      render: (value: number, record: Alert) => (
        <span className="forecast-deviation-positive">
          {record.metric === '供需比' ? formatRatio(value) : `${(value * 100).toFixed(2)}%`}
        </span>
      ),
    },
    {
      title: '阈值',
      dataIndex: 'threshold',
      key: 'threshold',
      render: (value: number, record: Alert) => (
        <span>
          {record.metric === '供需比' ? formatRatio(value) : `${(value * 100).toFixed(2)}%`}
        </span>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: string) => {
        const colorMap: Record<string, string> = {
          pending: 'red',
          confirmed: 'orange',
          processing: 'blue',
          escalated: 'magenta',
          resolved: 'green',
        };
        const textMap: Record<string, string> = {
          pending: '待处理',
          confirmed: '已确认',
          processing: '处理中',
          escalated: '已升级',
          resolved: '已解除',
        };
        return <Tag color={colorMap[status]}>{textMap[status]}</Tag>;
      },
    },
    {
      title: '预警时间',
      dataIndex: 'timestamp',
      key: 'timestamp',
      render: (t: number) => formatTime(t),
    },
    {
      title: '确认人',
      dataIndex: 'ackBy',
      key: 'ackBy',
      render: (v: string) => v || '-',
    },
    {
      title: '操作',
      key: 'action',
      width: 200,
      render: (_: any, record: Alert) => (
        <Space size="small">
          <Button size="small" onClick={() => setDetailModal({ visible: true, alert: record })}>
            详情
          </Button>
          {record.status === 'pending' && (
            <Button
              size="small"
              type="primary"
              icon={<CheckCircleOutlined />}
              onClick={() => handleAcknowledge(record)}
            >
              确认
            </Button>
          )}
          {record.status === 'confirmed' || record.status === 'escalated' ? (
            <Space direction="vertical" size="small">
              <Button
                size="small"
                type="primary"
                danger
                icon={<ThunderboltOutlined />}
                onClick={() => setApprovalModal({ visible: true, alert: record })}
              >
                启动审批
              </Button>
              <Button size="small" onClick={() => handleResolve(record)}>
                解除预警
              </Button>
            </Space>
          ) : null}
          {record.status === 'processing' && (
            <Button size="small" onClick={() => handleResolve(record)}>
              解除预警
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
              title="预警总数"
              value={stats.total}
              prefix={<WarningOutlined />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="待处理"
              value={stats.pending}
              prefix={<ExclamationCircleOutlined />}
              valueStyle={{ color: '#ff4d4f' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="二级预警"
              value={stats.level2}
              prefix={<ThunderboltOutlined />}
              valueStyle={{ color: '#eb2f96' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="已解除"
              value={stats.resolved}
              prefix={<CheckCircleOutlined />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
      </Row>

      <div className="filter-bar">
        <Select
          style={{ width: 140 }}
          value={selectedLevel}
          onChange={setSelectedLevel}
          placeholder="预警级别"
        >
          <Option value="all">全部级别</Option>
          <Option value="level1">一级预警</Option>
          <Option value="level2">二级预警</Option>
        </Select>
        <Select
          style={{ width: 140 }}
          value={selectedStatus}
          onChange={setSelectedStatus}
          placeholder="处理状态"
        >
          <Option value="all">全部状态</Option>
          <Option value="pending">待处理</Option>
          <Option value="confirmed">已确认</Option>
          <Option value="escalated">已升级</Option>
          <Option value="processing">处理中</Option>
          <Option value="resolved">已解除</Option>
        </Select>
        <Select
          style={{ width: 140 }}
          value={selectedRegion}
          onChange={setSelectedRegion}
          placeholder="区域"
        >
          <Option value="all">全部区域</Option>
          {Object.keys(REGION_COLORS).map(region => (
            <Option key={region} value={region}>{region}</Option>
          ))}
        </Select>
        <Button onClick={() => refetch()}>刷新</Button>
      </div>

      <div className="data-table">
        <Table
          size="small"
          dataSource={filteredAlerts}
          rowKey="id"
          columns={columns}
          pagination={{ pageSize: 10 }}
        />
      </div>

      <Modal
        title="预警详情"
        open={detailModal.visible}
        onCancel={() => setDetailModal({ visible: false, alert: null })}
        footer={[
          <Button key="close" onClick={() => setDetailModal({ visible: false, alert: null })}>
            关闭
          </Button>,
        ]}
      >
        {detailModal.alert && (
          <div>
            <p>
              <strong>预警级别:</strong>{' '}
              <span className={`alert-badge ${detailModal.alert.level}`}>
                {detailModal.alert.level === 'level1' ? '一级预警' : '二级预警'}
              </span>
            </p>
            <p><strong>预警类型:</strong> {detailModal.alert.type === 'supply_demand' ? '供需比异常' : '电价波动率'}</p>
            <p><strong>区域:</strong> {detailModal.alert.region}</p>
            <p><strong>指标:</strong> {detailModal.alert.metric}</p>
            <p><strong>当前值:</strong> <span className="forecast-deviation-positive">{detailModal.alert.value.toFixed(4)}</span></p>
            <p><strong>阈值:</strong> {detailModal.alert.threshold.toFixed(4)}</p>
            <p><strong>触发时间:</strong> {formatTime(detailModal.alert.timestamp)}</p>
            <p><strong>状态:</strong> {detailModal.alert.status}</p>
            {detailModal.alert.ackBy && (
              <>
                <p><strong>确认人:</strong> {detailModal.alert.ackBy}</p>
                <p><strong>确认时间:</strong> {detailModal.alert.ackTime && formatTime(detailModal.alert.ackTime)}</p>
              </>
            )}
            {detailModal.alert.escalationTime && (
              <p><strong>升级时间:</strong> {formatTime(detailModal.alert.escalationTime)}</p>
            )}
            <div style={{ marginTop: 16, padding: 12, background: '#fffbe6', borderRadius: 4 }}>
              <p style={{ margin: 0 }}><strong>预警说明:</strong></p>
              <p style={{ margin: 0 }}>
                {detailModal.alert.type === 'supply_demand'
                  ? '该区域供需比已连续30分钟低于安全阈值1.05，存在供电缺口风险。请立即检查机组运行状态，必要时启动调峰机组或跨区购电。'
                  : '该区域电价波动率已超过安全阈值15%，市场波动剧烈。请密切关注市场动态，谨慎报价，必要时调整交易策略。'}
              </p>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        title="启动三层审批流程"
        open={approvalModal.visible}
        onCancel={() => {
          setApprovalModal({ visible: false, alert: null });
          form.resetFields();
        }}
        footer={null}
        width={600}
      >
        {approvalModal.alert && (
          <Form form={form} layout="vertical" onFinish={handleCreateApproval}>
            <div style={{ marginBottom: 16, padding: 12, background: '#fff1f0', borderRadius: 4 }}>
              <p style={{ margin: 0, color: '#ff4d4f', fontWeight: 600 }}>
                <span className={`alert-badge ${approvalModal.alert.level}`}>
                  {approvalModal.alert.level === 'level1' ? '一级预警' : '二级预警'}
                </span>
                <span style={{ marginLeft: 8 }}>
                  {approvalModal.alert.region} - {approvalModal.alert.metric}异常
                </span>
              </p>
            </div>

            <Form.Item
              name="type"
              label="调整类型"
              rules={[{ required: true, message: '请选择调整类型' }]}
            >
              <Radio.Group>
                <Radio.Button value="price_strategy">调整报价策略</Radio.Button>
                <Radio.Button value="emergency_purchase">紧急购电</Radio.Button>
              </Radio.Group>
            </Form.Item>

            <Form.Item
              name="description"
              label="情况说明"
              rules={[{ required: true, message: '请输入情况说明' }]}
            >
              <TextArea rows={3} placeholder="请简要描述当前情况及拟采取的措施..." />
            </Form.Item>

            <Form.Item noStyle shouldUpdate={(prev, curr) => prev.type !== curr.type}>
              {({ getFieldValue }) => {
                const type = getFieldValue('type');
                if (type === 'price_strategy') {
                  return (
                    <Form.Item
                      name="priceAdjustment"
                      label="电价调整幅度 (%)"
                      rules={[{ required: true, message: '请输入调整幅度' }]}
                    >
                      <Input type="number" placeholder="请输入正数表示上调，负数表示下调" />
                    </Form.Item>
                  );
                }
                if (type === 'emergency_purchase') {
                  return (
                    <>
                      <Form.Item
                        name="purchaseQuantity"
                        label="购电数量 (MWh)"
                        rules={[{ required: true, message: '请输入购电数量' }]}
                      >
                        <Input type="number" placeholder="请输入购电数量" />
                      </Form.Item>
                      <Form.Item
                        name="targetRegion"
                        label="目标购电区域"
                        rules={[{ required: true, message: '请选择目标区域' }]}
                      >
                        <Select placeholder="请选择从哪个区域购电">
                          {Object.keys(REGION_COLORS)
                            .filter(r => r !== approvalModal.alert?.region)
                            .map(region => (
                              <Option key={region} value={region as Region}>{region}</Option>
                            ))}
                        </Select>
                      </Form.Item>
                    </>
                  );
                }
                return null;
              }}
            </Form.Item>

            <div style={{ marginTop: 16, padding: 12, background: '#f6ffed', borderRadius: 4 }}>
              <p style={{ margin: 0, fontSize: 12, color: '#52c41a' }}>
                <strong>审批流程:</strong> 交易员确认 → 调度副主任批准 → 市场总监备案
              </p>
            </div>

            <Form.Item style={{ marginTop: 24, marginBottom: 0 }}>
              <Space>
                <Button
                  type="primary"
                  htmlType="submit"
                  loading={false}
                >
                  提交审批
                </Button>
                <Button
                  onClick={() => {
                    setApprovalModal({ visible: false, alert: null });
                    form.resetFields();
                  }}
                >
                  取消
                </Button>
              </Space>
            </Form.Item>
          </Form>
        )}
      </Modal>
    </div>
  );
};

export default Alerts;
