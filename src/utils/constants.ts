import { Region, UnitType } from '@/types';

export const REGIONS: Region[] = ['华北', '华东', '华中', '华南', '西北', '西南', '东北'];

export const REGION_COORDINATES: Record<Region, [number, number]> = {
  '华北': [116.46, 39.92],
  '华东': [121.47, 31.23],
  '华中': [114.31, 30.52],
  '华南': [113.23, 23.16],
  '西北': [108.95, 34.27],
  '西南': [104.06, 30.67],
  '东北': [123.43, 41.80],
};

export const REGION_COLORS: Record<Region, string> = {
  '华北': '#FF6B6B',
  '华东': '#4ECDC4',
  '华中': '#45B7D1',
  '华南': '#96CEB4',
  '西北': '#FFEAA7',
  '西南': '#DDA0DD',
  '东北': '#98D8C8',
};

export const UNIT_TYPES: UnitType[] = ['火电', '水电', '风电', '光伏', '核电', '燃气'];

export const UNIT_TYPE_COLORS: Record<UnitType, string> = {
  '火电': '#E74C3C',
  '水电': '#3498DB',
  '风电': '#2ECC71',
  '光伏': '#F39C12',
  '核电': '#9B59B6',
  '燃气': '#1ABC9C',
};

export const THRESHOLDS = {
  SUPPLY_DEMAND_RATIO_MIN: 1.05,
  PRICE_VOLATILITY_MAX: 0.15,
  FORECAST_DEVIATION_MAX: 0.05,
  LEVEL1_DURATION: 30 * 60 * 1000,
  LEVEL2_ESCALATION_TIME: 60 * 60 * 1000,
};

export const PRICE_RANGE = {
  MIN: 200,
  MAX: 500,
  WARNING_HIGH: 450,
  WARNING_LOW: 250,
};

export const FREQUENCY_RANGE = {
  NOMINAL: 50,
  DEVIATION_MAX: 0.2,
  WARNING_MAX: 0.1,
};
