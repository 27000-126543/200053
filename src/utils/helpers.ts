import dayjs from 'dayjs';
import { Region, RegionMetrics } from '@/types';
import { REGIONS } from './constants';

export const formatPrice = (price: number): string => {
  return `¥${price.toFixed(2)}/MWh`;
};

export const formatPower = (power: number): string => {
  if (power >= 1000) {
    return `${(power / 1000).toFixed(2)} GW`;
  }
  return `${power.toFixed(2)} MW`;
};

export const formatRatio = (ratio: number): string => {
  return `${ratio.toFixed(3)}`;
};

export const formatTime = (timestamp: number, format = 'YYYY-MM-DD HH:mm:ss'): string => {
  return dayjs(timestamp).format(format);
};

export const formatDate = (timestamp: number): string => {
  return dayjs(timestamp).format('YYYY-MM-DD');
};

export const calculateVolatility = (prices: number[]): number => {
  if (prices.length < 2) return 0;
  const returns = [];
  for (let i = 1; i < prices.length; i++) {
    returns.push((prices[i] - prices[i - 1]) / prices[i - 1]);
  }
  const avg = returns.reduce((a, b) => a + b, 0) / returns.length;
  const variance = returns.reduce((a, b) => a + Math.pow(b - avg, 2), 0) / returns.length;
  return Math.sqrt(variance);
};

export const normalizeValue = (value: number, min: number, max: number): number => {
  if (max === min) return 0.5;
  return Math.max(0, Math.min(1, (value - min) / (max - min)));
};

export const cleanData = <T extends Record<string, any>>(
  data: T[],
  fields: (keyof T)[],
): T[] => {
  return data.filter(item => {
    return fields.every(field => {
      const value = item[field];
      return value !== null && value !== undefined && value !== '';
    });
  });
};

export const aggregateByRegionAndTime = (
  records: { region: Region; timestamp: number; [key: string]: any }[],
  timeInterval: number,
  aggregator: (group: any[]) => any,
): RegionMetrics[] => {
  const groups = new Map<string, any[]>();

  records.forEach(record => {
    const timeBucket = Math.floor(record.timestamp / timeInterval) * timeInterval;
    const key = `${record.region}-${timeBucket}`;
    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key)!.push(record);
  });

  const result: RegionMetrics[] = [];
  groups.forEach((group, key) => {
    const [region, timestampStr] = key.split('-');
    const aggregated = aggregator(group);
    result.push({
      region: region as Region,
      timestamp: parseInt(timestampStr),
      ...aggregated,
    });
  });

  return result;
};

export const generateTimeSlots = (start: number, hours: number, interval: number): number[] => {
  const slots: number[] = [];
  const intervalMs = interval * 60 * 1000;
  for (let i = 0; i < (hours * 60) / interval; i++) {
    slots.push(start + i * intervalMs);
  }
  return slots;
};

export const getRegionName = (region: Region): string => region;

export const getAllRegions = (): Region[] => [...REGIONS];

export const generateId = (): string => {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
};

export const debounce = <T extends (...args: any[]) => any>(
  func: T,
  wait: number,
): ((...args: Parameters<T>) => void) => {
  let timeout: NodeJS.Timeout;
  return (...args: Parameters<T>) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
};

export const throttle = <T extends (...args: any[]) => any>(
  func: T,
  limit: number,
): ((...args: Parameters<T>) => void) => {
  let inThrottle: boolean;
  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => (inThrottle = false), limit);
    }
  };
};
