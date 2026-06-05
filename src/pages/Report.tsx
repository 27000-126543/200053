import React, { useState, useMemo } from 'react';
import {
  Row,
  Col,
  Select,
  Button,
  Card,
  Table,
  Tag,
  Statistic,
  Space,
  Descriptions,
  Progress,
  Alert,
} from 'antd';
import {
  DownloadOutlined,
  ArrowUpOutlined,
  ArrowDownOutlined,
  FileTextOutlined,
  ThunderboltOutlined,
  DollarOutlined,
  BarChartOutlined,
} from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import { useSelector } from 'react-redux';
import { selectSelectedRegion, selectUser } from '@/store';
import { useDispatch } from 'react-redux';
import { setSelectedRegion } from '@/store';
import { useGetWeeklyReportQuery } from '@/services/api';
import { REGION_COLORS, UNIT_TYPE_COLORS } from '@/utils/constants';
import { formatTime, formatPower, formatPrice, formatRatio } from '@/utils/helpers';
import { Region } from '@/types';

const { Option } = Select;

const Report: React.FC = () => {
  const dispatch = useDispatch();
  const selectedRegion = useSelector(selectSelectedRegion);
  const user = useSelector(selectUser);
  const [reportRegion, setReportRegion] = useState<string>(selectedRegion);

  const { data: report, isLoading, refetch } = useGetWeeklyReportQuery(
    { region: reportRegion !== 'all' ? reportRegion : undefined },
    { pollingInterval: 60000 }
  );

  const accessibleRegions = useMemo(() => {
    if (!user) return ['all', '华北', '华东', '华中', '华南', '西北', '西南', '东北'] as (Region | 'all')[];
    if (user.permissionLevel === 'group') return ['all', '华北', '华东', '华中', '华南', '西北', '西南', '东北'] as (Region | 'all')[];
    return user.regions as Region[];
  }, [user]);

  const priceTrendOption = useMemo(() => {
    if (!report) return {};

    return {
      tooltip: {
        trigger: 'axis',
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '3%',
        containLabel: true,
      },
      xAxis: {
        type: 'category',
        data: report.priceTrend.map(p => p.date),
      },
      yAxis: {
        type: 'value',
        name: '平均电价 (¥/MWh)',
        min: 250,
        max: 450,
      },
      series: [
        {
          type: 'line',
          data: report.priceTrend.map(p => p.avgPrice),
          smooth: true,
          lineStyle: { color: '#1890ff', width: 3 },
          itemStyle: { color: '#1890ff' },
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
            data: [{ type: 'average', name: '周平均' }],
          },
        },
      ],
    };
  }, [report]);

  const supplyDemandOption = useMemo(() => {
    if (!report) return {};

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
      },
      legend: {
        data: ['平均供需比', '峰值供需比', '谷值供需比'],
        top: 0,
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '3%',
        containLabel: true,
      },
      xAxis: {
        type: 'category',
        data: report.supplyDemandStats.map(s => s.region),
      },
      yAxis: {
        type: 'value',
        name: '供需比',
        min: 0.9,
        max: 1.3,
      },
      series: [
        {
          name: '平均供需比',
          type: 'bar',
          data: report.supplyDemandStats.map(s => s.avgRatio),
          itemStyle: { color: '#1890ff' },
        },
        {
          name: '峰值供需比',
          type: 'bar',
          data: report.supplyDemandStats.map(s => s.peakRatio),
          itemStyle: { color: '#52c41a' },
        },
        {
          name: '谷值供需比',
          type: 'bar',
          data: report.supplyDemandStats.map(s => s.valleyRatio),
          itemStyle: { color: '#faad14' },
        },
      ],
    };
  }, [report]);

  const utilizationOption = useMemo(() => {
    if (!report) return {};

    const top10 = report.unitUtilization.slice(0, 10);
    
    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '3%',
        containLabel: true,
      },
      xAxis: {
        type: 'value',
        name: '利用小时数 (h)',
      },
      yAxis: {
        type: 'category',
        data: top10.map(u => u.unitName),
      },
      series: [
        {
          type: 'bar',
          data: top10.map(u => ({
            value: u.hours,
            itemStyle: {
              color: UNIT_TYPE_COLORS[(u as any).type as keyof typeof UNIT_TYPE_COLORS] || '#1890ff',
            },
          })),
          label: {
            show: true,
            position: 'right',
            formatter: '{c} h',
          },
        },
      ],
    };
  }, [report]);

  const utilizationColumns = [
    {
      title: '排名',
      dataIndex: 'index',
      key: 'index',
      width: 60,
      render: (_: any, __: any, index: number) => (
        <Tag color={index < 3 ? '#faad14' : '#1890ff'}>{index + 1}</Tag>
      ),
    },
    {
      title: '机组名称',
      dataIndex: 'unitName',
      key: 'unitName',
    },
    {
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      render: (type: string) => (
        <span
          className="region-tag"
          style={{ background: UNIT_TYPE_COLORS[type as keyof typeof UNIT_TYPE_COLORS] }}
        >
          {type}
        </span>
      ),
    },
    {
      title: '装机容量 (MW)',
      dataIndex: 'capacity',
      key: 'capacity',
      sorter: (a: any, b: any) => a.capacity - b.capacity,
    },
    {
      title: '利用小时数 (h)',
      dataIndex: 'hours',
      key: 'hours',
      sorter: (a: any, b: any) => a.hours - b.hours,
      render: (hours: number) => (
        <span style={{ fontWeight: 600 }}>{hours.toFixed(1)}</span>
      ),
    },
    {
      title: '利用率',
      dataIndex: 'utilization',
      key: 'utilization',
      render: (_: any, record: any) => {
        const utilization = (record.hours / (24 * 7)) * 100;
        return (
          <Progress
            percent={Math.min(100, utilization)}
            size="small"
            status={utilization > 85 ? 'exception' : utilization > 70 ? 'normal' : 'active'}
            format={(v) => `${v?.toFixed(1)}%`}
          />
        );
      },
    },
  ];

  const handleExport = () => {
    if (!report) return;
    
    let content = `# 全国电力现货市场运营周报\n\n`;
    content += `**报告周期**: ${formatTime(report.weekStart)} - ${formatTime(report.weekEnd)}\n\n`;
    content += `**统计范围**: ${report.region === 'all' ? '全国' : report.region}\n\n`;
    
    content += `## 核心指标\n\n`;
    content += `- **系统备用率**: ${report.reserveRate}%\n`;
    content += `- **周均价变化**: ${report.comparisonWithLastWeek.priceChange > 0 ? '+' : ''}${report.comparisonWithLastWeek.priceChange.toFixed(2)}%\n`;
    content += `- **机组利用率变化**: ${report.comparisonWithLastWeek.utilizationChange > 0 ? '+' : ''}${report.comparisonWithLastWeek.utilizationChange.toFixed(2)}%\n`;
    content += `- **备用率变化**: ${report.comparisonWithLastWeek.reserveChange > 0 ? '+' : ''}${report.comparisonWithLastWeek.reserveChange.toFixed(2)}%\n\n`;
    
    content += `## 策略建议\n\n`;
    content += `### 报价策略\n${report.recommendations.priceStrategy}\n\n`;
    content += `### 检修排期\n${report.recommendations.maintenanceSchedule}\n\n`;
    
    const blob = new Blob([content], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `运营周报_${report.region}_${formatTime(report.weekStart, 'YYYYMMDD')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return (
      <div className="loading-spinner">
        <p>正在生成报告...</p>
      </div>
    );
  }

  return (
    <div>
      <div className="filter-bar">
        <Select
          style={{ width: 160 }}
          value={reportRegion}
          onChange={(value) => setReportRegion(value)}
        >
          {accessibleRegions.map(region => (
            <Option key={region} value={region}>
              {region === 'all' ? '全国' : region}
            </Option>
          ))}
        </Select>
        <Space>
          <Button onClick={() => refetch()}>刷新报告</Button>
          <Button icon={<DownloadOutlined />} onClick={handleExport}>
            导出报告
          </Button>
        </Space>
      </div>

      {report && (
        <>
          <Alert
            message={
              <span>
                <FileTextOutlined style={{ marginRight: 8 }} />
                {report.region === 'all' ? '全国' : report.region}电力市场运营周报
                <span style={{ marginLeft: 16, fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>
                  {formatTime(report.weekStart, 'YYYY-MM-DD')} ~ {formatTime(report.weekEnd, 'YYYY-MM-DD')}
                </span>
              </span>
            }
            type="info"
            showIcon
            style={{ marginBottom: 24 }}
          />

          <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
            <Col xs={12} sm={6}>
              <Card>
                <Statistic
                  title="系统备用率"
                  value={report.reserveRate}
                  suffix="%"
                  prefix={<BarChartOutlined />}
                  valueStyle={{ color: report.reserveRate < 15 ? '#ff4d4f' : '#52c41a' }}
                />
                <div style={{ marginTop: 8, fontSize: 12 }}>
                  {report.comparisonWithLastWeek.reserveChange !== 0 && (
                    <span className={report.comparisonWithLastWeek.reserveChange > 0 ? 'trend-up' : 'trend-down'}>
                      {report.comparisonWithLastWeek.reserveChange > 0 ? <ArrowUpOutlined /> : <ArrowDownOutlined />}
                      {Math.abs(report.comparisonWithLastWeek.reserveChange).toFixed(2)}% 较上周
                    </span>
                  )}
                </div>
              </Card>
            </Col>
            <Col xs={12} sm={6}>
              <Card>
                <Statistic
                  title="周均价变化"
                  value={report.comparisonWithLastWeek.priceChange}
                  precision={2}
                  suffix="%"
                  prefix={<DollarOutlined />}
                  valueStyle={{ color: report.comparisonWithLastWeek.priceChange > 0 ? '#ff4d4f' : '#52c41a' }}
                />
                <div style={{ marginTop: 8, fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>
                  较上周
                </div>
              </Card>
            </Col>
            <Col xs={12} sm={6}>
              <Card>
                <Statistic
                  title="利用率变化"
                  value={report.comparisonWithLastWeek.utilizationChange}
                  precision={2}
                  suffix="%"
                  prefix={<ThunderboltOutlined />}
                  valueStyle={{ color: report.comparisonWithLastWeek.utilizationChange > 0 ? '#52c41a' : '#ff4d4f' }}
                />
                <div style={{ marginTop: 8, fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>
                  较上周
                </div>
              </Card>
            </Col>
            <Col xs={12} sm={6}>
              <Card>
                <Statistic
                  title="参与机组数"
                  value={report.unitUtilization.length}
                  prefix={<FileTextOutlined />}
                  valueStyle={{ color: '#1890ff' }}
                />
                <div style={{ marginTop: 8, fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>
                  本周统计
                </div>
              </Card>
            </Col>
          </Row>

          <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
            <Col xs={24} lg={12}>
              <div className="panel-card">
                <div className="panel-card-header">
                  <span className="panel-card-title">电价走势</span>
                </div>
                <div className="panel-card-body">
                  <div className="chart-container">
                    <ReactECharts option={priceTrendOption} style={{ height: '100%' }} />
                  </div>
                </div>
              </div>
            </Col>
            <Col xs={24} lg={12}>
              <div className="panel-card">
                <div className="panel-card-header">
                  <span className="panel-card-title">各区域供需平衡统计</span>
                </div>
                <div className="panel-card-body">
                  <div className="chart-container">
                    <ReactECharts option={supplyDemandOption} style={{ height: '100%' }} />
                  </div>
                </div>
              </div>
            </Col>
          </Row>

          <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
            <Col xs={24} lg={10}>
              <div className="panel-card">
                <div className="panel-card-header">
                  <span className="panel-card-title">机组利用小时数 TOP10</span>
                </div>
                <div className="panel-card-body">
                  <div className="chart-container">
                    <ReactECharts option={utilizationOption} style={{ height: '100%' }} />
                  </div>
                </div>
              </div>
            </Col>
            <Col xs={24} lg={14}>
              <div className="panel-card">
                <div className="panel-card-header">
                  <span className="panel-card-title">策略建议</span>
                </div>
                <div className="panel-card-body">
                  <Descriptions column={1} bordered size="small">
                    <Descriptions.Item label="报价策略建议">
                      {report.recommendations.priceStrategy}
                    </Descriptions.Item>
                    <Descriptions.Item label="检修排期优化">
                      {report.recommendations.maintenanceSchedule}
                    </Descriptions.Item>
                  </Descriptions>
                </div>
              </div>
            </Col>
          </Row>

          <div className="panel-card">
            <div className="panel-card-header">
              <span className="panel-card-title">机组利用小时数详情</span>
            </div>
            <div className="panel-card-body">
              <Table
                size="small"
                dataSource={report.unitUtilization.map((item, index) => ({ ...item, index }))}
                rowKey="unitId"
                columns={utilizationColumns}
                pagination={{ pageSize: 10 }}
              />
            </div>
          </div>

          <div className="panel-card" style={{ marginTop: 24 }}>
            <div className="panel-card-header">
              <span className="panel-card-title">各区域供需详情</span>
            </div>
            <div className="panel-card-body">
              <Table
                size="small"
                dataSource={report.supplyDemandStats}
                rowKey="region"
                columns={[
                  {
                    title: '区域',
                    dataIndex: 'region',
                    key: 'region',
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
                    title: '平均供需比',
                    dataIndex: 'avgRatio',
                    key: 'avgRatio',
                    render: (v: number) => formatRatio(v),
                    sorter: (a: any, b: any) => a.avgRatio - b.avgRatio,
                  },
                  {
                    title: '峰值供需比',
                    dataIndex: 'peakRatio',
                    key: 'peakRatio',
                    render: (v: number) => formatRatio(v),
                    sorter: (a: any, b: any) => a.peakRatio - b.peakRatio,
                  },
                  {
                    title: '谷值供需比',
                    dataIndex: 'valleyRatio',
                    key: 'valleyRatio',
                    render: (v: number) => (
                      <span className={v < 1.05 ? 'forecast-deviation-positive' : ''}>
                        {formatRatio(v)}
                      </span>
                    ),
                    sorter: (a: any, b: any) => a.valleyRatio - b.valleyRatio,
                  },
                  {
                    title: '供需状态',
                    key: 'status',
                    render: (_: any, record: any) => {
                      if (record.valleyRatio < 1.05) {
                        return <Tag color="red">供需紧张</Tag>;
                      } else if (record.avgRatio < 1.1) {
                        return <Tag color="orange">供需偏紧</Tag>;
                      } else if (record.avgRatio > 1.25) {
                        return <Tag color="blue">供过于求</Tag>;
                      }
                      return <Tag color="green">供需平衡</Tag>;
                    },
                  },
                ]}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default Report;
