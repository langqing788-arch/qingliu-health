import { describe, expect, it } from 'vitest';
import { DEFAULT_GOALS, type HealthRecord } from '../types/health';
import {
  computeHabitCorrelations,
  computePersonalBaseline,
  computeTrendForecast,
  computeWindowStats,
  generateHealthInsights,
} from '../utils/analytics';
import { combineDateKeyAndTime, toLocalDateKey } from '../utils/date';
import { generateSampleCheckins, generateSampleRecords } from '../utils/demoData';

describe('analytics safety & missing-data boundaries', () => {
  it('never treats missing days as zero when computing window averages', () => {
    const fixedNow = new Date(2026, 11, 13, 12, 0, 0);
    const todayKey = toLocalDateKey(fixedNow);
    const yesterday = new Date(fixedNow);
    yesterday.setDate(fixedNow.getDate() - 1);
    const yestKey = toLocalDateKey(yesterday);

    const records: HealthRecord[] = [
      {
        id: 'h1',
        type: 'hydration',
        dateKey: todayKey,
        timestamp: combineDateKeyAndTime(todayKey, '09:00'),
        amountMl: 2000,
        drinkType: 'water',
        createdAt: fixedNow.toISOString(),
        updatedAt: fixedNow.toISOString(),
      },
      {
        id: 'h2',
        type: 'hydration',
        dateKey: yestKey,
        timestamp: combineDateKeyAndTime(yestKey, '09:00'),
        amountMl: 1600,
        drinkType: 'water',
        createdAt: fixedNow.toISOString(),
        updatedAt: fixedNow.toISOString(),
      },
    ];

    // Across 7-day window, only 2 days have hydration records -> avg must be 1800, NOT 3600/7 = 514!
    const stats7 = computeWindowStats(records, 7, DEFAULT_GOALS, fixedNow);
    expect(stats7.hydrationRecordedDays).toBe(2);
    expect(stats7.avgDailyWaterMl).toBe(1800);
    expect(stats7.avgDailyUrinationCount).toBeNull();
    const missingDays = stats7.series.filter((p) => p.waterMl === null);
    expect(missingDays.length).toBe(5);
  });

  it('hides behavioral trend forecast when recorded days < 14', () => {
    const fixedNow = new Date(2026, 11, 13, 12, 0, 0);
    const records: HealthRecord[] = [];
    for (let i = 0; i < 6; i += 1) {
      const dt = new Date(fixedNow);
      dt.setDate(fixedNow.getDate() - i);
      const dk = toLocalDateKey(dt);
      records.push({
        id: `h-${i}`,
        type: 'hydration',
        dateKey: dk,
        timestamp: combineDateKeyAndTime(dk, '10:00'),
        amountMl: 1800,
        drinkType: 'water',
        createdAt: fixedNow.toISOString(),
        updatedAt: fixedNow.toISOString(),
      });
    }

    const forecast = computeTrendForecast(records, fixedNow);
    expect(forecast.sufficientData).toBe(false);
    expect(forecast.recordedDays).toBe(6);
    expect(forecast.waterTrend.available).toBe(false);
    expect(forecast.ejaculationRhythm.medicalBoundaryNote).toContain('正常排精周期');
  });

  it('unlocks trend forecast and baseline with 24-day sample dataset and preserves uncertainty & non-fixed cycle disclaimer', () => {
    const fixedNow = new Date(2026, 11, 13, 12, 0, 0);
    const sample = generateSampleRecords(fixedNow);

    const baseline = computePersonalBaseline(sample);
    expect(baseline.readyForUrinaryHydration).toBe(true);
    expect(baseline.waterMl).not.toBeNull();
    expect(baseline.urinationCount).not.toBeNull();
    expect(baseline.readyForEjaculation).toBe(true);

    const forecast = computeTrendForecast(sample, fixedNow);
    expect(forecast.sufficientData).toBe(true);
    expect(forecast.waterTrend.available).toBe(true);
    expect(forecast.urinationTrend.available).toBe(true);
    expect(forecast.ejaculationRhythm.available).toBe(true);
    expect(forecast.ejaculationRhythm.medicalBoundaryNote).toContain('不存在固定或统一');
    expect(forecast.globalDisclaimer).toContain('不确定性');
  });

  it('triggers medical red-flag alerts for hematuria and persistent pain without disease probability percentages', () => {
    const fixedNow = new Date(2026, 11, 13, 12, 0, 0);
    const dk = toLocalDateKey(fixedNow);
    const records: HealthRecord[] = [
      {
        id: 'u1',
        type: 'urination',
        dateKey: dk,
        timestamp: combineDateKeyAndTime(dk, '08:00'),
        volumeMl: 200,
        color: 'pink_red',
        clarity: 'slightly_cloudy',
        foam: 'none',
        isNocturia: false,
        symptoms: ['visible_hematuria', 'dysuria'],
        createdAt: fixedNow.toISOString(),
        updatedAt: fixedNow.toISOString(),
      },
      {
        id: 'u2',
        type: 'urination',
        dateKey: dk,
        timestamp: combineDateKeyAndTime(dk, '11:00'),
        volumeMl: 180,
        color: 'yellow',
        clarity: 'clear',
        foam: 'none',
        isNocturia: false,
        symptoms: ['dysuria'],
        createdAt: fixedNow.toISOString(),
        updatedAt: fixedNow.toISOString(),
      },
    ];

    const insights = generateHealthInsights(records, DEFAULT_GOALS, fixedNow);
    const ids = insights.map((i) => i.id);
    expect(ids).toContain('redflag-hematuria');
    expect(ids).toContain('redflag-persistent-pain');

    // Ensure no disease probability percentage claims appear anywhere
    for (const insight of insights) {
      const text = `${insight.title} ${insight.summary} ${insight.guidance}`;
      expect(text).not.toMatch(/\d+%\s*(概率|可能患|风险)/);
    }
  });

  it('computes personal habit-nocturia observations only when sufficient days exist in both groups', () => {
    const fixedNow = new Date(2026, 11, 13, 12, 0, 0);
    const sampleRecords = generateSampleRecords(fixedNow);
    const sampleCheckins = generateSampleCheckins(fixedNow);

    const obs = computeHabitCorrelations(sampleRecords, sampleCheckins);
    expect(obs.length).toBeGreaterThan(0);
    const lateCaffeine = obs.find((o) => o.habit === 'caffeine_late');
    expect(lateCaffeine).toBeDefined();
    expect(lateCaffeine!.avgNocturiaWith).toBeGreaterThan(lateCaffeine!.avgNocturiaWithout);
  });
});
