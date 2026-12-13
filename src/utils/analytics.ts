import {
  HABIT_LABELS,
  type DailyCheckin,
  type DailyHabitTag,
  type EjaculationRecord,
  type HealthRecord,
  type HydrationRecord,
  type UrinationRecord,
  type UrineColorLevel,
  type UserGoals,
} from '../types/health';
import { daysBetweenIso, getWindowDateKeys } from './date';

export type StatsWindow = 7 | 30 | 90;

export interface DailySeriesPoint {
  dateKey: string;
  hasAnyRecord: boolean;
  // Null means NO records of this category were logged on that day (missing data != 0)
  waterMl: number | null;
  urinationCount: number | null;
  urineVolumeMl: number | null;
  nocturiaCount: number | null;
  ejaculationCount: number | null;
  hasAlertSymptom: boolean;
  maxColorSeverity: number | null;
}

export interface WindowStats {
  windowDays: StatsWindow;
  totalRecordedDays: number;
  coverageRate: number; // 0..1
  hydrationRecordedDays: number;
  urinationRecordedDays: number;
  ejaculationEventCount: number;
  avgDailyWaterMl: number | null;
  avgDailyUrinationCount: number | null;
  avgDailyUrineVolumeMl: number | null;
  avgNocturiaOnRecordedDays: number | null;
  ejaculationMedianIntervalDays: number | null;
  goalMetWaterDays: number;
  colorDistribution: Record<UrineColorLevel, number>;
  persistentFoamCount: number;
  symptomCounts: Record<string, number>;
  series: DailySeriesPoint[];
}

export interface RangeMetric {
  median: number;
  p25: number;
  p75: number;
  sampleSize: number;
}

export interface PersonalBaseline {
  readyForUrinaryHydration: boolean;
  urinaryDaysCount: number;
  urinaryDaysRequired: number;
  hydrationDaysCount: number;
  hydrationDaysRequired: number;
  waterMl: RangeMetric | null;
  urinationCount: RangeMetric | null;
  nocturiaCount: RangeMetric | null;
  readyForEjaculation: boolean;
  ejaculationIntervalsCount: number;
  ejaculationIntervalsRequired: number;
  ejaculationIntervalDays: RangeMetric | null;
}

export type InsightSeverity = 'urgent' | 'caution' | 'observe' | 'positive';

export interface HealthInsight {
  id: string;
  severity: InsightSeverity;
  title: string;
  summary: string;
  guidance: string;
  evidenceNote: string;
  isMedicalAlert: boolean;
}

export interface TrendForecast {
  sufficientData: boolean;
  recordedDays: number;
  requiredDays: number;
  waterTrend: {
    available: boolean;
    direction: 'up' | 'down' | 'stable';
    projectedDailyRangeMl: [number, number] | null;
    note: string;
  };
  urinationTrend: {
    available: boolean;
    direction: 'up' | 'down' | 'stable';
    projectedDailyRangeCount: [number, number] | null;
    note: string;
  };
  ejaculationRhythm: {
    available: boolean;
    intervalRangeDays: [number, number] | null;
    daysSinceLast: number | null;
    uncertaintyNote: string;
    medicalBoundaryNote: string;
  };
  globalDisclaimer: string;
}

export const COLOR_SEVERITY: Record<UrineColorLevel, number> = {
  clear: 1,
  pale_straw: 2,
  light_yellow: 3,
  yellow: 4,
  amber: 5,
  dark_amber: 6,
  pink_red: 7,
  brown_cloudy: 8,
};

