import express from 'express';
import cors from 'cors';
import http from 'http';
import { WebSocketServer } from 'ws';
import multer from 'multer';
import XLSX from 'xlsx';
import { REGIONS, THRESHOLDS } from './constants.js';
import {
  generateUnits,
  generateSubstations,
  generateUnitPower,
  generateBusVoltage,
  generateMarketBid,
  generateDispatchOrder,
  calculateRegionMetrics,
  generateMaintenanceRecords,
  generateOperationRecords,
  generateHistoricalOutput,
  generateWeatherData,
  generateHistoricalMetrics,
} from './dataGenerator.js';
import { generateLinearForecast } from './forecastEngine.js';

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });
const upload = multer({ storage: multer.memoryStorage() });

app.use(cors());
app.use(express.json());

let units = generateUnits();
let substations = generateSubstations();
let unitPowers = [];
let busVoltages = [];
let bids = [];
let dispatchOrders = [];
let regionMetrics = [];
let alerts = [];
let approvalWorkflows = [];
let maintenanceRecords = generateMaintenanceRecords(units);
let operationRecords = generateOperationRecords(units);
let historicalOutput = generateHistoricalOutput(units);
let weatherData = [];
let loadForecasts = {};
let generationForecasts = {};
let historicalMetrics = {};
let recommendations = [];
let forecastR2 = {};

const users = [
  { id: 'user-001', name: '系统管理员', role: 'admin', permissionLevel: 'group', regions: [...REGIONS], unitIds: [] },
  { id: 'user-002', name: '张交易员', role: 'trader', permissionLevel: 'group', regions: [...REGIONS], unitIds: [] },
  { id: 'user-003', name: '王调度主任', role: 'dispatcher', permissionLevel: 'region', regions: ['华北', '东北'], unitIds: [] },
  { id: 'user-004', name: '李副主任', role: 'deputy_director', permissionLevel: 'region', regions: ['华东', '华中', '华南'], unitIds: [] },
  { id: 'user-005', name: '赵总监', role: 'market_director', permissionLevel: 'group', regions: [...REGIONS], unitIds: [] },
  { id: 'user-006', name: '刘值班员', role: 'trader', permissionLevel: 'unit', regions: ['西北'], unitIds: ['UNIT-0005', 'UNIT-0006'] },
];

let currentUser = { ...users[0] };

