export type Region = '华北' | '华东' | '华中' | '华南' | '西北' | '西南' | '东北';

export type PermissionLevel = 'group' | 'region' | 'unit';

export type UnitType = '火电' | '水电' | '风电' | '光伏' | '核电' | '燃气';

export type AlertLevel = 'level1' | 'level2';

export type AlertStatus = 'pending' | 'confirmed' | 'processing' | 'resolved' | 'escalated';

export type ApprovalStatus = 'pending' | 'trader_confirmed' | 'deputy_approved' | 'director_filed' | 'rejected';

export interface Unit {
  id: string;
  name: string;
  region: Region;
  plantName: string;
  type: UnitType;
  capacity: number;
  currentPower: number;
  status: 'running' | 'stopped' | 'maintenance';
  efficiency: number;
}

export interface Substation {
  id: string;
  name: string;
  region: Region;
  busVoltage: number;
  voltageLevel: string;
}

export interface MarketBid {
  id: string;
  region: Region;
  unitId: string;
  price: number;
  quantity: number;
  timestamp: number;
  bidType: 'buy' | 'sell';
}

export interface DispatchOrder {
  id: string;
  region: Region;
  unitId: string;
  orderType: 'increase' | 'decrease' | 'start' | 'stop';
  targetPower: number;
  timestamp: number;
  operator: string;
}

export interface RegionMetrics {
  region: Region;
  timestamp: number;
  realTimePrice: number;
  supplyDemandRatio: number;
  frequencyDeviation: number;
  priceVolatility: number;
  totalLoad: number;
  totalGeneration: number;
}

export interface UnitOutputRecord {
  unitId: string;
  timestamp: number;
  power: number;
  region: Region;
}

export interface UnitOperationRecord {
  unitId: string;
  type: 'start' | 'stop';
  timestamp: number;
  reason: string;
  operator: string;
}

export interface MaintenanceRecord {
  unitId: string;
  startTime: number;
  endTime: number;
  type: 'planned' | 'unplanned';
  description: string;
  status: 'scheduled' | 'in_progress' | 'completed';
}

export interface WeatherData {
  region: Region;
  timestamp: number;
  windSpeed: number;
  solarRadiation: number;
  temperature: number;
  humidity: number;
}

export interface LoadForecast {
  region: Region;
  timestamp: number;
  forecastLoad: number;
  actualLoad?: number;
  deviation?: number;
}

export interface GenerationForecast {
  region: Region;
  timestamp: number;
  forecastGeneration: number;
  unitId?: string;
}

export interface Alert {
  id: string;
  region: Region;
  level: AlertLevel;
  type: 'supply_demand' | 'price_volatility';
  metric: string;
  value: number;
  threshold: number;
  timestamp: number;
  status: AlertStatus;
  ackBy?: string;
  ackTime?: number;
  escalationTime?: number;
}

export interface ApprovalWorkflow {
  id: string;
  alertId: string;
  region: Region;
  type: 'price_strategy' | 'emergency_purchase';
  description: string;
  status: ApprovalStatus;
  createdAt: number;
  traderConfirmation?: { by: string; time: number; comment?: string };
  deputyApproval?: { by: string; time: number; comment?: string };
  directorFiling?: { by: string; time: number; comment?: string };
  rejectedBy?: string;
  rejectedAt?: number;
  rejectReason?: string;
  adjustmentPlan?: {
    priceAdjustment?: number;
    purchaseQuantity?: number;
    targetRegion?: Region;
  };
}

export interface User {
  id: string;
  name: string;
  role: 'trader' | 'dispatcher' | 'deputy_director' | 'market_director' | 'admin';
  permissionLevel: PermissionLevel;
  regions: Region[];
  unitIds?: string[];
}

export interface WeeklyReport {
  id: string;
  weekStart: number;
  weekEnd: number;
  region: Region | 'all';
  priceTrend: { date: string; avgPrice: number }[];
  supplyDemandStats: { region: Region; avgRatio: number; peakRatio: number; valleyRatio: number }[];
  unitUtilization: { unitId: string; unitName: string; hours: number; capacity: number }[];
  reserveRate: number;
  recommendations: {
    priceStrategy: string;
    maintenanceSchedule: string;
  };
  comparisonWithLastWeek: {
    priceChange: number;
    utilizationChange: number;
    reserveChange: number;
  };
}

export interface Recommendation {
  id: string;
  type: 'peak_shaving' | 'cross_region_purchase';
  region: Region;
  priority: 'high' | 'medium' | 'low';
  description: string;
  unitIds?: string[];
  targetRegion?: Region;
  quantity?: number;
  estimatedCost?: number;
  timestamp: number;
}