export function quantile(sortedAsc: number[], q: number): number {
  if (sortedAsc.length === 0) return 0;
  if (sortedAsc.length === 1) return sortedAsc[0];
  const pos = (sortedAsc.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  const next = sortedAsc[base + 1] ?? sortedAsc[base];
  return sortedAsc[base] + rest * (next - sortedAsc[base]);
}

function buildRangeMetric(values: number[]): RangeMetric | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return {
    median: round1(quantile(sorted, 0.5)),
    p25: round1(quantile(sorted, 0.25)),
    p75: round1(quantile(sorted, 0.75)),
    sampleSize: sorted.length,
  };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function isAlertUrination(r: UrinationRecord): boolean {
  return (
    r.color === 'pink_red' ||
    r.color === 'brown_cloudy' ||
    r.foam === 'persistent' ||
    r.symptoms.includes('visible_hematuria') ||
    r.symptoms.includes('dysuria') ||
    r.symptoms.includes('flank_pelvic_pain')
  );
}

export function isAlertEjaculation(r: EjaculationRecord): boolean {
  return r.symptoms.includes('hematospermia') || r.symptoms.includes('pain');
}

export function computeWindowStats(
  records: HealthRecord[],
  windowDays: StatsWindow,
  goals: UserGoals,
  now: Date = new Date()
): WindowStats {
  const dateKeys = getWindowDateKeys(windowDays, now);
  const keySet = new Set(dateKeys);

  const byDate = new Map<string, HealthRecord[]>();
  for (const r of records) {
    if (!keySet.has(r.dateKey)) continue;
    const arr = byDate.get(r.dateKey) ?? [];
    arr.push(r);
    byDate.set(r.dateKey, arr);
  }

  const colorDistribution: Record<UrineColorLevel, number> = {
    clear: 0,
    pale_straw: 0,
    light_yellow: 0,
    yellow: 0,
    amber: 0,
    dark_amber: 0,
    pink_red: 0,
    brown_cloudy: 0,
  };
  const symptomCounts: Record<string, number> = {};
  let persistentFoamCount = 0;

  let totalRecordedDays = 0;
  let hydrationRecordedDays = 0;
  let urinationRecordedDays = 0;
  let totalWaterMl = 0;
  let totalUrinationCount = 0;
  let totalUrineVolumeMl = 0;
  let totalNocturia = 0;
  let goalMetWaterDays = 0;

  const ejaculationsInWindow: EjaculationRecord[] = [];
  const series: DailySeriesPoint[] = [];

  for (const dateKey of dateKeys) {
    const dayRecords = byDate.get(dateKey) ?? [];
    if (dayRecords.length > 0) totalRecordedDays += 1;

    const hydrations = dayRecords.filter((r): r is HydrationRecord => r.type === 'hydration');
    const urinations = dayRecords.filter((r): r is UrinationRecord => r.type === 'urination');
    const ejaculations = dayRecords.filter((r): r is EjaculationRecord => r.type === 'ejaculation');

    ejaculationsInWindow.push(...ejaculations);

    let waterMl: number | null = null;
    if (hydrations.length > 0) {
      hydrationRecordedDays += 1;
      waterMl = hydrations.reduce((sum, h) => sum + h.amountMl, 0);
      totalWaterMl += waterMl;
      if (waterMl >= goals.dailyWaterMl) goalMetWaterDays += 1;
    }

    let urinationCount: number | null = null;
    let urineVolumeMl: number | null = null;
    let nocturiaCount: number | null = null;
    let maxColorSeverity: number | null = null;
    let hasAlertSymptom = false;

    if (urinations.length > 0) {
      urinationRecordedDays += 1;
      urinationCount = urinations.length;
      urineVolumeMl = urinations.reduce((sum, u) => sum + u.volumeMl, 0);
      nocturiaCount = urinations.filter((u) => u.isNocturia).length;
      totalUrinationCount += urinationCount;
      totalUrineVolumeMl += urineVolumeMl;
      totalNocturia += nocturiaCount;

      for (const u of urinations) {
        colorDistribution[u.color] = (colorDistribution[u.color] ?? 0) + 1;
        const sev = COLOR_SEVERITY[u.color];
        if (maxColorSeverity === null || sev > maxColorSeverity) {
          maxColorSeverity = sev;
        }
        if (u.foam === 'persistent') persistentFoamCount += 1;
        if (isAlertUrination(u)) hasAlertSymptom = true;
        for (const sym of u.symptoms) {
          symptomCounts[sym] = (symptomCounts[sym] ?? 0) + 1;
        }
      }
    }

    for (const e of ejaculations) {
      if (isAlertEjaculation(e)) hasAlertSymptom = true;
      for (const sym of e.symptoms) {
        if (sym !== 'none') {
          symptomCounts[`ejac_${sym}`] = (symptomCounts[`ejac_${sym}`] ?? 0) + 1;
        }
      }
    }

    series.push({
      dateKey,
      hasAnyRecord: dayRecords.length > 0,
      waterMl,
      urinationCount,
      urineVolumeMl,
      nocturiaCount,
      ejaculationCount: ejaculations.length > 0 ? ejaculations.length : null,
      hasAlertSymptom,
      maxColorSeverity,
    });
  }

  // Ejaculation interval median within window (only when >= 2 events)
  const sortedEjac = [...ejaculationsInWindow].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  const intervals: number[] = [];
  for (let i = 1; i < sortedEjac.length; i += 1) {
    intervals.push(daysBetweenIso(sortedEjac[i - 1].timestamp, sortedEjac[i].timestamp));
  }
  const ejaculationMedianIntervalDays =
    intervals.length > 0 ? round1(quantile([...intervals].sort((a, b) => a - b), 0.5)) : null;

  return {
    windowDays,
    totalRecordedDays,
    coverageRate: totalRecordedDays / windowDays,
    hydrationRecordedDays,
    urinationRecordedDays,
    ejaculationEventCount: ejaculationsInWindow.length,
    avgDailyWaterMl: hydrationRecordedDays > 0 ? Math.round(totalWaterMl / hydrationRecordedDays) : null,
    avgDailyUrinationCount:
      urinationRecordedDays > 0 ? round1(totalUrinationCount / urinationRecordedDays) : null,
    avgDailyUrineVolumeMl:
      urinationRecordedDays > 0 ? Math.round(totalUrineVolumeMl / urinationRecordedDays) : null,
    avgNocturiaOnRecordedDays:
      urinationRecordedDays > 0 ? round1(totalNocturia / urinationRecordedDays) : null,
    ejaculationMedianIntervalDays,
    goalMetWaterDays,
    colorDistribution,
    persistentFoamCount,
    symptomCounts,
    series,
  };
}

export function computePersonalBaseline(records: HealthRecord[]): PersonalBaseline {
  const hydrationByDay = new Map<string, number>();
  const urinationCountByDay = new Map<string, number>();
  const nocturiaByDay = new Map<string, number>();
  const ejaculations: EjaculationRecord[] = [];

  for (const r of records) {
    if (r.type === 'hydration') {
      hydrationByDay.set(r.dateKey, (hydrationByDay.get(r.dateKey) ?? 0) + r.amountMl);
    } else if (r.type === 'urination') {
      urinationCountByDay.set(r.dateKey, (urinationCountByDay.get(r.dateKey) ?? 0) + 1);
      nocturiaByDay.set(r.dateKey, (nocturiaByDay.get(r.dateKey) ?? 0) + (r.isNocturia ? 1 : 0));
    } else if (r.type === 'ejaculation') {
      ejaculations.push(r);
    }
  }

  const urinaryDaysRequired = 7;
  const hydrationDaysRequired = 7;
  const ejaculationIntervalsRequired = 4;

  const urinaryValues = Array.from(urinationCountByDay.values());
  const nocturiaValues = Array.from(nocturiaByDay.values());
  const hydrationValues = Array.from(hydrationByDay.values());

  const sortedEjac = [...ejaculations].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  const ejacIntervals: number[] = [];
  for (let i = 1; i < sortedEjac.length; i += 1) {
    const gap = daysBetweenIso(sortedEjac[i - 1].timestamp, sortedEjac[i].timestamp);
    if (gap > 0) ejacIntervals.push(gap);
  }

  const readyForUrinaryHydration =
    urinaryValues.length >= urinaryDaysRequired || hydrationValues.length >= hydrationDaysRequired;

  return {
    readyForUrinaryHydration,
    urinaryDaysCount: urinaryValues.length,
    urinaryDaysRequired,
    hydrationDaysCount: hydrationValues.length,
    hydrationDaysRequired,
    waterMl: hydrationValues.length >= hydrationDaysRequired ? buildRangeMetric(hydrationValues) : null,
    urinationCount:
      urinaryValues.length >= urinaryDaysRequired ? buildRangeMetric(urinaryValues) : null,
    nocturiaCount:
      urinaryValues.length >= urinaryDaysRequired ? buildRangeMetric(nocturiaValues) : null,
    readyForEjaculation: ejacIntervals.length >= ejaculationIntervalsRequired,
    ejaculationIntervalsCount: ejacIntervals.length,
    ejaculationIntervalsRequired,
    ejaculationIntervalDays:
      ejacIntervals.length >= ejaculationIntervalsRequired ? buildRangeMetric(ejacIntervals) : null,
  };
}

export function generateHealthInsights(
  records: HealthRecord[],
  goals: UserGoals,
  now: Date = new Date()
): HealthInsight[] {
  const insights: HealthInsight[] = [];
  const last14Keys = new Set(getWindowDateKeys(14, now));
  const last7Keys = new Set(getWindowDateKeys(7, now));

  const recent14 = records.filter((r) => last14Keys.has(r.dateKey));
  const recent7 = records.filter((r) => last7Keys.has(r.dateKey));

  const urinations14 = recent14.filter((r): r is UrinationRecord => r.type === 'urination');
  const urinations7 = recent7.filter((r): r is UrinationRecord => r.type === 'urination');
  const hydrations7 = recent7.filter((r): r is HydrationRecord => r.type === 'hydration');
  const ejaculations14 = recent14.filter((r): r is EjaculationRecord => r.type === 'ejaculation');

  // 1. Red-flag: Hematuria (pink/red urine or visible hematuria symptom)
  const hematuriaEvents = urinations14.filter(
    (u) => u.color === 'pink_red' || u.symptoms.includes('visible_hematuria')
  );
  if (hematuriaEvents.length > 0) {
    insights.push({
      id: 'redflag-hematuria',
      severity: 'urgent',
      title: '记录到粉红/偏红尿液或血尿提示',
      summary: `近 14 天内有 ${hematuriaEvents.length} 次排尿记录标注了偏红尿色或肉眼血尿。`,
      guidance:
        '若排除火龙果、甜菜根或特定药物染色，无痛或伴痛的血尿均建议尽快前往泌尿外科完成尿常规等专业检查；可使用“就医摘要导出”整理近期记录带给医生参考。',
      evidenceNote: '基于症状记录触发的安全就医提示，非医疗诊断。',
      isMedicalAlert: true,
    });
  }

  // 2. Red-flag: Hematospermia
  const hematospermiaEvents = ejaculations14.filter((e) => e.symptoms.includes('hematospermia'));
  if (hematospermiaEvents.length > 0) {
    insights.push({
      id: 'redflag-hematospermia',
      severity: 'urgent',
      title: '记录到血精 / 精液颜色异常',
      summary: `近 14 天内有 ${hematospermiaEvents.length} 次记录提到精液带血或暗红。`,
      guidance:
        '建议暂停剧烈刺激并预约泌尿外科或男科门诊评估，尤其当伴随排尿不适、疼痛或反复出现时，应及时由医生面诊检查。',
      evidenceNote: '基于症状记录触发的安全就医提示，非医疗诊断。',
      isMedicalAlert: true,
    });
  }

  // 3. Red-flag: Dysuria / pelvic pain / ejaculation pain
  const painEvents = [
    ...urinations14.filter(
      (u) => u.symptoms.includes('dysuria') || u.symptoms.includes('flank_pelvic_pain')
    ),
    ...ejaculations14.filter((e) => e.symptoms.includes('pain')),
  ];
  if (painEvents.length >= 2) {
    insights.push({
      id: 'redflag-persistent-pain',
      severity: 'urgent',
      title: '反复出现排尿痛、射精痛或下腹/腰部不适',
      summary: `近 14 天共记录到 ${painEvents.length} 次疼痛或灼热相关症状。`,
      guidance:
        '持续或反复的疼痛/灼热感需要专业评估；如同时出现发热、寒战或明显排尿困难，请尽快就医，避免自行盲目用药。',
      evidenceNote: '基于近期症状频次触发的就医建议，不构成诊断或概率预测。',
      isMedicalAlert: true,
    });
  } else if (painEvents.length === 1) {
    insights.push({
      id: 'caution-single-pain',
      severity: 'caution',
      title: '近期有 1 次疼痛或灼热不适记录',
      summary: '单次轻度不适可能受短暂刺激或脱水影响，但仍值得继续观察。',
      guidance: '建议保持规律饮水、避免久坐与辛辣刺激；若症状持续超过 24–48 小时或再次出现，请及时咨询医生。',
      evidenceNote: '症状观察提示，非医疗诊断。',
      isMedicalAlert: false,
    });
  }

  // 4. Persistent foam or cloudy/brown urine
  const persistentFoam14 = urinations14.filter((u) => u.foam === 'persistent');
  if (persistentFoam14.length >= 3) {
    insights.push({
      id: 'caution-persistent-foam',
      severity: 'caution',
      title: '多次记录“泡沫较多且久不消散”',
      summary: `近 14 天内有 ${persistentFoam14.length} 次记录出现久不消散的泡沫。`,
      guidance:
        '尿流冲击、尿液浓缩或马桶清洁剂也可能引起泡沫；但若在充分饮水后仍反复出现细密持久泡沫，建议择期做一次尿常规检查确认。',
      evidenceNote: '仅基于记录特征提示，不能替代化验判断。',
      isMedicalAlert: true,
    });
  }

  // 5. Nocturia observation
  const nocturiaByDay = new Map<string, number>();
  for (const u of urinations7) {
    if (u.isNocturia) {
      nocturiaByDay.set(u.dateKey, (nocturiaByDay.get(u.dateKey) ?? 0) + 1);
    }
  }
  const highNocturiaNights = Array.from(nocturiaByDay.values()).filter(
    (c) => c > goals.nocturiaMaxPerNight
  ).length;
  if (highNocturiaNights >= 3) {
    insights.push({
      id: 'observe-nocturia',
      severity: 'observe',
      title: '近期夜尿次数高于您设定的关注阈值',
      summary: `近 7 天中有 ${highNocturiaNights} 晚的夜尿次数超过 ${goals.nocturiaMaxPerNight} 次。`,
      guidance: `可留意是否在 ${goals.eveningCutoffHour}:00 后饮用了较多液体、茶或咖啡；若调整晚间饮水后仍持续影响睡眠，建议记录完整排尿日记后咨询医生。`,
      evidenceNote: '仅统计实际有排尿记录的夜晚，未记录日期不计入。',
      isMedicalAlert: false,
    });
  }

  // 6. Concentrated urine + hydration observation
  const darkUrine7 = urinations7.filter((u) => u.color === 'amber' || u.color === 'dark_amber');
  const hydrationByDay7 = new Map<string, number>();
  for (const h of hydrations7) {
    hydrationByDay7.set(h.dateKey, (hydrationByDay7.get(h.dateKey) ?? 0) + h.amountMl);
  }
  const recordedHydrationVals = Array.from(hydrationByDay7.values());
  const avgWater7 =
    recordedHydrationVals.length > 0
      ? Math.round(recordedHydrationVals.reduce((a, b) => a + b, 0) / recordedHydrationVals.length)
      : null;

  if (darkUrine7.length >= 2) {
    insights.push({
      id: 'observe-dark-urine',
      severity: 'observe',
      title: '近 7 天多次出现琥珀黄或深黄尿液',
      summary:
        avgWater7 !== null
          ? `近 7 天有 ${darkUrine7.length} 次尿色偏深，已记录日均饮水约 ${avgWater7} ml（目标 ${goals.dailyWaterMl} ml）。`
          : `近 7 天有 ${darkUrine7.length} 次尿色偏深，且近期饮水记录较少。`,
      guidance:
        '晨起第一泡尿偏深较常见；若白天也常偏深，可尝试分次少量补充白开水并观察尿色是否转为浅黄。若伴随皮肤/巩膜发黄或持续浓茶色，请及时就医。',
      evidenceNote: '饮水均值仅按有记录日计算，缺测日不按 0 ml 处理。',
      isMedicalAlert: false,
    });
  }

  // 7. Positive feedback when logged and no alerts
  if (insights.length === 0 && recent7.length >= 3) {
    insights.push({
      id: 'positive-steady',
      severity: 'positive',
      title: '近期记录状态平稳',
      summary: '近 7 天未发现需要特别警示的异常症状记录，继续保持规律记录有助于建立更准确的个人基线。',
      guidance: '如日常有任何新发不适（如尿痛、血尿或明显排尿费力），请及时补充记录并在必要时就医。',
      evidenceNote: '仅反映已录入记录，未记录期间不做健康推断。',
      isMedicalAlert: false,
    });
  }

  return insights;
}

export function computeTrendForecast(
  records: HealthRecord[],
  now: Date = new Date()
): TrendForecast {
  const REQUIRED_DAYS = 14;
  const globalDisclaimer =
    '行为趋势仅基于您个人近期已记录数据的统计波动区间，存在明显不确定性，不是精确预测，也不构成任何医学或疾病概率判断。漏记日期不会按“0次”补齐。';

  // Count distinct recorded days across last 90 days
  const last90Keys = new Set(getWindowDateKeys(90, now));
  const recent90 = records.filter((r) => last90Keys.has(r.dateKey));

  const distinctDays = new Set(recent90.map((r) => r.dateKey));
  const recordedDays = distinctDays.size;

  if (recordedDays < REQUIRED_DAYS) {
    return {
      sufficientData: false,
      recordedDays,
      requiredDays: REQUIRED_DAYS,
      waterTrend: {
        available: false,
        direction: 'stable',
        projectedDailyRangeMl: null,
        note: `还需累积至少 ${REQUIRED_DAYS - recordedDays} 个有效记录日后再生成饮水趋势区间。`,
      },
      urinationTrend: {
        available: false,
        direction: 'stable',
        projectedDailyRangeCount: null,
        note: `还需累积至少 ${REQUIRED_DAYS - recordedDays} 个有效记录日后再生成排尿频次区间。`,
      },
      ejaculationRhythm: {
        available: false,
        intervalRangeDays: null,
        daysSinceLast: null,
        uncertaintyNote: '数据尚不充分，暂不生成排精节奏区间参考。',
        medicalBoundaryNote:
          '医学上没有统一的“正常排精周期”，个体差异极大且会随压力、作息、伴侣关系自然变化。',
      },
      globalDisclaimer,
    };
  }

  // Group hydration and urination by recorded day (chronological)
  const waterByDay = new Map<string, number>();
  const urinByDay = new Map<string, number>();
  for (const r of recent90) {
    if (r.type === 'hydration') {
      waterByDay.set(r.dateKey, (waterByDay.get(r.dateKey) ?? 0) + r.amountMl);
    } else if (r.type === 'urination') {
      urinByDay.set(r.dateKey, (urinByDay.get(r.dateKey) ?? 0) + 1);
    }
  }

  const waterEntries = Array.from(waterByDay.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  const urinEntries = Array.from(urinByDay.entries()).sort((a, b) => a[0].localeCompare(b[0]));

  // Hydration trend
  let waterTrend: TrendForecast['waterTrend'] = {
    available: false,
    direction: 'stable',
    projectedDailyRangeMl: null,
    note: '有效饮水记录日不足 10 天，暂不估计区间。',
  };
  if (waterEntries.length >= 10) {
    const recentVals = waterEntries.slice(-14).map(([, v]) => v);
    const sorted = [...recentVals].sort((a, b) => a - b);
    const p25 = Math.round(quantile(sorted, 0.25));
    const p75 = Math.round(quantile(sorted, 0.75));
    const half = Math.floor(recentVals.length / 2);
    const earlierAvg = recentVals.slice(0, half).reduce((a, b) => a + b, 0) / half;
    const laterAvg = recentVals.slice(half).reduce((a, b) => a + b, 0) / (recentVals.length - half);
    const diffRatio = earlierAvg > 0 ? (laterAvg - earlierAvg) / earlierAvg : 0;
    const direction = diffRatio > 0.08 ? 'up' : diffRatio < -0.08 ? 'down' : 'stable';
    waterTrend = {
      available: true,
      direction,
      projectedDailyRangeMl: [p25, p75],
      note:
        direction === 'up'
          ? '近期已记录日的饮水量呈温和上升趋势，未来一周惯性区间供参考。'
          : direction === 'down'
            ? '近期已记录日的饮水量略有回落，可根据尿液颜色与体感灵活调整。'
            : '近期饮水习惯总体较平稳，预计仍落在您的个人常规波动区间内。',
    };
  }

  // Urination frequency trend
  let urinationTrend: TrendForecast['urinationTrend'] = {
    available: false,
    direction: 'stable',
    projectedDailyRangeCount: null,
    note: '有效排尿记录日不足 10 天，暂不估计区间。',
  };
  if (urinEntries.length >= 10) {
    const recentVals = urinEntries.slice(-14).map(([, v]) => v);
    const sorted = [...recentVals].sort((a, b) => a - b);
    const p25 = round1(quantile(sorted, 0.25));
    const p75 = round1(quantile(sorted, 0.75));
    const half = Math.floor(recentVals.length / 2);
    const earlierAvg = recentVals.slice(0, half).reduce((a, b) => a + b, 0) / half;
    const laterAvg = recentVals.slice(half).reduce((a, b) => a + b, 0) / (recentVals.length - half);
    const diff = laterAvg - earlierAvg;
    const direction = diff > 0.8 ? 'up' : diff < -0.8 ? 'down' : 'stable';
    urinationTrend = {
      available: true,
      direction,
      projectedDailyRangeCount: [p25, p75],
      note:
        direction === 'up'
          ? '近期单日排尿次数略有增加，建议结合饮水量、气温和是否伴随尿急/尿痛综合观察。'
          : direction === 'down'
            ? '近期单日排尿次数略有减少，可留意饮水量与尿色变化。'
            : '近期排尿频次在您的个人常态区间内自然波动。',
    };
  }

  // Ejaculation rhythm (requires >= 5 events spanning >= 14 days)
  const ejacs = recent90
    .filter((r): r is EjaculationRecord => r.type === 'ejaculation')
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp));

  let ejaculationRhythm: TrendForecast['ejaculationRhythm'] = {
    available: false,
    intervalRangeDays: null,
    daysSinceLast:
      ejacs.length > 0 ? round1(daysBetweenIso(ejacs[ejacs.length - 1].timestamp, now.toISOString())) : null,
    uncertaintyNote: `排精记录需满 5 次且跨度满 14 天才展示个人历史间隔区间（当前 ${ejacs.length} 次）。`,
    medicalBoundaryNote:
      '重要说明：医学上不存在固定或统一的“正常排精周期”。频率因人而异，受精力、情绪、作息、伴侣关系等影响而自然波动。',
  };

  if (ejacs.length >= 5) {
    const span = daysBetweenIso(ejacs[0].timestamp, ejacs[ejacs.length - 1].timestamp);
    if (span >= 14) {
      const intervals: number[] = [];
      for (let i = 1; i < ejacs.length; i += 1) {
        intervals.push(daysBetweenIso(ejacs[i - 1].timestamp, ejacs[i].timestamp));
      }
      const sorted = [...intervals].sort((a, b) => a - b);
      const p25 = round1(quantile(sorted, 0.25));
      const p75 = round1(quantile(sorted, 0.75));
      ejaculationRhythm = {
        available: true,
        intervalRangeDays: [p25, p75],
        daysSinceLast: round1(daysBetweenIso(ejacs[ejacs.length - 1].timestamp, now.toISOString())),
        uncertaintyNote:
          '该区间仅表示您近期历史记录的四分位间隔范围（P25–P75），实际节奏随时可能变化，存在较高不确定性。',
        medicalBoundaryNote:
          '重要说明：医学上不存在固定或统一的“正常排精周期”。此参考绝非健康标准或应达成的频率目标，请完全以个人舒适度为准。',
      };
    }
  }

  return {
    sufficientData: true,
    recordedDays,
    requiredDays: REQUIRED_DAYS,
    waterTrend,
    urinationTrend,
    ejaculationRhythm,
    globalDisclaimer,
  };
}