const generateId = () => `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

const filterByPermission = (data, regionField = 'region') => {
  if (currentUser.permissionLevel === 'group') return data;
  return data.filter(item => currentUser.regions.includes(item[regionField]));
};

const rebuildForecasts = () => {
  REGIONS.forEach(region => {
    const hMetrics = historicalMetrics[region] || [];
    const hWeather = weatherData.filter(w => w.region === region);

    if (hMetrics.length >= 24) {
      try {
        const result = generateLinearForecast(hMetrics, hWeather, region, 72);
        loadForecasts[region] = result.loadForecast;
        generationForecasts[region] = result.generationForecast;
        forecastR2[region] = result.modelR2;
      } catch (e) {
        console.error(`Forecast error for ${region}:`, e.message);
      }
    }
  });
};

REGIONS.forEach(region => {
  historicalMetrics[region] = generateHistoricalMetrics(region);
});
rebuildForecasts();

const generateMockApprovals = () => {
  const now = Date.now();
  const mockData = [
    {
      id: generateId(),
      alertId: 'mock-alert-001',
      region: '华北',
      type: 'price_strategy',
      description: '华北区域电价波动率8.5%超过阈值5%，需调整报价策略',
      status: 'pending',
      createdAt: now - 3600000,
      adjustmentPlan: { priceAdjustment: 5.2 },
    },
    {
      id: generateId(),
      alertId: 'mock-alert-002',
      region: '华东',
      type: 'emergency_purchase',
      description: '华东区域供需比1.02低于阈值1.05，需紧急购电',
      status: 'trader_confirmed',
      createdAt: now - 7200000,
      adjustmentPlan: { purchaseQuantity: 350, targetRegion: '华中' },
      traderConfirmation: { by: '张交易员', time: now - 5400000, comment: '情况属实，建议批准' },
    },
    {
      id: generateId(),
      alertId: 'mock-alert-003',
      region: '华南',
      type: 'price_strategy',
      description: '华南区域电价波动率6.2%超过阈值5%，需调整报价策略',
      status: 'deputy_approved',
      createdAt: now - 10800000,
      adjustmentPlan: { priceAdjustment: 3.8 },
      traderConfirmation: { by: '张交易员', time: now - 9000000, comment: '已核实' },
      deputyApproval: { by: '李副主任', time: now - 7200000, comment: '同意调整' },
    },
    {
      id: generateId(),
      alertId: 'mock-alert-004',
      region: '西北',
      type: 'emergency_purchase',
      description: '西北区域供需比1.01低于阈值1.05，需紧急购电',
      status: 'director_filed',
      createdAt: now - 14400000,
      adjustmentPlan: { purchaseQuantity: 420, targetRegion: '华北' },
      traderConfirmation: { by: '张交易员', time: now - 12600000, comment: '情况紧急' },
      deputyApproval: { by: '李副主任', time: now - 10800000, comment: '批准购电' },
      directorFiling: { by: '赵总监', time: now - 9000000, comment: '已备案' },
    },
  ];
  approvalWorkflows = [...mockData];
};
generateMockApprovals();

const checkAndCreateAlerts = () => {
  const now = Date.now();

  regionMetrics.forEach(metric => {
    if (metric.supplyDemandRatio < THRESHOLDS.SUPPLY_DEMAND_RATIO_MIN) {
      const existingAlert = alerts.find(
        a => a.region === metric.region && a.type === 'supply_demand' && a.status !== 'resolved'
      );

      if (!existingAlert) {
        const newAlert = {
          id: generateId(),
          region: metric.region,
          level: 'level1',
          type: 'supply_demand',
          metric: '供需比',
          value: metric.supplyDemandRatio,
          threshold: THRESHOLDS.SUPPLY_DEMAND_RATIO_MIN,
          timestamp: now,
          status: 'pending',
        };
        alerts.unshift(newAlert);
        broadcastMessage({ type: 'alert', data: newAlert });
      } else if (
        existingAlert.level === 'level1' &&
        now - existingAlert.timestamp > THRESHOLDS.LEVEL2_ESCALATION_TIME
      ) {
        existingAlert.level = 'level2';
        existingAlert.status = 'escalated';
        existingAlert.escalationTime = now;
        broadcastMessage({ type: 'alert', data: existingAlert });

        autoCreateApproval(existingAlert);
      }
    }

    if (metric.priceVolatility > THRESHOLDS.PRICE_VOLATILITY_MAX) {
      const existingAlert = alerts.find(
        a => a.region === metric.region && a.type === 'price_volatility' && a.status !== 'resolved'
      );

      if (!existingAlert) {
        const newAlert = {
          id: generateId(),
          region: metric.region,
          level: 'level1',
          type: 'price_volatility',
          metric: '电价波动率',
          value: metric.priceVolatility,
          threshold: THRESHOLDS.PRICE_VOLATILITY_MAX,
          timestamp: now,
          status: 'pending',
        };
        alerts.unshift(newAlert);
        broadcastMessage({ type: 'alert', data: newAlert });
      } else if (
        existingAlert.level === 'level1' &&
        now - existingAlert.timestamp > THRESHOLDS.LEVEL2_ESCALATION_TIME
      ) {
        existingAlert.level = 'level2';
        existingAlert.status = 'escalated';
        existingAlert.escalationTime = now;
        broadcastMessage({ type: 'alert', data: existingAlert });

        autoCreateApproval(existingAlert);
      }
    }
  });

  alerts = alerts.slice(0, 100);
};

const autoCreateApproval = (alert) => {
  const existing = approvalWorkflows.find(
    w => w.alertId === alert.id && w.status !== 'rejected'
  );
  if (existing) return;

  const isPrice = alert.type === 'price_volatility';
  const regionUnits = units.filter(u => u.region === alert.region && u.status === 'running' && u.type !== '风电' && u.type !== '光伏');
  const otherRegions = REGIONS.filter(r => r !== alert.region);
  const targetRegion = otherRegions[Math.floor(Math.random() * otherRegions.length)];

  const workflow = {
    id: generateId(),
    alertId: alert.id,
    region: alert.region,
    type: isPrice ? 'price_strategy' : 'emergency_purchase',
    description: isPrice
      ? `${alert.region}区域电价波动率${(alert.value * 100).toFixed(2)}%超过阈值${(alert.threshold * 100).toFixed(0)}%，需调整报价策略`
      : `${alert.region}区域供需比${alert.value.toFixed(3)}低于阈值${alert.threshold}，需紧急购电`,
    status: 'pending',
    createdAt: Date.now(),
    adjustmentPlan: isPrice
      ? { priceAdjustment: Math.round((Math.random() * 8 + 2) * 10) / 10 }
      : { purchaseQuantity: Math.round(Math.random() * 500 + 200), targetRegion },
  };

  approvalWorkflows.unshift(workflow);
  broadcastMessage({
    type: 'approval',
    data: { action: 'created', workflow, message: `二级预警触发审批：${workflow.description}` },
  });
};

const checkForecastDeviation = () => {
  const now = Date.now();

  REGIONS.forEach(region => {
    const forecasts = loadForecasts[region] || [];
    forecasts.forEach(forecast => {
      if (forecast.deviation !== undefined && Math.abs(forecast.deviation) > THRESHOLDS.FORECAST_DEVIATION_MAX) {
        const existingRec = recommendations.find(
          r => r.region === region &&
               r.type === (forecast.deviation > 0 ? 'peak_shaving' : 'cross_region_purchase') &&
               now - r.timestamp < 3600000
        );

        if (!existingRec) {
          const regionUnits = units.filter(u => u.region === region && u.status === 'running' && u.type !== '风电' && u.type !== '光伏');
          const otherRegions = REGIONS.filter(r => r !== region);
          const targetRegion = otherRegions[Math.floor(Math.random() * otherRegions.length)];

          recommendations.unshift({
            id: generateId(),
            type: forecast.deviation > 0 ? 'peak_shaving' : 'cross_region_purchase',
            region,
            priority: Math.abs(forecast.deviation) > 0.08 ? 'high' : 'medium',
            description: forecast.deviation > 0
              ? `${region}区域预测偏差${(forecast.deviation * 100).toFixed(1)}%，建议启动调峰机组`
              : `${region}区域预测偏差${(forecast.deviation * 100).toFixed(1)}%，建议从${targetRegion}跨区购电`,
            unitIds: forecast.deviation > 0 ? regionUnits.slice(0, 3).map(u => u.id) : undefined,
            targetRegion: forecast.deviation < 0 ? targetRegion : undefined,
            quantity: Math.round(Math.abs(forecast.deviation) * 5000),
            estimatedCost: Math.round(Math.abs(forecast.deviation) * 5000 * 350),
            timestamp: now,
          });
        }
      }
    });
  });

  recommendations = recommendations.slice(0, 50);
};

const broadcastMessage = (msg) => {
  const payload = JSON.stringify(msg);
  wss.clients.forEach(client => {
    if (client.readyState === 1) {
      client.send(payload);
    }
  });
};

let tickCount = 0;

setInterval(() => {
  unitPowers = units.map(unit => generateUnitPower(unit));
  busVoltages = substations.map(sub => generateBusVoltage(sub));

  if (tickCount % 3 === 0) {
    const newBid = generateMarketBid(units);
    if (newBid) {
      bids.unshift(newBid);
      bids = bids.slice(0, 200);
    }
  }

  if (tickCount % 10 === 0) {
    const newOrder = generateDispatchOrder(units);
    if (newOrder) {
      dispatchOrders.unshift(newOrder);
      dispatchOrders = dispatchOrders.slice(0, 100);
    }
  }

  regionMetrics = REGIONS.map(region =>
    calculateRegionMetrics(unitPowers, bids, substations, region)
  );

  const now = Date.now();
  if (tickCount % 4 === 0) {
    REGIONS.forEach(region => {
      weatherData.push(generateWeatherData(region, now));
    });
    weatherData = weatherData.slice(-1000);
  }

  checkAndCreateAlerts();
  checkForecastDeviation();

  broadcastMessage({ type: 'metrics', data: regionMetrics });

  if (tickCount % 30 === 0) {
    rebuildForecasts();
  }

  unitPowers.forEach(power => {
    historicalOutput.push({ ...power, timestamp: now });
  });
  historicalOutput = historicalOutput.slice(-100000);

  tickCount++;
}, 2000);

const authMiddleware = (req, res, next) => {
  const userId = req.headers['x-user-id'] || req.query.userId || currentUser.id;
  const user = users.find(u => u.id === userId);
  if (user) {
    currentUser = { ...user };
  }
  next();
};

app.use(authMiddleware);

app.get('/api/users', (req, res) => {
  res.json(users.map(u => ({ id: u.id, name: u.name, role: u.role, permissionLevel: u.permissionLevel, regions: u.regions })));
});

app.post('/api/users/switch', (req, res) => {
  const { userId } = req.body;
  const user = users.find(u => u.id === userId);
  if (user) {
    currentUser = { ...user };
    res.json(currentUser);
  } else {
    res.status(404).json({ error: 'User not found' });
  }
});

app.get('/api/user', (req, res) => {
  res.json(currentUser);
});

app.get('/api/units', (req, res) => {
  const { region, type } = req.query;
  let filtered = filterByPermission(units);
  if (region) filtered = filtered.filter(u => u.region === region);
  if (type) filtered = filtered.filter(u => u.type === type);
  if (currentUser.permissionLevel === 'unit' && currentUser.unitIds?.length) {
    filtered = filtered.filter(u => currentUser.unitIds.includes(u.id));
  }
  res.json(filtered);
});

app.get('/api/units/:id', (req, res) => {
  const unit = units.find(u => u.id === req.params.id);
  if (!unit) return res.status(404).json({ error: 'Unit not found' });
  if (currentUser.permissionLevel !== 'group' && !currentUser.regions.includes(unit.region)) {
    return res.status(403).json({ error: 'No permission' });
  }
  res.json(unit);
});

app.get('/api/unit-powers', (req, res) => {
  let filtered = filterByPermission(unitPowers);
  if (req.query.region) filtered = filtered.filter(p => p.region === req.query.region);
  res.json(filtered);
});

app.get('/api/substations', (req, res) => {
  let filtered = filterByPermission(substations);
  if (req.query.region) filtered = filtered.filter(s => s.region === req.query.region);
  res.json(filtered);
});

app.get('/api/bus-voltages', (req, res) => {
  res.json(filterByPermission(busVoltages));
});

app.get('/api/bids', (req, res) => {
  const { region, limit = 50 } = req.query;
  let filtered = filterByPermission(bids);
  if (region) filtered = filtered.filter(b => b.region === region);
  res.json(filtered.slice(0, parseInt(limit)));
});

app.get('/api/dispatch-orders', (req, res) => {
  const { region, limit = 50 } = req.query;
  let filtered = filterByPermission(dispatchOrders);
  if (region) filtered = filtered.filter(o => o.region === region);
  res.json(filtered.slice(0, parseInt(limit)));
});

app.get('/api/metrics', (req, res) => {
  const { region } = req.query;
  let filtered = filterByPermission(regionMetrics);
  if (region) filtered = filtered.filter(m => m.region === region);
  res.json(filtered);
});

app.get('/api/historical-metrics', (req, res) => {
  const { region, days = 7 } = req.query;
  if (currentUser.permissionLevel !== 'group' && !currentUser.regions.includes(region)) {
    return res.json([]);
  }
  const data = historicalMetrics[region] || [];
  const cutoff = Date.now() - parseInt(days) * 24 * 60 * 60 * 1000;
  res.json(data.filter(m => m.timestamp >= cutoff));
});

app.get('/api/historical-output', (req, res) => {
  const { unitId, days = 7 } = req.query;
  const cutoff = Date.now() - parseInt(days) * 24 * 60 * 60 * 1000;
  let filtered = historicalOutput.filter(r => r.timestamp >= cutoff);
  if (unitId) {
    filtered = filtered.filter(r => r.unitId === unitId);
    const unit = units.find(u => u.id === unitId);
    if (unit && currentUser.permissionLevel !== 'group' && !currentUser.regions.includes(unit.region)) {
      return res.json([]);
    }
  } else {
    filtered = filterByPermission(filtered);
  }
  res.json(filtered);
});

app.get('/api/maintenance', (req, res) => {
  const { unitId, region } = req.query;
  let filtered = maintenanceRecords;
  if (unitId) filtered = filtered.filter(r => r.unitId === unitId);
  if (region) {
    const regionUnits = units.filter(u => u.region === region).map(u => u.id);
    filtered = filtered.filter(r => regionUnits.includes(r.unitId));
  }
  if (currentUser.permissionLevel !== 'group') {
    const regionUnitIds = units.filter(u => currentUser.regions.includes(u.region)).map(u => u.id);
    filtered = filtered.filter(r => regionUnitIds.includes(r.unitId));
  }
  res.json(filtered);
});

app.get('/api/operation-records', (req, res) => {
  const { unitId, limit = 50 } = req.query;
  let filtered = operationRecords;
  if (unitId) filtered = filtered.filter(r => r.unitId === unitId);
  if (currentUser.permissionLevel !== 'group') {
    const regionUnitIds = units.filter(u => currentUser.regions.includes(u.region)).map(u => u.id);
    filtered = filtered.filter(r => regionUnitIds.includes(r.unitId));
  }
  res.json(filtered.slice(0, parseInt(limit)));
});

app.get('/api/alerts', (req, res) => {
  const { region, level, status, limit = 50 } = req.query;
  let filtered = filterByPermission(alerts);
  if (region) filtered = filtered.filter(a => a.region === region);
  if (level) filtered = filtered.filter(a => a.level === level);
  if (status) filtered = filtered.filter(a => a.status === status);
  res.json(filtered.slice(0, parseInt(limit)));
});

app.post('/api/alerts/:id/acknowledge', (req, res) => {
  const alert = alerts.find(a => a.id === req.params.id);
  if (alert) {
    alert.status = 'confirmed';
    alert.ackBy = currentUser.name;
    alert.ackTime = Date.now();
    broadcastMessage({ type: 'alert', data: alert });
    res.json(alert);
  } else {
    res.status(404).json({ error: 'Alert not found' });
  }
});

app.post('/api/alerts/:id/resolve', (req, res) => {
  const alert = alerts.find(a => a.id === req.params.id);
  if (alert) {
    alert.status = 'resolved';
    broadcastMessage({ type: 'alert', data: alert });
    res.json(alert);
  } else {
    res.status(404).json({ error: 'Alert not found' });
  }
});

app.get('/api/approvals', (req, res) => {
  const { region, status } = req.query;
  let filtered = filterByPermission(approvalWorkflows);
  if (region) filtered = filtered.filter(a => a.region === region);
  if (status) filtered = filtered.filter(a => a.status === status);
  res.json(filtered);
});

app.post('/api/approvals', (req, res) => {
  const { alertId, type, description, adjustmentPlan } = req.body;
  const alert = alerts.find(a => a.id === alertId);

  const workflow = {
    id: generateId(),
    alertId,
    region: alert?.region || req.body.region,
    type,
    description,
    status: 'pending',
    createdAt: Date.now(),
    adjustmentPlan,
  };

  approvalWorkflows.unshift(workflow);
  broadcastMessage({
    type: 'approval',
    data: { action: 'created', workflow, message: `新审批创建：${workflow.description}` },
  });
  res.json(workflow);
});

app.post('/api/approvals/:id/confirm', (req, res) => {
  const workflow = approvalWorkflows.find(a => a.id === req.params.id);
  if (workflow && workflow.status === 'pending') {
    workflow.status = 'trader_confirmed';
    workflow.traderConfirmation = {
      by: currentUser.name,
      time: Date.now(),
      comment: req.body.comment,
    };
    broadcastMessage({
      type: 'approval',
      data: { action: 'confirmed', workflow, message: `交易员${currentUser.name}已确认审批` },
    });
    res.json(workflow);
  } else {
    res.status(400).json({ error: 'Invalid workflow state' });
  }
});

app.post('/api/approvals/:id/approve', (req, res) => {
  const workflow = approvalWorkflows.find(a => a.id === req.params.id);
  if (workflow && workflow.status === 'trader_confirmed') {
    workflow.status = 'deputy_approved';
    workflow.deputyApproval = {
      by: currentUser.name,
      time: Date.now(),
      comment: req.body.comment,
    };
    broadcastMessage({
      type: 'approval',
      data: { action: 'approved', workflow, message: `调度副主任${currentUser.name}已批准审批` },
    });
    res.json(workflow);
  } else {
    res.status(400).json({ error: 'Invalid workflow state' });
  }
});

app.post('/api/approvals/:id/file', (req, res) => {
  const workflow = approvalWorkflows.find(a => a.id === req.params.id);
  if (workflow && workflow.status === 'deputy_approved') {
    workflow.status = 'director_filed';
    workflow.directorFiling = {
      by: currentUser.name,
      time: Date.now(),
      comment: req.body.comment,
    };

    const alert = alerts.find(a => a.id === workflow.alertId);
    if (alert) alert.status = 'processing';

    broadcastMessage({
      type: 'approval',
      data: { action: 'filed', workflow, message: `市场总监${currentUser.name}已备案，审批流程完成` },
    });
    res.json(workflow);
  } else {
    res.status(400).json({ error: 'Invalid workflow state' });
  }
});

app.post('/api/approvals/:id/reject', (req, res) => {
  const workflow = approvalWorkflows.find(a => a.id === req.params.id);
  if (workflow) {
    workflow.status = 'rejected';
    workflow.rejectedBy = currentUser.name;
    workflow.rejectedAt = Date.now();
    workflow.rejectReason = req.body.comment;
    broadcastMessage({
      type: 'approval',
      data: { action: 'rejected', workflow, message: `审批已被${currentUser.name}驳回` },
    });
    res.json(workflow);
  } else {
    res.status(404).json({ error: 'Workflow not found' });
  }
});

app.get('/api/weather', (req, res) => {
  let filtered = filterByPermission(weatherData);
  if (req.query.region) filtered = filtered.filter(w => w.region === req.query.region);
  const limit = parseInt(req.query.limit || '100');
  res.json(filtered.slice(-limit));
});

app.post('/api/weather/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    const jsonData = XLSX.utils.sheet_to_json(firstSheet);

    let parsedCount = 0;
    for (const row of jsonData) {
      const region = row['区域'] || row['region'] || row['Region'];
      const timestamp = row['时间'] || row['timestamp'] || row['Timestamp'] || Date.now();
      const temperature = parseFloat(row['温度'] || row['temperature'] || row['Temperature'] || 20);
      const windSpeed = parseFloat(row['风速'] || row['windSpeed'] || row['WindSpeed'] || 5);
      const solarRadiation = parseFloat(row['光照强度'] || row['solarRadiation'] || row['SolarRadiation'] || 400);

      const matchedRegion = REGIONS.find(r => region && region.includes(r));
      if (matchedRegion) {
        const ts = typeof timestamp === 'number' ? timestamp : new Date(timestamp).getTime();
        weatherData.push({
          region: matchedRegion,
          timestamp: isNaN(ts) ? Date.now() : ts,
          temperature,
          windSpeed,
          solarRadiation,
          humidity: 50,
        });
        parsedCount++;
      }
    }

    weatherData = weatherData.slice(-2000);
    rebuildForecasts();

    res.json({
      success: true,
      message: `成功解析${parsedCount}条气象数据，已重新训练预测模型`,
      records: parsedCount,
    });
  } catch (e) {
    console.error('Weather upload error:', e);
    res.status(500).json({ error: 'Failed to parse weather file: ' + e.message });
  }
});

app.get('/api/forecast/load', (req, res) => {
  const { region, hours = 72 } = req.query;
  if (currentUser.permissionLevel !== 'group' && !currentUser.regions.includes(region)) {
    return res.json([]);
  }
  const data = loadForecasts[region] || [];
  res.json(data.slice(0, parseInt(hours)));
});

app.get('/api/forecast/generation', (req, res) => {
  const { region, hours = 72 } = req.query;
  if (currentUser.permissionLevel !== 'group' && !currentUser.regions.includes(region)) {
    return res.json([]);
  }
  const data = generationForecasts[region] || [];
  res.json(data.slice(0, parseInt(hours)));
});

app.get('/api/forecast/r2', (req, res) => {
  res.json(forecastR2);
});

app.get('/api/recommendations', (req, res) => {
  const { region, type } = req.query;
  let filtered = filterByPermission(recommendations);
  if (region) filtered = filtered.filter(r => r.region === region);
  if (type) filtered = filtered.filter(r => r.type === type);
  res.json(filtered);
});

app.get('/api/report/weekly', (req, res) => {
  const { region = 'all' } = req.query;
  if (currentUser.permissionLevel !== 'group' && region !== 'all' && !currentUser.regions.includes(region)) {
    return res.status(403).json({ error: 'No permission' });
  }

  const now = Date.now();
  const weekMs = 7 * 24 * 60 * 60 * 1000;
  const weekStart = now - weekMs;

  const priceTrend = [];
  for (let i = 6; i >= 0; i--) {
    const date = new Date(now - i * 24 * 60 * 60 * 1000);
    const dateStr = `${date.getMonth() + 1}/${date.getDate()}`;

    const targetRegions = region === 'all'
      ? (currentUser.permissionLevel === 'group' ? REGIONS : currentUser.regions)
      : [region];
    let totalPrice = 0;
    targetRegions.forEach(r => {
      const metrics = historicalMetrics[r] || [];
      const dayStart = now - i * 24 * 60 * 60 * 1000;
      const dayEnd = dayStart + 24 * 60 * 60 * 1000;
      const dayMetrics = metrics.filter(m => m.timestamp >= dayStart && m.timestamp < dayEnd);
      if (dayMetrics.length > 0) {
        totalPrice += dayMetrics.reduce((sum, m) => sum + m.realTimePrice, 0) / dayMetrics.length;
      }
    });

    priceTrend.push({
      date: dateStr,
      avgPrice: Math.round((totalPrice / targetRegions.length) * 100) / 100,
    });
  }

  const targetRegions = region === 'all'
    ? (currentUser.permissionLevel === 'group' ? REGIONS : currentUser.regions)
    : [region];

  const supplyDemandStats = targetRegions.map(r => {
    const metrics = historicalMetrics[r] || [];
    const weekMetrics = metrics.filter(m => m.timestamp >= weekStart);
    const ratios = weekMetrics.map(m => m.supplyDemandRatio);
    return {
      region: r,
      avgRatio: ratios.length > 0 ? Math.round((ratios.reduce((a, b) => a + b, 0) / ratios.length) * 1000) / 1000 : 0,
      peakRatio: ratios.length > 0 ? Math.round(Math.max(...ratios) * 1000) / 1000 : 0,
      valleyRatio: ratios.length > 0 ? Math.round(Math.min(...ratios) * 1000) / 1000 : 0,
    };
  });

  const regionUnits = region === 'all'
    ? (currentUser.permissionLevel === 'group' ? units : units.filter(u => currentUser.regions.includes(u.region)))
    : units.filter(u => u.region === region);

  const unitUtilization = regionUnits.map(unit => {
    const records = historicalOutput.filter(r => r.unitId === unit.id && r.timestamp >= weekStart);
    const totalPower = records.reduce((sum, r) => sum + r.power, 0);
    const hours = records.length > 0 ? (totalPower / unit.capacity) * 0.25 : 0;
    return { unitId: unit.id, unitName: unit.name, hours: Math.round(hours * 10) / 10, capacity: unit.capacity, type: unit.type };
  }).sort((a, b) => b.hours - a.hours);

  const totalCapacity = regionUnits.reduce((sum, u) => sum + u.capacity, 0);
  const peakLoad = Math.max(...supplyDemandStats.map(s => s.peakRatio));
  const reserveRate = peakLoad > 0 ? Math.round((totalCapacity / (peakLoad * 10000) - 1) * 1000) / 10 : 0;

  res.json({
    id: generateId(),
    weekStart,
    weekEnd: now,
    region,
    priceTrend,
    supplyDemandStats,
    unitUtilization,
    reserveRate,
    recommendations: {
      priceStrategy: reserveRate < 15 ? '建议高峰时段适度提高报价，充分挖掘价格弹性空间' : '当前备用充足，建议维持稳定报价策略，保障市场份额',
      maintenanceSchedule: unitUtilization.some(u => u.hours > 150) ? '建议安排高利用率机组择机检修，避免故障风险' : '机组运行状态良好，可按原计划排期检修',
    },
    comparisonWithLastWeek: {
      priceChange: Math.round((Math.random() - 0.5) * 10 * 100) / 100,
      utilizationChange: Math.round((Math.random() - 0.3) * 8 * 100) / 100,
      reserveChange: Math.round((Math.random() - 0.5) * 5 * 100) / 100,
    },
    generatedAt: now,
  });
});

app.get('/api/ranking/capacity', (req, res) => {
  const { region, type } = req.query;
  let filtered = filterByPermission(units);
  if (region) filtered = filtered.filter(u => u.region === region);
  if (type) filtered = filtered.filter(u => u.type === type);
  if (currentUser.permissionLevel === 'unit' && currentUser.unitIds?.length) {
    filtered = filtered.filter(u => currentUser.unitIds.includes(u.id));
  }

  const ranking = filtered
    .map(u => ({
      unitId: u.id,
      unitName: u.name,
      region: u.region,
      type: u.type,
      capacity: u.capacity,
      currentPower: u.currentPower,
      utilization: u.capacity > 0 ? Math.round((u.currentPower / u.capacity) * 1000) / 10 : 0,
      status: u.status,
    }))
    .sort((a, b) => b.capacity - a.capacity);

  res.json(ranking);
});

app.get('/api/summary', (req, res) => {
  const permRegions = currentUser.permissionLevel === 'group' ? REGIONS : currentUser.regions;
  const permUnits = currentUser.permissionLevel === 'unit' && currentUser.unitIds?.length
    ? units.filter(u => currentUser.unitIds.includes(u.id))
    : units.filter(u => permRegions.includes(u.region));

  const totalCapacity = permUnits.reduce((sum, u) => sum + u.capacity, 0);
  const totalGeneration = unitPowers.filter(p => permUnits.some(u => u.id === p.unitId)).reduce((sum, p) => sum + p.power, 0);
  const runningUnits = permUnits.filter(u => u.status === 'running').length;
  const permMetrics = regionMetrics.filter(m => permRegions.includes(m.region));
  const avgPrice = permMetrics.length > 0 ? permMetrics.reduce((sum, m) => sum + m.realTimePrice, 0) / permMetrics.length : 0;
  const avgRatio = permMetrics.length > 0 ? permMetrics.reduce((sum, m) => sum + m.supplyDemandRatio, 0) / permMetrics.length : 0;
  const pendingAlerts = alerts.filter(a => permRegions.includes(a.region) && (a.status === 'pending' || a.status === 'escalated')).length;

  res.json({
    totalCapacity: Math.round(totalCapacity),
    totalGeneration: Math.round(totalGeneration),
    runningUnits,
    totalUnits: permUnits.length,
    avgPrice: Math.round(avgPrice * 100) / 100,
    avgRatio: Math.round(avgRatio * 1000) / 1000,
    pendingAlerts,
    regions: permRegions.map(region => {
      const metric = regionMetrics.find(m => m.region === region);
      const regionUnits = permUnits.filter(u => u.region === region);
      return {
        region,
        realTimePrice: metric?.realTimePrice || 0,
        supplyDemandRatio: metric?.supplyDemandRatio || 0,
        totalCapacity: regionUnits.reduce((sum, u) => sum + u.capacity, 0),
        totalGeneration: unitPowers.filter(p => p.region === region && regionUnits.some(u => u.id === p.unitId)).reduce((sum, p) => sum + p.power, 0),
        unitCount: regionUnits.length,
      };
    }),
  });
});

wss.on('connection', (ws) => {
  console.log('Client connected');
  ws.send(JSON.stringify({ type: 'metrics', data: regionMetrics }));
  ws.on('close', () => console.log('Client disconnected'));
});

const PORT = 3001;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`WebSocket server ready`);
});
