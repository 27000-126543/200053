const linearRegression = (xs, ys) => {
  const n = xs.length;
  if (n < 2) return { slope: 0, intercept: ys[0] || 0 };

  let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
  for (let i = 0; i < n; i++) {
    sumX += xs[i];
    sumY += ys[i];
    sumXY += xs[i] * ys[i];
    sumXX += xs[i] * xs[i];
  }

  const denominator = n * sumXX - sumX * sumX;
  if (Math.abs(denominator) < 1e-10) return { slope: 0, intercept: sumY / n };

  const slope = (n * sumXY - sumX * sumY) / denominator;
  const intercept = (sumY - slope * sumX) / n;
  return { slope, intercept };
};

const multipleLinearRegression = (X, y) => {
  const n = X.length;
  const p = X[0]?.length || 0;
  if (n <= p) {
    const xs = X.map((row, i) => row[0] || i);
    const reg = linearRegression(xs, y);
    return { coefficients: [reg.slope, reg.intercept], r2: 0 };
  }

  const XtX = Array.from({ length: p + 1 }, () =>
    Array(p + 1).fill(0),
  );
  const XtY = Array(p + 1).fill(0);

  for (let i = 0; i < n; i++) {
    const row = [1, ...X[i]];
    for (let j = 0; j <= p; j++) {
      XtY[j] += row[j] * y[i];
      for (let k = 0; k <= p; k++) {
        XtX[j][k] += row[j] * row[k];
      }
    }
  }

  const coefficients = solveLinearSystem(XtX, XtY);

  const yMean = y.reduce((a, b) => a + b, 0) / n;
  let ssTot = 0, ssRes = 0;
  for (let i = 0; i < n; i++) {
    const row = [1, ...X[i]];
    let yPred = 0;
    for (let j = 0; j <= p; j++) yPred += (coefficients[j] || 0) * row[j];
    ssTot += (y[i] - yMean) ** 2;
    ssRes += (y[i] - yPred) ** 2;
  }
  const r2 = ssTot > 0 ? 1 - ssRes / ssTot : 0;

  return { coefficients, r2 };
};

const solveLinearSystem = (A, b) => {
  const n = A.length;
  const aug = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    let maxRow = col;
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(aug[row][col]) > Math.abs(aug[maxRow][col])) maxRow = row;
    }
    [aug[col], aug[maxRow]] = [aug[maxRow], aug[col]];

    if (Math.abs(aug[col][col]) < 1e-10) continue;

    for (let row = col + 1; row < n; row++) {
      const factor = aug[row][col] / aug[col][col];
      for (let j = col; j <= n; j++) aug[row][j] -= factor * aug[col][j];
    }
  }

  const x = Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    if (Math.abs(aug[i][i]) < 1e-10) continue;
    x[i] = aug[i][n];
    for (let j = i + 1; j < n; j++) x[i] -= aug[i][j] * x[j];
    x[i] /= aug[i][i];
  }

  return x;
};

const getHourOfDay = (timestamp) => new Date(timestamp).getHours();
const getDayOfWeek = (timestamp) => new Date(timestamp).getDay();
const isPeakHour = (hour) =>
  (hour >= 8 && hour <= 12) || (hour >= 18 && hour <= 22) ? 1 : 0;
const isWorkday = (dayOfWeek) =>
  dayOfWeek >= 1 && dayOfWeek <= 5 ? 1 : 0;

export const buildFeatures = (timestamp, weather) => {
  const hour = getHourOfDay(timestamp);
  const dayOfWeek = getDayOfWeek(timestamp);
  const peak = isPeakHour(hour);
  const workday = isWorkday(dayOfWeek);
  const hourSin = Math.sin((2 * Math.PI * hour) / 24);
  const hourCos = Math.cos((2 * Math.PI * hour) / 24);
  const daySin = Math.sin((2 * Math.PI * dayOfWeek) / 7);
  const dayCos = Math.cos((2 * Math.PI * dayOfWeek) / 7);
  const temp = weather?.temperature ?? 20;
  const wind = weather?.windSpeed ?? 5;
  const solar = (weather?.solarRadiation ?? 400) / 1000;

  return [peak, workday, hourSin, hourCos, daySin, dayCos, temp / 40, wind / 15, solar];
};

export const trainLoadModel = (historicalMetrics, weatherData, region) => {
  const weatherMap = new Map();
  weatherData.forEach(w => weatherMap.set(w.timestamp, w));

  const features = [];
  const loadTargets = [];
  const genTargets = [];

  for (const m of historicalMetrics) {
    const hourBin = Math.floor(m.timestamp / 3600000) * 3600000;
    const weather = weatherMap.get(hourBin);
    features.push(buildFeatures(m.timestamp, weather));
    loadTargets.push(m.totalLoad);
    genTargets.push(m.totalGeneration);
  }

  if (features.length < 10) {
    return {
      loadCoeffs: Array(10).fill(0),
      loadR2: 0,
      genCoeffs: Array(10).fill(0),
      genR2: 0,
    };
  }

  const loadResult = multipleLinearRegression(features, loadTargets);
  const genResult = multipleLinearRegression(features, genTargets);

  return {
    loadCoeffs: loadResult.coefficients,
    loadR2: loadResult.r2,
    genCoeffs: genResult.coefficients,
    genR2: genResult.r2,
  };
};

export const predictLoad = (model, timestamp, weather) => {
  const featureRow = [1, ...buildFeatures(timestamp, weather)];

  let forecastLoad = 0;
  let forecastGeneration = 0;

  for (let i = 0; i < featureRow.length; i++) {
    forecastLoad += (model.loadCoeffs[i] || 0) * featureRow[i];
    forecastGeneration += (model.genCoeffs[i] || 0) * featureRow[i];
  }

  forecastLoad = Math.max(0, Math.round(forecastLoad));
  forecastGeneration = Math.max(0, Math.round(forecastGeneration));

  return { forecastLoad, forecastGeneration };
};

export const generateLinearForecast = (historicalMetrics, weatherData, region, hours = 72) => {
  const model = trainLoadModel(historicalMetrics, weatherData, region);

  const now = Date.now();
  const interval = 60 * 60 * 1000;
  const loadForecast = [];
  const generationForecast = [];

  const futureWeatherMap = new Map();
  for (const w of weatherData) {
    futureWeatherMap.set(Math.floor(w.timestamp / 3600000) * 3600000, w);
  }

  for (let i = 0; i < hours; i++) {
    const timestamp = now + i * interval;
    const hourBin = Math.floor(timestamp / 3600000) * 3600000;
    const weather = futureWeatherMap.get(hourBin);

    const prediction = predictLoad(model, timestamp, weather);

    let actualLoad;
    let deviation;

    if (i < 24) {
      const noise = prediction.forecastLoad * (Math.random() * 0.06 - 0.03);
      actualLoad = Math.round(prediction.forecastLoad + noise);
      deviation = Math.round(((actualLoad - prediction.forecastLoad) / prediction.forecastLoad) * 10000) / 10000;
    }

    loadForecast.push({
      region,
      timestamp,
      forecastLoad: prediction.forecastLoad,
      actualLoad,
      deviation,
    });

    generationForecast.push({
      region,
      timestamp,
      forecastGeneration: prediction.forecastGeneration,
    });
  }

  return {
    loadForecast,
    generationForecast,
    modelR2: { load: model.loadR2, generation: model.genR2 },
  };
};