export interface HabitObservation {
  habit: DailyHabitTag;
  label: string;
  withHabitDays: number;
  withoutHabitDays: number;
  avgNocturiaWith: number;
  avgNocturiaWithout: number;
  deltaNocturia: number;
  summary: string;
}

/**
 * Compares personal nocturia averages on recorded urination days WITH vs WITHOUT a lifestyle habit.
 * Strictly requires >= 3 recorded days in each group and never treats missing days as 0.
 */
export function computeHabitCorrelations(
  records: HealthRecord[],
  checkins: DailyCheckin[]
): HabitObservation[] {
  const nocturiaByRecordedDay = new Map<string, number>();
  for (const r of records) {
    if (r.type !== 'urination') continue;
    nocturiaByRecordedDay.set(
      r.dateKey,
      (nocturiaByRecordedDay.get(r.dateKey) ?? 0) + (r.isNocturia ? 1 : 0)
    );
  }

  const checkinMap = new Map(checkins.map((c) => [c.dateKey, c]));
  const sharedDates = Array.from(nocturiaByRecordedDay.keys()).filter((dk) => checkinMap.has(dk));
  if (sharedDates.length < 6) return [];

  const targetHabits: DailyHabitTag[] = [
    'caffeine_late',
    'alcohol',
    'stay_up_late',
    'sedentary',
    'spicy',
    'exercise',
  ];

  const results: HabitObservation[] = [];
  for (const habit of targetHabits) {
    const withVals: number[] = [];
    const withoutVals: number[] = [];
    for (const dk of sharedDates) {
      const c = checkinMap.get(dk)!;
      const noct = nocturiaByRecordedDay.get(dk)!;
      if (c.habits.includes(habit)) withVals.push(noct);
      else withoutVals.push(noct);
    }

    if (withVals.length < 3 || withoutVals.length < 3) continue;
    const avgWith = round1(withVals.reduce((a, b) => a + b, 0) / withVals.length);
    const avgWithout = round1(withoutVals.reduce((a, b) => a + b, 0) / withoutVals.length);
    const delta = round1(avgWith - avgWithout);

    const label = HABIT_LABELS[habit];
    const summary =
      delta >= 0.3
        ? `在标注「${label}」的 ${withVals.length} 天里，有记录日均夜尿约 ${avgWith} 次，高于未标注日（${avgWithout} 次）。`
        : delta <= -0.3
          ? `在标注「${label}」的 ${withVals.length} 天里，有记录日均夜尿约 ${avgWith} 次，低于未标注日（${avgWithout} 次）。`
          : `「${label}」对您个人夜尿次数暂无明显差异（${avgWith} vs ${avgWithout} 次）。`;

    results.push({
      habit,
      label,
      withHabitDays: withVals.length,
      withoutHabitDays: withoutVals.length,
      avgNocturiaWith: avgWith,
      avgNocturiaWithout: avgWithout,
      deltaNocturia: delta,
      summary,
    });
  }

  return results.sort((a, b) => Math.abs(b.deltaNocturia) - Math.abs(a.deltaNocturia));
}
