import React, { useState, useMemo } from 'react';
import {
  Row,
  Col,
  Select,
  Button,
  Upload,
  Table,
  Card,
  Tag,
  Statistic,
  Space,
  message,
  Progress,
  List,
  Alert as AntAlert,
} from 'antd';
import {
  CloudUploadOutlined,
  ThunderboltOutlined,
  ArrowUpOutlined,
  ArrowDownOutlined,
  WarningOutlined,
  CheckCircleOutlined,
} from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import * as XLSX from 'xlsx';
import { useSelector } from 'react-redux';
import { selectSelectedRegion, selectUser } from '@/store';
import { useDispatch } from 'react-redux';
import { setSelectedRegion } from '@/store';
import {
  useGetLoadForecastQuery,
  useGetGenerationForecastQuery,
  useGetWeatherQuery,
  useUploadWeatherMutation,
  useGetRecommendationsQuery,
  useGetForecastR2Query,
} from '@/services/api';
import { REGION_COLORS, THRESHOLDS } from '@/utils/constants';
import { formatTime, formatPower, formatPrice } from '@/utils/helpers';
import { Region } from '@/types';

const { Option } = Select;

const Forecast: React.FC = () => {
  const dispatch = useDispatch();
  const selectedRegion = useSelector(selectSelectedRegion);
  const user = useSelector(selectUser);
  const [forecastRegion, setForecastRegion] = useState<Region>(
    selectedRegion !== 'all' ? selectedRegion : '华北'
  );

  const { data: loadForecast, refetch: refetchLoad } = useGetLoadForecastQuery(
    { region: forecastRegion, hours: 72 },
    { pollingInterval: 30000 }
  );
  const { data: generationForecast, refetch: refetchGen } = useGetGenerationForecastQuery(
    { region: forecastRegion, hours: 72 },
    { pollingInterval: 30000 }
  );
  const { data: weatherData } = useGetWeatherQuery({ region: forecastRegion, limit: 24 });
  const { data: recommendations, refetch: refetchRec } = useGetRecommendationsQuery(
    { region: forecastRegion }
  );
  const [uploadWeather] = useUploadWeatherMutation();
  const { data: forecastR2 } = useGetForecastR2Query();

  const accessibleRegions = useMemo(() => {
    if (!user) return ['华北', '华东', '华中', '华南', '西北', '西南', '东北'] as Region[];
    if (user.permissionLevel === 'group') return ['华北', '华东', '华中', '华南', '西北', '西南', '东北'] as Region[];
    return user.regions as Region[];
  }, [user]);

  const forecastChartOption = useMemo(() => {
    if (!loadForecast || !generationForecast) return {};

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'cross' },
      },
      legend: {
        data: ['预测负荷', '预测发电', '实际负荷'],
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
        boundaryGap: false,
        data: loadForecast.map(f => formatTime(f.timestamp, 'MM-DD HH:mm')),
        axisLabel: { rotate: 45 },
      },
      yAxis: {
        type: 'value',
        name: '功率 (MW)',
      },
      series: [
        {
          name: '预测负荷',
          type: 'line',
          data: loadForecast.map(f => f.forecastLoad),
          smooth: true,
          lineStyle: { color: '#1890ff', width: 2 },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0, y: 0, x2: 0, y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(24, 144, 255, 0.3)' },
                { offset: 1, color: 'rgba(24, 144, 255, 0.05)' },
              ],
            },
          },
        },
        {
          name: '预测发电',
          type: 'line',
          data: generationForecast.map(f => f.forecastGeneration),
          smooth: true,
          lineStyle: { color: '#52c41a', width: 2 },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0, y: 0, x2: 0, y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(82, 196, 26, 0.3)' },
                { offset: 1, color: 'rgba(82, 196, 26, 0.05)' },
              ],
            },
          },
        },
        {
          name: '实际负荷',
          type: 'line',
          data: loadForecast.map(f => f.actualLoad || null),
          smooth: true,
          lineStyle: { color: '#722ed1', width: 2, type: 'dashed' },
        },
      ],
    };
  }, [loadForecast, generationForecast]);

  const deviationChartOption = useMemo(() => {
    if (!loadForecast) return {};

    const data = loadForecast.filter(f => f.deviation !== undefined);
    
    return {
      tooltip: {
        trigger: 'axis',
        formatter: (params: any) => {
          const p = params[0];
          const deviation = p.value;
          return `
            ${p.name}<br/>
            偏差: <b style="color: ${deviation > 0 ? '#ff4d4f' : '#1890ff'}">${(deviation * 100).toFixed(2)}%</b>
          `;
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
        data: data.map(f => formatTime(f.timestamp, 'MM-DD HH:mm')),
        axisLabel: { rotate: 45 },
      },
      yAxis: {
        type: 'value',
        name: '偏差 (%)',
        axisLabel: {
          formatter: (value: number) => `${(value * 100).toFixed(0)}%`,
        },
      },
      visualMap: {
        show: false,
        pieces: [
          { gt: THRESHOLDS.FORECAST_DEVIATION_MAX, color: '#ff4d4f' },
          { lt: -THRESHOLDS.FORECAST_DEVIATION_MAX, color: '#ff4d4f' },
          { gt: -THRESHOLDS.FORECAST_DEVIATION_MAX, lte: THRESHOLDS.FORECAST_DEVIATION_MAX, color: '#52c41a' },
        ],
      },
      series: [
        {
          type: 'bar',
          data: data.map(f => f.deviation),
          markLine: {
            silent: true,
            data: [
              { yAxis: THRESHOLDS.FORECAST_DEVIATION_MAX, lineStyle: { color: '#ff4d4f', type: 'dashed' } },
              { yAxis: -THRESHOLDS.FORECAST_DEVIATION_MAX, lineStyle: { color: '#ff4d4f', type: 'dashed' } },
            ],
          },
        },
      ],
    };
  }, [loadForecast]);

  const weatherChartOption = useMemo(() => {
    if (!weatherData || weatherData.length === 0) return {};

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'cross' },
      },
      legend: {
        data: ['温度', '风速', '光照强度'],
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
        data: weatherData.map(w => formatTime(w.timestamp, 'HH:mm')),
      },
      yAxis: [
        {
          type: 'value',
          name: '温度 (°C)',
          position: 'left',
        },
        {
          type: 'value',
          name: '风速 (m/s)',
          position: 'right',
        },
      ],
      series: [
        {
          name: '温度',
          type: 'line',
          data: weatherData.map(w => w.temperature),
          smooth: true,
          lineStyle: { color: '#ff4d4f' },
        },
        {
          name: '风速',
          type: 'line',
          yAxisIndex: 1,
          data: weatherData.map(w => w.windSpeed),
          smooth: true,
          lineStyle: { color: '#1890ff' },
        },
        {
          name: '光照强度',
          type: 'line',
          yAxisIndex: 1,
          data: weatherData.map(w => w.solarRadiation / 100),
          smooth: true,
          lineStyle: { color: '#faad14' },
        },
      ],
    };
  }, [weatherData]);

  const handleFileUpload = async (file: File) => {
    try {
      const formData = new FormData();
      formData.append('file', file);
      
      const reader = new FileReader();
      reader.onload = async (e) => {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
        const jsonData = XLSX.utils.sheet_to_json(firstSheet);
        
        console.log('解析的气象数据:', jsonData);
        
        await uploadWeather(formData).unwrap();
        message.success('气象数据上传成功，已更新预测模型');
        refetchLoad();
        refetchGen();
        refetchRec();
      };
      reader.readAsArrayBuffer(file);
      
      return false;
    } catch (e) {
      message.error('文件上传失败');
      return false;
    }
  };

  const forecastStats = useMemo(() => {
    if (!loadForecast) return { avgDeviation: 0, maxDeviation: 0, overThreshold: 0, totalPoints: 0 };
    
    const withDeviation = loadForecast.filter(f => f.deviation !== undefined);
    const deviations = withDeviation.map(f => Math.abs(f.deviation || 0));
    const overThreshold = withDeviation.filter(f => Math.abs(f.deviation || 0) > THRESHOLDS.FORECAST_DEVIATION_MAX).length;
    
    return {
      avgDeviation: deviations.length > 0 ? deviations.reduce((a, b) => a + b, 0) / deviations.length : 0,
      maxDeviation: deviations.length > 0 ? Math.max(...deviations) : 0,
      overThreshold,
      totalPoints: withDeviation.length,
    };
  }, [loadForecast]);

  const loadForecastColumns = [
    {
      title: '时间',
      dataIndex: 'timestamp',
      key: 'timestamp',
      render: (t: number) => formatTime(t, 'MM-DD HH:mm'),
    },
    {
      title: '预测负荷 (MW)',
      dataIndex: 'forecastLoad',
      key: 'forecastLoad',
      render: (v: number) => v.toLocaleString(),
    },
    {
      title: '实际负荷 (MW)',
      dataIndex: 'actualLoad',
      key: 'actualLoad',
      render: (v: number) => v ? v.toLocaleString() : '-',
    },
    {
      title: '偏差',
      dataIndex: 'deviation',
      key: 'deviation',
      render: (v: number) => {
        if (v === undefined) return '-';
        const isOver = Math.abs(v) > THRESHOLDS.FORECAST_DEVIATION_MAX;
        return (
          <span className={v > 0 ? 'forecast-deviation-positive' : 'forecast-deviation-negative'}>
            {isOver && <WarningOutlined style={{ marginRight: 4 }} />}
            {(v * 100).toFixed(2)}%
          </span>
        );
      },
    },
  ];

  return (
    <div>
      <div className="filter-bar">
        <Select
          style={{ width: 160 }}
          value={forecastRegion}
          onChange={(value) => setForecastRegion(value)}
        >
          {accessibleRegions.map(region => (
            <Option key={region} value={region}>
              {region}
            </Option>
          ))}
        </Select>
        <Upload
          accept=".xlsx,.xls"
          beforeUpload={handleFileUpload}
          showUploadList={false}
        >
          <Button icon={<CloudUploadOutlined />}>
            上传气象预报Excel
          </Button>
        </Upload>
        <Space>
          <Button onClick={() => { refetchLoad(); refetchGen(); refetchRec(); }}>
            刷新预测
          </Button>
        </Space>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="平均预测偏差"
              value={forecastStats.avgDeviation * 100}
              precision={2}
              suffix="%"
              valueStyle={{
                color: forecastStats.avgDeviation > THRESHOLDS.FORECAST_DEVIATION_MAX ? '#ff4d4f' : '#52c41a',
              }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="最大偏差"
              value={forecastStats.maxDeviation * 100}
              precision={2}
              suffix="%"
              valueStyle={{ color: '#faad14' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="超阈值次数"
              value={forecastStats.overThreshold}
              suffix={`/ ${forecastStats.totalPoints}`}
              valueStyle={{ color: forecastStats.overThreshold > 0 ? '#ff4d4f' : '#52c41a' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card>
            <Statistic
              title="预测准确率"
              value={Math.max(0, 100 - forecastStats.avgDeviation * 100)}
              precision={1}
              suffix="%"
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
      </Row>

      {forecastR2 && forecastR2[forecastRegion] && (
        <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
          <Col span={24}>
            <Card size="small" title={<span>线性回归模型质量 (R²) — {forecastRegion}</span>}>
              <Row gutter={16}>
                <Col span={12}>
                  <Statistic
                    title="负荷预测 R²"
                    value={forecastR2[forecastRegion].load}
                    precision={4}
                    valueStyle={{
                      color: forecastR2[forecastRegion].load > 0.8 ? '#52c41a' :
                             forecastR2[forecastRegion].load > 0.5 ? '#faad14' : '#ff4d4f',
                    }}
                    suffix={forecastR2[forecastRegion].load > 0.8 ? '(优)' :
                            forecastR2[forecastRegion].load > 0.5 ? '(良)' : '(差)'}
                  />
                  <Progress
                    percent={Math.min(forecastR2[forecastRegion].load * 100, 100)}
                    strokeColor={forecastR2[forecastRegion].load > 0.8 ? '#52c41a' :
                                 forecastR2[forecastRegion].load > 0.5 ? '#faad14' : '#ff4d4f'}
                    size="small"
                    style={{ marginTop: 8 }}
                  />
                </Col>
                <Col span={12}>
                  <Statistic
                    title="发电预测 R²"
                    value={forecastR2[forecastRegion].generation}
                    precision={4}
                    valueStyle={{
                      color: forecastR2[forecastRegion].generation > 0.8 ? '#52c41a' :
                             forecastR2[forecastRegion].generation > 0.5 ? '#faad14' : '#ff4d4f',
                    }}
                    suffix={forecastR2[forecastRegion].generation > 0.8 ? '(优)' :
                            forecastR2[forecastRegion].generation > 0.5 ? '(良)' : '(差)'}
                  />
                  <Progress
                    percent={Math.min(forecastR2[forecastRegion].generation * 100, 100)}
                    strokeColor={forecastR2[forecastRegion].generation > 0.8 ? '#52c41a' :
                                 forecastR2[forecastRegion].generation > 0.5 ? '#faad14' : '#ff4d4f'}
                    size="small"
                    style={{ marginTop: 8 }}
                  />
                </Col>
              </Row>
              <div style={{ marginTop: 12, fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>
                R² 越接近1模型拟合越好。R² &gt; 0.8 为优，0.5-0.8 为良，&lt; 0.5 为差。上传更多气象数据可提升模型质量。
              </div>
            </Card>
          </Col>
        </Row>
      )}

      {forecastStats.overThreshold > 0 && (
        <AntAlert
          message={`检测到 ${forecastStats.overThreshold} 个时间点预测偏差超过 ${THRESHOLDS.FORECAST_DEVIATION_MAX * 100}%`}
          description="系统已自动生成调峰机组或跨区购电建议，请查看下方推荐列表"
          type="warning"
          showIcon
          style={{ marginBottom: 24 }}
        />
      )}

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} lg={16}>
          <div className="panel-card">
            <div className="panel-card-header">
              <span className="panel-card-title">{forecastRegion} - 未来72小时负荷与发电预测</span>
            </div>
            <div className="panel-card-body">
              <div className="chart-container-large">
                <ReactECharts option={forecastChartOption} style={{ height: '100%' }} />
              </div>
            </div>
          </div>
        </Col>
        <Col xs={24} lg={8}>
          <div className="panel-card">
            <div className="panel-card-header">
              <span className="panel-card-title">智能推荐</span>
            </div>
            <div className="panel-card-body">
              {recommendations && recommendations.length > 0 ? (
                <List
                  size="small"
                  dataSource={recommendations.slice(0, 5)}
                  renderItem={(item) => (
                    <div className={`recommendation-card ${item.priority}`}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <div>
                          <Tag color={item.type === 'peak_shaving' ? 'orange' : 'blue'}>
                            {item.type === 'peak_shaving' ? '调峰建议' : '跨区购电'}
                          </Tag>
                          <span style={{ marginLeft: 8, color: 'rgba(0,0,0,0.45)', fontSize: 12 }}>
                            {formatTime(item.timestamp, 'MM-DD HH:mm')}
                          </span>
                        </div>
                        <Tag color={item.priority === 'high' ? 'red' : item.priority === 'medium' ? 'orange' : 'green'}>
                          {item.priority === 'high' ? '高优先级' : item.priority === 'medium' ? '中优先级' : '低优先级'}
                        </Tag>
                      </div>
                      <p style={{ margin: '8px 0' }}>{item.description}</p>
                      {item.quantity && (
                        <p style={{ margin: 0, fontSize: 12, color: 'rgba(0,0,0,0.65)' }}>
                          {item.type === 'peak_shaving' ? '建议调峰容量: ' : '建议购电数量: '}
                          <b>{formatPower(item.quantity)}</b>
                          {item.estimatedCost && (
                            <span style={{ marginLeft: 16 }}>
                              预估费用: <b>{formatPrice(item.estimatedCost)}</b>
                            </span>
                          )}
                        </p>
                      )}
                      {item.targetRegion && (
                        <p style={{ margin: 0, fontSize: 12, color: 'rgba(0,0,0,0.65)' }}>
                          目标区域: <span
                            className="region-tag"
                            style={{ background: REGION_COLORS[item.targetRegion as keyof typeof REGION_COLORS] }}
                          >
                            {item.targetRegion}
                          </span>
                        </p>
                      )}
                    </div>
                  )}
                />
              ) : (
                <div style={{ textAlign: 'center', padding: 40, color: 'rgba(0,0,0,0.45)' }}>
                  <CheckCircleOutlined style={{ fontSize: 48, marginBottom: 16, color: '#52c41a' }} />
                  <p>当前预测偏差在正常范围内，暂无推荐操作</p>
                </div>
              )}
            </div>
          </div>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} lg={12}>
          <div className="panel-card">
            <div className="panel-card-header">
              <span className="panel-card-title">预测偏差分析</span>
              <span style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>
                阈值: ±{THRESHOLDS.FORECAST_DEVIATION_MAX * 100}%
              </span>
            </div>
            <div className="panel-card-body">
              <div className="chart-container">
                <ReactECharts option={deviationChartOption} style={{ height: '100%' }} />
              </div>
            </div>
          </div>
        </Col>
        <Col xs={24} lg={12}>
          <div className="panel-card">
            <div className="panel-card-header">
              <span className="panel-card-title">气象数据监测</span>
            </div>
            <div className="panel-card-body">
              <div className="chart-container">
                <ReactECharts option={weatherChartOption} style={{ height: '100%' }} />
              </div>
            </div>
          </div>
        </Col>
      </Row>

      <div className="panel-card">
        <div className="panel-card-header">
          <span className="panel-card-title">负荷预测详情</span>
        </div>
        <div className="panel-card-body">
          <Table
            size="small"
            dataSource={loadForecast}
            rowKey="timestamp"
            columns={loadForecastColumns}
            pagination={{ pageSize: 12 }}
          />
        </div>
      </div>
    </div>
  );
};

export default Forecast;
