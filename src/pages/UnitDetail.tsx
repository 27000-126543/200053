import React, { useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Row,
  Col,
  Card,
  Statistic,
  Table,
  Tag,
  Button,
  Space,
  Descriptions,
  Tabs,
  List,
  Timeline,
} from 'antd';
import {
  ArrowLeftOutlined,
  ThunderboltOutlined,
  PlayCircleOutlined,
  StopOutlined,
  ToolOutlined,
  ClockCircleOutlined,
} from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import {
  useGetUnitQuery,
  useGetHistoricalOutputQuery,
  useGetOperationRecordsQuery,
  useGetMaintenanceQuery,
} from '@/services/api';
import { UNIT_TYPE_COLORS, REGION_COLORS } from '@/utils/constants';
import { formatTime, formatPower, formatRatio } from '@/utils/helpers';
import { UnitOperationRecord, MaintenanceRecord } from '@/types';

const { TabPane } = Tabs;

const UnitDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [days, setDays] = useState<number>(7);

  const { data: unit, isLoading: unitLoading } = useGetUnitQuery(id || '', { skip: !id });
  const { data: historicalOutput, isLoading: outputLoading } = useGetHistoricalOutputQuery(
    { unitId: id, days },
    { skip: !id, pollingInterval: 15000 }
  );
  const { data: operationRecords } = useGetOperationRecordsQuery(
    { unitId: id, limit: 50 },
    { skip: !id }
  );
  const { data: maintenanceRecords } = useGetMaintenanceQuery(
    { unitId: id },
    { skip: !id }
  );

  const outputChartOption = useMemo(() => {
    if (!historicalOutput || historicalOutput.length === 0 || !unit) return {};

    const data = historicalOutput;
    
    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'cross' },
        formatter: (params: any) => {
          const p = params[0];
          return `${p.name}<br/>出力: <b>${p.value} MW</b><br/>负荷率: <b>${((p.value / unit.capacity) * 100).toFixed(1)}%</b>`;
        },
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '3%',
        containLabel: true,
      },
      xAxis: {
        type: 'category',
        data: data.map(d => formatTime(d.timestamp, 'MM-DD HH:mm')),
        axisLabel: { rotate: 45 },
      },
      yAxis: {
        type: 'value',
        name: '出力 (MW)',
        max: unit.capacity * 1.1,
      },
      series: [
        {
          type: 'line',
          data: data.map(d => d.power),
          smooth: true,
          lineStyle: { color: '#1890ff', width: 2 },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0, y: 0, x2: 0, y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(24, 144, 255, 0.4)' },
                { offset: 1, color: 'rgba(24, 144, 255, 0.05)' },
              ],
            },
          },
          markLine: {
            silent: true,
            data: [
              { yAxis: unit.capacity, lineStyle: { color: '#ff4d4f', type: 'dashed' }, name: '额定容量' },
              { yAxis: unit.capacity * 0.5, lineStyle: { color: '#faad14', type: 'dashed' }, name: '50%出力' },
            ],
          },
        },
      ],
    };
  }, [historicalOutput, unit]);

  const stats = useMemo(() => {
    if (!historicalOutput || historicalOutput.length === 0 || !unit) {
      return { avgOutput: 0, maxOutput: 0, minOutput: 0, avgLoadRate: 0, totalGeneration: 0 };
    }

    const powers = historicalOutput.map(d => d.power);
    const avgOutput = powers.reduce((a, b) => a + b, 0) / powers.length;
    const maxOutput = Math.max(...powers);
    const minOutput = Math.min(...powers);
    const avgLoadRate = (avgOutput / unit.capacity) * 100;
    const totalGeneration = powers.reduce((a, b) => a + b, 0) * 0.25;

    return { avgOutput, maxOutput, minOutput, avgLoadRate, totalGeneration };
  }, [historicalOutput, unit]);

  const operationColumns = [
    {
      title: '时间',
      dataIndex: 'timestamp',
      key: 'timestamp',
      render: (t: number) => formatTime(t),
    },
    {
      title: '操作类型',
      dataIndex: 'type',
      key: 'type',
      render: (type: string) => (
        <Tag color={type === 'start' ? 'success' : 'default'}>
          {type === 'start' ? <PlayCircleOutlined /> : <StopOutlined />}
          {type === 'start' ? '启动' : '停运'}
        </Tag>
      ),
    },
    {
      title: '原因',
      dataIndex: 'reason',
      key: 'reason',
    },
    {
      title: '操作人',
      dataIndex: 'operator',
      key: 'operator',
    },
  ];

  const maintenanceTimeline = useMemo(() => {
    if (!maintenanceRecords) return [];

    return maintenanceRecords
      .sort((a, b) => b.startTime - a.startTime)
      .map((record: MaintenanceRecord, index: number) => ({
        color: record.status === 'completed' ? 'green' :
               record.status === 'in_progress' ? 'blue' : 'gray',
        children: (
          <div>
            <div style={{ fontWeight: 600 }}>
              {record.type === 'planned' ? '计划检修' : '非计划检修'}
              <Tag
                style={{ marginLeft: 8 }}
                color={
                  record.status === 'completed' ? 'success' :
                  record.status === 'in_progress' ? 'processing' : 'default'
                }
              >
                {record.status === 'completed' ? '已完成' :
                 record.status === 'in_progress' ? '进行中' : '计划中'}
              </Tag>
            </div>
            <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.65)', marginTop: 4 }}>
              <ClockCircleOutlined style={{ marginRight: 4 }} />
              {formatTime(record.startTime, 'YYYY-MM-DD')} ~ {formatTime(record.endTime, 'YYYY-MM-DD')}
            </div>
            <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.65)', marginTop: 4 }}>
              {record.description}
            </div>
          </div>
        ),
      }));
  }, [maintenanceRecords]);

  if (unitLoading) {
    return (
      <div className="loading-spinner">
        <p>加载机组信息...</p>
      </div>
    );
  }

  if (!unit) {
    return (
      <div className="loading-spinner">
        <p>未找到该机组信息</p>
        <Button onClick={() => navigate(-1)}>返回</Button>
      </div>
    );
  }

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)}>
          返回列表
        </Button>
      </div>

      <Card style={{ marginBottom: 24 }}>
        <Descriptions title={unit.name} bordered column={3}>
          <Descriptions.Item label="机组编号">{unit.id}</Descriptions.Item>
          <Descriptions.Item label="所属区域">
            <span
              className="region-tag"
              style={{ background: REGION_COLORS[unit.region as keyof typeof REGION_COLORS] }}
            >
              {unit.region}
            </span>
          </Descriptions.Item>
          <Descriptions.Item label="所属电厂">{unit.plantName}</Descriptions.Item>
          <Descriptions.Item label="机组类型">
            <span
              className="region-tag"
              style={{ background: UNIT_TYPE_COLORS[unit.type as keyof typeof UNIT_TYPE_COLORS] }}
            >
              {unit.type}
            </span>
          </Descriptions.Item>
          <Descriptions.Item label="装机容量">{unit.capacity} MW</Descriptions.Item>
          <Descriptions.Item label="运行状态">
            <Tag
              color={
                unit.status === 'running' ? 'success' :
                unit.status === 'maintenance' ? 'warning' : 'default'
              }
            >
              {unit.status === 'running' ? '运行中' :
               unit.status === 'maintenance' ? '检修中' : '停运'}
            </Tag>
          </Descriptions.Item>
          <Descriptions.Item label="当前出力">{unit.currentPower.toFixed(2)} MW</Descriptions.Item>
          <Descriptions.Item label="负荷率">{((unit.currentPower / unit.capacity) * 100).toFixed(1)}%</Descriptions.Item>
          <Descriptions.Item label="效率">{(unit.efficiency * 100).toFixed(1)}%</Descriptions.Item>
        </Descriptions>
      </Card>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="平均出力"
              value={stats.avgOutput}
              precision={2}
              suffix="MW"
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="最大出力"
              value={stats.maxOutput}
              precision={2}
              suffix="MW"
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="平均负荷率"
              value={stats.avgLoadRate}
              precision={1}
              suffix="%"
              valueStyle={{
                color: stats.avgLoadRate > 85 ? '#ff4d4f' : stats.avgLoadRate > 70 ? '#52c41a' : '#faad14',
              }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title={`${days}天发电量`}
              value={stats.totalGeneration}
              precision={0}
              suffix="MWh"
              valueStyle={{ color: '#722ed1' }}
            />
          </Card>
        </Col>
      </Row>

      <Tabs defaultActiveKey="output">
        <TabPane tab={<span><ThunderboltOutlined /> 出力曲线</span>} key="output">
          <div className="panel-card">
            <div className="panel-card-header">
              <span className="panel-card-title">近{days}天机组出力曲线</span>
              <Space>
                <Space.Compact>
                  {[1, 3, 7, 30].map(d => (
                    <Button
                      key={d}
                      type={days === d ? 'primary' : 'default'}
                      onClick={() => setDays(d)}
                    >
                      {d}天
                    </Button>
                  ))}
                </Space.Compact>
              </Space>
            </div>
            <div className="panel-card-body">
              <div className="chart-container-large">
                <ReactECharts option={outputChartOption} style={{ height: '100%' }} />
              </div>
            </div>
          </div>
        </TabPane>

        <TabPane tab={<span><PlayCircleOutlined /> 启停记录</span>} key="operations">
          <div className="panel-card">
            <div className="panel-card-header">
              <span className="panel-card-title">机组启停记录</span>
            </div>
            <div className="panel-card-body">
              <Table
                size="small"
                dataSource={operationRecords}
                rowKey="timestamp"
                columns={operationColumns}
                pagination={{ pageSize: 10 }}
              />
            </div>
          </div>
        </TabPane>

        <TabPane tab={<span><ToolOutlined /> 检修时间线</span>} key="maintenance">
          <div className="panel-card">
            <div className="panel-card-header">
              <span className="panel-card-title">检修计划与记录</span>
            </div>
            <div className="panel-card-body">
              {maintenanceTimeline.length > 0 ? (
                <Timeline items={maintenanceTimeline} />
              ) : (
                <div style={{ textAlign: 'center', padding: 40, color: 'rgba(0,0,0,0.45)' }}>
                  <ToolOutlined style={{ fontSize: 48, marginBottom: 16 }} />
                  <p>暂无检修记录</p>
                </div>
              )}
            </div>
          </div>
        </TabPane>
      </Tabs>
    </div>
  );
};

export default UnitDetail;
