import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { Row, Col, Select, DatePicker, Table, Card, Tag, Button, Space, Progress, Statistic, Spin } from 'antd';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import ReactECharts from 'echarts-for-react';
import dayjs from 'dayjs';
import {
  useGetSummaryQuery,
  useGetUnitsQuery,
  useGetMetricsQuery,
  useGetCapacityRankingQuery,
  useGetHistoricalMetricsQuery,
} from '@/services/api';
import { selectSelectedRegion, selectSelectedDate, selectMetrics, selectUser } from '@/store';
import { useDispatch } from 'react-redux';
import { setSelectedRegion, setSelectedDate } from '@/store';
import { REGIONS, REGION_COLORS, UNIT_TYPE_COLORS } from '@/utils/constants';
import { formatPrice, formatPower, formatRatio, formatTime } from '@/utils/helpers';
import { Region } from '@/types';
import { ensureChinaMap, provinceToRegionPrice, REGION_PROVINCE_MAP } from '@/utils/chinaMap';

const { Option } = Select;

const Dashboard: React.FC = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const selectedRegion = useSelector(selectSelectedRegion);
  const selectedDate = useSelector(selectSelectedDate);
  const realtimeMetrics = useSelector(selectMetrics);
  const user = useSelector(selectUser);

  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState(false);

  useEffect(() => {
    ensureChinaMap()
      .then(() => setMapReady(true))
      .catch(() => setMapError(true));
  }, []);

  const { data: summary, isLoading: summaryLoading } = useGetSummaryQuery();
  const { data: units } = useGetUnitsQuery(
    selectedRegion !== 'all' ? { region: selectedRegion } : {}
  );
  const { data: metrics } = useGetMetricsQuery(
    selectedRegion !== 'all' ? { region: selectedRegion } : {}
  );
  const { data: capacityRanking } = useGetCapacityRankingQuery(
    selectedRegion !== 'all' ? { region: selectedRegion } : {}
  );
  const { data: historicalMetrics } = useGetHistoricalMetricsQuery(
    { region: selectedRegion === 'all' ? '华北' : selectedRegion, days: 7 },
    { skip: selectedRegion === 'all' }
  );

  const displayMetrics = useMemo(() => {
    return realtimeMetrics.length > 0 ? realtimeMetrics : (metrics || []);
  }, [realtimeMetrics, metrics]);

  const accessibleRegions = useMemo(() => {
    if (!user) return ['all', ...REGIONS];
    if (user.permissionLevel === 'group') return ['all', ...REGIONS];
    return ['all', ...user.regions];
  }, [user]);

  const handleMapClick = useCallback((params: any) => {
    if (params.componentType === 'series' && params.data?.regionName) {
      dispatch(setSelectedRegion(params.data.regionName));
    }
  }, [dispatch]);

  const chinaMapOption = useMemo(() => {
    if (!mapReady) return {};

    const provinceData = provinceToRegionPrice(displayMetrics);

    const seriesData = provinceData.map(item => {
      const regionName = Object.entries(REGION_PROVINCE_MAP).find(
        ([_, provinces]) => provinces.some(p => item.name.startsWith(p))
      )?.[0] || '';
      return {
        name: item.name,
        value: item.value,
        regionName,
      };
    });

    return {
      tooltip: {
        trigger: 'item',
        formatter: (params: any) => {
          const regionName = params.data?.regionName;
          const d = displayMetrics.find(m => m.region === regionName);
          if (!d) return `${params.name}: 暂无数据`;
          return `
            <div style="padding:8px;">
              <div style="font-weight:600;margin-bottom:8px;">${d.region} (${params.name})</div>
              <div>实时电价: <b>${formatPrice(d.realTimePrice)}</b></div>
              <div>供需比: <b>${formatRatio(d.supplyDemandRatio)}</b></div>
              <div>频率偏差: <b>${d.frequencyDeviation.toFixed(3)} Hz</b></div>
              <div>波动率: <b>${(d.priceVolatility * 100).toFixed(2)}%</b></div>
              <div style="margin-top:4px;color:#1890ff;font-size:12px;">点击查看该区域详情</div>
            </div>
          `;
        },
      },
      visualMap: {
        min: 250,
        max: 480,
        calculable: true,
        orient: 'horizontal',
        left: 'center',
        bottom: '2%',
        inRange: {
          color: ['#52c41a', '#73d13d', '#faad14', '#ff7a45', '#ff4d4f'],
        },
        text: ['高电价', '低电价'],
        textStyle: { fontSize: 12 },
      },
      geo: {
        map: 'china',
        roam: true,
        zoom: 1.2,
        center: [104.5, 36],
        label: {
          show: false,
        },
        emphasis: {
          label: {
            show: true,
            fontSize: 12,
            color: '#333',
          },
          itemStyle: {
            areaColor: '#ffd666',
            shadowBlur: 10,
            shadowColor: 'rgba(0,0,0,0.3)',
          },
        },
        itemStyle: {
          areaColor: '#f0f0f0',
          borderColor: '#d9d9d9',
          borderWidth: 0.5,
        },
      },
      series: [
        {
          name: '实时电价',
          type: 'map',
          geoIndex: 0,
          data: seriesData,
        },
      ],
    };
  }, [displayMetrics, mapReady]);

  const priceTrendOption = useMemo(() => {
    if (!historicalMetrics) return {};

    const hours = historicalMetrics.slice(-48);
    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'cross' },
      },
      legend: {
        data: ['实时电价', '供需比'],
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
        data: hours.map(h => formatTime(h.timestamp, 'MM-DD HH:mm')),
        axisLabel: { rotate: 45 },
      },
      yAxis: [
        {
          type: 'value',
          name: '电价 (¥/MWh)',
          position: 'left',
        },
        {
          type: 'value',
          name: '供需比',
          position: 'right',
          min: 0.9,
          max: 1.3,
        },
      ],
      series: [
        {
          name: '实时电价',
          type: 'line',
          data: hours.map(h => h.realTimePrice),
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
          name: '供需比',
          type: 'line',
          yAxisIndex: 1,
          data: hours.map(h => h.supplyDemandRatio),
          smooth: true,
          lineStyle: { color: '#52c41a', width: 2 },
        },
      ],
    };
  }, [historicalMetrics]);

  const capacityPieOption = useMemo(() => {
    if (!units) return {};

    const typeCapacity: Record<string, number> = {};
    units.forEach(u => {
      typeCapacity[u.type] = (typeCapacity[u.type] || 0) + u.capacity;
    });

    const data = Object.entries(typeCapacity).map(([name, value]) => ({
      name,
      value,
      itemStyle: { color: UNIT_TYPE_COLORS[name as keyof typeof UNIT_TYPE_COLORS] },
    }));

    return {
      tooltip: {
        trigger: 'item',
        formatter: '{b}: {c} MW ({d}%)',
      },
      legend: {
        orient: 'vertical',
        right: '5%',
        top: 'center',
      },
      series: [
        {
          name: '装机容量',
          type: 'pie',
          radius: ['40%', '70%'],
          center: ['40%', '50%'],
          avoidLabelOverlap: false,
          itemStyle: {
            borderRadius: 8,
            borderColor: '#fff',
            borderWidth: 2,
          },
          label: {
            show: false,
            position: 'center',
          },
          emphasis: {
            label: {
              show: true,
              fontSize: 20,
              fontWeight: 'bold',
              formatter: '{b}\n{c} MW',
            },
          },
          data,
        },
      ],
    };
  }, [units]);

  const rankingColumns = [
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
      render: (text: string, record: any) => (
        <a onClick={() => navigate(`/unit/${record.unitId}`)}>{text}</a>
      ),
    },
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
      title: '当前出力 (MW)',
      dataIndex: 'currentPower',
      key: 'currentPower',
    },
    {
      title: '利用率 (%)',
      dataIndex: 'utilization',
      key: 'utilization',
      render: (value: number) => (
        <Progress
          percent={value}
          size="small"
          status={value > 90 ? 'exception' : value > 70 ? 'normal' : 'active'}
        />
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => (
        <Tag
          color={
            status === 'running' ? 'success' :
            status === 'maintenance' ? 'warning' : 'default'
          }
        >
          {status === 'running' ? '运行中' : status === 'maintenance' ? '检修中' : '停运'}
        </Tag>
      ),
    },
  ];

  return (
    <div>
      <div className="filter-bar">
        <Select
          style={{ width: 160 }}
          value={selectedRegion}
          onChange={(value) => dispatch(setSelectedRegion(value))}
        >
          {accessibleRegions.map(region => (
            <Option key={region} value={region}>
              {region === 'all' ? '全国' : region}
            </Option>
          ))}
        </Select>
        <DatePicker
          value={dayjs(selectedDate)}
          onChange={(date) => date && dispatch(setSelectedDate(date.format('YYYY-MM-DD')))}
          style={{ width: 160 }}
        />
        <Space>
          <Space.Compact>
            <Button
              type={viewMode === 'map' ? 'primary' : 'default'}
              onClick={() => setViewMode('map')}
            >
              地图视图
            </Button>
            <Button
              type={viewMode === 'list' ? 'primary' : 'default'}
              onClick={() => setViewMode('list')}
            >
              列表视图
            </Button>
          </Space.Compact>
        </Space>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={12} sm={6}>
          <div className="stat-card">
            <div className="stat-card-title">总装机容量</div>
            <div className="stat-card-value">
              {summary ? formatPower(summary.totalCapacity) : '--'}
            </div>
          </div>
        </Col>
        <Col xs={12} sm={6}>
          <div className="stat-card">
            <div className="stat-card-title">当前发电出力</div>
            <div className="stat-card-value">
              {summary ? formatPower(summary.totalGeneration) : '--'}
            </div>
          </div>
        </Col>
        <Col xs={12} sm={6}>
          <div className="stat-card">
            <div className="stat-card-title">平均实时电价</div>
            <div className="stat-card-value">
              {summary ? formatPrice(summary.avgPrice) : '--'}
            </div>
          </div>
        </Col>
        <Col xs={12} sm={6}>
          <div className="stat-card">
            <div className="stat-card-title">全国平均供需比</div>
            <div className="stat-card-value">
              {summary ? formatRatio(summary.avgRatio) : '--'}
            </div>
            {summary && (
              <div className={`stat-card-trend ${summary.avgRatio < 1.05 ? 'trend-up' : 'trend-down'}`}>
                {summary.avgRatio < 1.05 ? '⚠️ 供需紧张' : '✓ 供需平衡'}
              </div>
            )}
          </div>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} lg={16}>
          <div className="panel-card">
            <div className="panel-card-header">
              <span className="panel-card-title">全国区域电价热力图</span>
              <span style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>
                数据更新时间: {formatTime(Date.now())} · 点击省份可下钻
              </span>
            </div>
            <div className="panel-card-body">
              {viewMode === 'map' ? (
                <div className="chart-container-large">
                  {!mapReady && !mapError && (
                    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
                      <Spin tip="正在加载中国地图..." />
                    </div>
                  )}
                  {mapError && (
                    <div style={{ textAlign: 'center', padding: 60, color: 'rgba(0,0,0,0.45)' }}>
                      地图数据加载失败，请刷新页面重试
                    </div>
                  )}
                  {mapReady && (
                    <ReactECharts
                      option={chinaMapOption}
                      style={{ height: '100%' }}
                      onEvents={{ click: handleMapClick }}
                    />
                  )}
                </div>
              ) : (
                <Table
                  size="small"
                  dataSource={displayMetrics}
                  rowKey="region"
                  columns={[
                    {
                      title: '区域',
                      dataIndex: 'region',
                      render: (region: string) => (
                        <a onClick={() => dispatch(setSelectedRegion(region as Region))}>
                          <span
                            className="region-tag"
                            style={{ background: REGION_COLORS[region as keyof typeof REGION_COLORS] }}
                          >
                            {region}
                          </span>
                        </a>
                      ),
                    },
                    {
                      title: '实时电价',
                      dataIndex: 'realTimePrice',
                      render: (v: number) => formatPrice(v),
                      sorter: (a: any, b: any) => a.realTimePrice - b.realTimePrice,
                    },
                    {
                      title: '供需比',
                      dataIndex: 'supplyDemandRatio',
                      render: (v: number) => (
                        <span className={v < 1.05 ? 'forecast-deviation-positive' : ''}>
                          {formatRatio(v)}
                        </span>
                      ),
                      sorter: (a: any, b: any) => a.supplyDemandRatio - b.supplyDemandRatio,
                    },
                    {
                      title: '频率偏差 (Hz)',
                      dataIndex: 'frequencyDeviation',
                      render: (v: number) => v.toFixed(3),
                    },
                    {
                      title: '电价波动率',
                      dataIndex: 'priceVolatility',
                      render: (v: number) => `${(v * 100).toFixed(2)}%`,
                    },
                    {
                      title: '总负荷 (MW)',
                      dataIndex: 'totalLoad',
                      render: (v: number) => v.toLocaleString(),
                    },
                    {
                      title: '总发电量 (MW)',
                      dataIndex: 'totalGeneration',
                      render: (v: number) => v.toLocaleString(),
                    },
                  ]}
                />
              )}
            </div>
          </div>
        </Col>
        <Col xs={24} lg={8}>
          <div className="panel-card">
            <div className="panel-card-header">
              <span className="panel-card-title">装机容量结构</span>
            </div>
            <div className="panel-card-body">
              <div className="chart-container">
                <ReactECharts option={capacityPieOption} style={{ height: '100%' }} />
              </div>
            </div>
          </div>

          <div className="panel-card">
            <div className="panel-card-header">
              <span className="panel-card-title">机组运行状态</span>
            </div>
            <div className="panel-card-body">
              <Row gutter={[16, 16]}>
                <Col span={8}>
                  <Statistic
                    title="运行中"
                    value={summary?.runningUnits || 0}
                    valueStyle={{ color: '#52c41a' }}
                  />
                </Col>
                <Col span={8}>
                  <Statistic
                    title="停运"
                    value={(summary?.totalUnits || 0) - (summary?.runningUnits || 0)}
                    valueStyle={{ color: '#8c8c8c' }}
                  />
                </Col>
                <Col span={8}>
                  <Statistic
                    title="待处理预警"
                    value={summary?.pendingAlerts || 0}
                    valueStyle={{ color: '#ff4d4f' }}
                  />
                </Col>
              </Row>
            </div>
          </div>
        </Col>
      </Row>

      {selectedRegion !== 'all' && historicalMetrics && (
        <div className="panel-card" style={{ marginBottom: 24 }}>
          <div className="panel-card-header">
            <span className="panel-card-title">{selectedRegion} - 近7天电价与供需走势</span>
          </div>
          <div className="panel-card-body">
            <div className="chart-container">
              <ReactECharts option={priceTrendOption} style={{ height: '100%' }} />
            </div>
          </div>
        </div>
      )}

      <div className="panel-card">
        <div className="panel-card-header">
          <span className="panel-card-title">发电装机容量排名</span>
        </div>
        <div className="panel-card-body">
          <Table
            size="small"
            dataSource={capacityRanking?.map((item, index) => ({ ...item, index }))}
            rowKey="unitId"
            columns={rankingColumns}
            pagination={{ pageSize: 10 }}
          />
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
