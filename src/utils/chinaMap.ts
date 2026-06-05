import * as echarts from 'echarts';
import chinaMapData from '@/assets/chinaMap.json';

export const REGION_PROVINCE_MAP: Record<string, string[]> = {
  '华北': ['北京', '天津', '河北', '山西', '内蒙古'],
  '华东': ['上海', '江苏', '浙江', '安徽', '福建', '江西', '山东'],
  '华中': ['河南', '湖北', '湖南'],
  '华南': ['广东', '广西', '海南'],
  '西北': ['陕西', '甘肃', '青海', '宁夏', '新疆'],
  '西南': ['重庆', '四川', '贵州', '云南', '西藏'],
  '东北': ['辽宁', '吉林', '黑龙江'],
};

let mapRegistered = false;

export const ensureChinaMap = async (): Promise<void> => {
  if (mapRegistered) return;

  try {
    const geoJson = chinaMapData as any;

    const processedFeatures = geoJson.features.map((f: any) => ({
      ...f,
      properties: {
        ...f.properties,
        region: getRegionByProvince(f.properties.name),
      },
    }));

    const processedGeoJson = { ...geoJson, features: processedFeatures };
    echarts.registerMap('china', processedGeoJson as any);
    mapRegistered = true;
  } catch (e) {
    console.error('Failed to load China map GeoJSON:', e);
    throw e;
  }
};

export const getRegionByProvince = (provinceName: string): string | null => {
  for (const [region, provinces] of Object.entries(REGION_PROVINCE_MAP)) {
    if (provinces.some(p => provinceName.startsWith(p))) {
      return region;
    }
  }
  return null;
};

export const provinceToRegionPrice = (
  regionMetrics: Array<{ region: string; realTimePrice: number }>,
): Array<{ name: string; value: number }> => {
  const result: Array<{ name: string; value: number }> = [];

  for (const [region, provinces] of Object.entries(REGION_PROVINCE_MAP)) {
    const metric = regionMetrics.find(m => m.region === region);
    const price = metric?.realTimePrice ?? 0;

    for (const province of provinces) {
      result.push({ name: province, value: price });
    }
  }

  return result;
};
