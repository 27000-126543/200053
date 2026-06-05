import { REGIONS, UNIT_TYPES, PRICE_RANGE, FREQUENCY_RANGE } from './constants.js';

const generateId = () => `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

const plantNames = [
  '大唐发电', '华能集团', '国家能源', '华电集团', '国电投',
  '中广核', '三峡集团', '国投电力', '华润电力', '中煤能源'
];

const substationNames = [
  '北京站', '上海站', '广州站', '深圳站', '成都站',
  '武汉站', '西安站', '沈阳站', '南京站', '杭州站'
];

export const generateUnits = () => {
  const units = [];
  let unitIndex = 1;
  
  REGIONS.forEach(region => {
    const unitsPerRegion = 8 + Math.floor(Math.random() * 5);
    for (let i = 0; i < unitsPerRegion; i++) {
      const type = UNIT_TYPES[Math.floor(Math.random() * UNIT_TYPES.length)];
      const capacity = type === '核电' ? 1000 + Math.random() * 500 :
                       type === '火电' ? 300 + Math.random() * 700 :
                       type === '水电' ? 200 + Math.random() * 800 :
                       type === '燃气' ? 100 + Math.random() * 400 :
                       50 + Math.random() * 200;
      
      const isRunning = Math.random() > 0.15;
      const isMaintenance = !isRunning && Math.random() > 0.5;
      
      units.push({
        id: `UNIT-${String(unitIndex).padStart(4, '0')}`,
        name: `${region}${type}${i + 1}号机组`,
        region,
        plantName: plantNames[Math.floor(Math.random() * plantNames.length)] + region + '电厂',
        type,
        capacity: Math.round(capacity),
        currentPower: isRunning ? Math.round(capacity * (0.5 + Math.random() * 0.5)) : 0,
        status: isMaintenance ? 'maintenance' : isRunning ? 'running' : 'stopped',
        efficiency: 0.35 + Math.random() * 0.5,
      });
      unitIndex++;
    }
  });
  
  return units;
};

export const generateSubstations = () => {
  return REGIONS.flatMap(region => {
    const count = 3 + Math.floor(Math.random() * 4);
    return Array.from({ length: count }, (_, i) => ({
      id: `SUB-${region}-${i + 1}`,
      name: `${region}${substationNames[Math.floor(Math.random() * substationNames.length)]}`,
      region,
      busVoltage: 500 + Math.random() * 20 - 10,
      voltageLevel: ['220kV', '500kV', '750kV', '1000kV'][Math.floor(Math.random() * 4)],
    }));
  });
};

export const generateUnitPower = (unit) => {
  if (unit.status !== 'running') {
    return { unitId: unit.id, power: 0, region: unit.region, timestamp: Date.now() };
  }
  
  const basePower = unit.currentPower;
  const fluctuation = basePower * (Math.random() * 0.1 - 0.05);
  const newPower = Math.max(0, Math.min(unit.capacity, basePower + fluctuation));
  
  return {
    unitId: unit.id,
    power: Math.round(newPower * 100) / 100,
    region: unit.region,
    timestamp: Date.now(),
  };
};

export const generateBusVoltage = (substation) => {
  const baseVoltage = parseFloat(substation.voltageLevel);
  const fluctuation = baseVoltage * (Math.random() * 0.02 - 0.01);
  
  return {
    substationId: substation.id,
    voltage: Math.round((baseVoltage + fluctuation) * 100) / 100,
    region: substation.region,
    timestamp: Date.now(),
  };
};

export const generateMarketBid = (units) => {
  const region = REGIONS[Math.floor(Math.random() * REGIONS.length)];
  const regionUnits = units.filter(u => u.region === region && u.status === 'running');
  if (regionUnits.length === 0) return null;
  
  const unit = regionUnits[Math.floor(Math.random() * regionUnits.length)];
  const isSell = Math.random() > 0.3;
  const basePrice = (PRICE_RANGE.MIN + PRICE_RANGE.MAX) / 2;
  
  return {
    id: generateId(),
    region,
    unitId: unit.id,
    price: Math.round((basePrice + (Math.random() - 0.5) * 100) * 100) / 100,
    quantity: Math.round(unit.capacity * (0.1 + Math.random() * 0.4)),
    timestamp: Date.now(),
    bidType: isSell ? 'sell' : 'buy',
  };
};

export const generateDispatchOrder = (units) => {
  const region = REGIONS[Math.floor(Math.random() * REGIONS.length)];
  const regionUnits = units.filter(u => u.region === region);
  if (regionUnits.length === 0) return null;
  
  const unit = regionUnits[Math.floor(Math.random() * regionUnits.length)];
  const orderTypes = ['increase', 'decrease', 'start', 'stop'];
  const orderType = orderTypes[Math.floor(Math.random() * orderTypes.length)];
  
  let targetPower = unit.currentPower;
  if (orderType === 'increase') targetPower = Math.min(unit.capacity, unit.currentPower + unit.capacity * 0.1);
  if (orderType === 'decrease') targetPower = Math.max(0, unit.currentPower - unit.capacity * 0.1);
  if (orderType === 'start') targetPower = unit.capacity * 0.5;
  if (orderType === 'stop') targetPower = 0;
  
  const operators = ['张调度', '李主任', '王工', '赵交易员'];
  
  return {
    id: generateId(),
    region,
    unitId: unit.id,
    orderType,
    targetPower: Math.round(targetPower),
    timestamp: Date.now(),
    operator: operators[Math.floor(Math.random() * operators.length)],
  };
};

export const calculateRegionMetrics = (unitPowers, bids, substations, region) => {
  const now = Date.now();
  const regionPowers = unitPowers.filter(p => p.region === region);
  const regionBids = bids.filter(b => b.region === region);
  const regionSubstations = substations.filter(s => s.region === region);
  
  const totalGeneration = regionPowers.reduce((sum, p) => sum + p.power, 0);
  const baseLoad = totalGeneration * (0.9 + Math.random() * 0.15);
  
  const sellBids = regionBids.filter(b => b.bidType === 'sell');
  const avgPrice = sellBids.length > 0
    ? sellBids.reduce((sum, b) => sum + b.price * b.quantity, 0) / sellBids.reduce((sum, b) => sum + b.quantity, 0)
    : (PRICE_RANGE.MIN + PRICE_RANGE.MAX) / 2;
  
  const supplyDemandRatio = totalGeneration / baseLoad;
  const frequencyDeviation = (Math.random() - 0.5) * FREQUENCY_RANGE.WARNING_MAX * 2;
  
  const recentPrices = sellBids.slice(-10).map(b => b.price);
  const volatility = calculatePriceVolatility(recentPrices);
  
  return {
    region,
    timestamp: now,
    realTimePrice: Math.round(avgPrice * 100) / 100,
    supplyDemandRatio: Math.round(supplyDemandRatio * 1000) / 1000,
    frequencyDeviation: Math.round(frequencyDeviation * 1000) / 1000,
    priceVolatility: Math.round(volatility * 10000) / 10000,
    totalLoad: Math.round(baseLoad),
    totalGeneration: Math.round(totalGeneration),
  };
};

const calculatePriceVolatility = (prices) => {
  if (prices.length < 2) return 0;
  const returns = [];
  for (let i = 1; i < prices.length; i++) {
    returns.push((prices[i] - prices[i - 1]) / prices[i - 1]);
  }
  const avg = returns.reduce((a, b) => a + b, 0) / returns.length;
  const variance = returns.reduce((a, b) => a + Math.pow(b - avg, 2), 0) / returns.length;
  return Math.sqrt(variance);
};

export const generateMaintenanceRecords = (units) => {
  const records = [];
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  
  units.forEach(unit => {
    if (Math.random() > 0.7) {
      const isPlanned = Math.random() > 0.3;
      const startOffset = Math.floor(Math.random() * 30) - 10;
      const duration = 1 + Math.floor(Math.random() * 14);
      
      const startTime = now + startOffset * dayMs;
      const endTime = startTime + duration * dayMs;
      
      let status = 'scheduled';
      if (startTime <= now && endTime >= now) status = 'in_progress';
      if (endTime < now) status = 'completed';
      
      records.push({
        unitId: unit.id,
        startTime,
        endTime,
        type: isPlanned ? 'planned' : 'unplanned',
        description: isPlanned ? `${unit.type}机组定期检修维护` : '设备故障紧急检修',
        status,
      });
    }
  });
  
  return records;
};

export const generateOperationRecords = (units, count = 50) => {
  const records = [];
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const reasons = ['调度指令', '设备检修', '电网需求', '故障停机', '试验调试'];
  const operators = ['张调度', '李主任', '王工', '赵操作员'];
  
  for (let i = 0; i < count; i++) {
    const unit = units[Math.floor(Math.random() * units.length)];
    const timeOffset = Math.floor(Math.random() * 7 * dayMs);
    
    records.push({
      unitId: unit.id,
      type: Math.random() > 0.5 ? 'start' : 'stop',
      timestamp: now - timeOffset,
      reason: reasons[Math.floor(Math.random() * reasons.length)],
      operator: operators[Math.floor(Math.random() * operators.length)],
    });
  }
  
  return records.sort((a, b) => b.timestamp - a.timestamp);
};

export const generateHistoricalOutput = (units, days = 7) => {
  const records = [];
  const now = Date.now();
  const interval = 15 * 60 * 1000;
  const points = (days * 24 * 60) / 15;
  
  units.forEach(unit => {
    for (let i = 0; i < points; i++) {
      const timestamp = now - (points - i) * interval;
      const hour = new Date(timestamp).getHours();
      const isPeak = (hour >= 8 && hour <= 12) || (hour >= 18 && hour <= 22);
      
      let power = 0;
      if (unit.status === 'running') {
        const baseOutput = unit.capacity * (isPeak ? 0.85 : 0.6);
        const fluctuation = baseOutput * (Math.random() * 0.2 - 0.1);
        power = Math.max(0, Math.min(unit.capacity, baseOutput + fluctuation));
      }
      
      records.push({
        unitId: unit.id,
        timestamp,
        power: Math.round(power * 100) / 100,
        region: unit.region,
      });
    }
  });
  
  return records;
};

export const generateWeatherData = (region, timestamp) => {
  const month = new Date(timestamp).getMonth();
  const isSummer = month >= 5 && month <= 8;
  const isWinter = month >= 11 || month <= 1;
  
  let baseTemp = isSummer ? 28 : isWinter ? 0 : 15;
  let baseWind = 3 + Math.random() * 5;
  let baseSolar = (month >= 3 && month <= 9) ? 600 + Math.random() * 400 : 300 + Math.random() * 300;
  
  return {
    region,
    timestamp,
    windSpeed: Math.round((baseWind + Math.random() * 2 - 1) * 10) / 10,
    solarRadiation: Math.round(baseSolar + Math.random() * 200 - 100),
    temperature: Math.round((baseTemp + Math.random() * 6 - 3) * 10) / 10,
    humidity: Math.round(40 + Math.random() * 40),
  };
};

export const generateForecast = (region, hours = 72) => {
  const now = Date.now();
  const interval = 60 * 60 * 1000;
  const loadForecast = [];
  const generationForecast = [];
  
  for (let i = 0; i < hours; i++) {
    const timestamp = now + i * interval;
    const hour = new Date(timestamp).getHours();
    const dayOfWeek = new Date(timestamp).getDay();
    const isWorkday = dayOfWeek >= 1 && dayOfWeek <= 5;
    const isPeak = (hour >= 8 && hour <= 12) || (hour >= 18 && hour <= 22);
    
    const baseLoad = 8000 + Math.random() * 4000;
    const loadMultiplier = isPeak ? 1.2 : isWorkday ? 1.0 : 0.85;
    const forecastLoad = baseLoad * loadMultiplier * (0.95 + Math.random() * 0.1);
    
    const baseGeneration = 9000 + Math.random() * 3000;
    const forecastGeneration = baseGeneration * loadMultiplier * (0.95 + Math.random() * 0.1);
    
    loadForecast.push({
      region,
      timestamp,
      forecastLoad: Math.round(forecastLoad),
      actualLoad: i < 24 ? Math.round(forecastLoad * (0.95 + Math.random() * 0.1)) : undefined,
      deviation: i < 24 ? Math.round((Math.random() * 0.08 - 0.04) * 10000) / 10000 : undefined,
    });
    
    generationForecast.push({
      region,
      timestamp,
      forecastGeneration: Math.round(forecastGeneration),
    });
  }
  
  return { loadForecast, generationForecast };
};

export const generateHistoricalMetrics = (region, days = 30) => {
  const now = Date.now();
  const interval = 60 * 60 * 1000;
  const points = days * 24;
  const metrics = [];
  
  for (let i = 0; i < points; i++) {
    const timestamp = now - (points - i) * interval;
    const hour = new Date(timestamp).getHours();
    const isPeak = (hour >= 8 && hour <= 12) || (hour >= 18 && hour <= 22);
    
    const basePrice = isPeak ? 400 : 320;
    const baseRatio = isPeak ? 1.02 : 1.15;
    
    metrics.push({
      region,
      timestamp,
      realTimePrice: Math.round((basePrice + (Math.random() - 0.5) * 80) * 100) / 100,
      supplyDemandRatio: Math.round((baseRatio + (Math.random() - 0.5) * 0.1) * 1000) / 1000,
      frequencyDeviation: Math.round((Math.random() - 0.5) * 0.15 * 1000) / 1000,
      priceVolatility: Math.round(Math.random() * 0.1 * 10000) / 10000,
      totalLoad: Math.round(6000 + Math.random() * 6000),
      totalGeneration: Math.round(6500 + Math.random() * 6000),
    });
  }
  
  return metrics;
};
