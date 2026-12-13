import {
  CLARITY_LABELS,
  DRINK_TYPE_LABELS,
  EJACULATION_CONTEXT_LABELS,
  EJACULATION_SYMPTOM_LABELS,
  FOAM_LABELS,
  URINATION_SYMPTOM_LABELS,
  URINE_COLOR_SCALE,
  type HealthRecord,
  type UserGoals,
} from '../types/health';
import { computeWindowStats, type StatsWindow } from './analytics';
import { formatDateCN, formatTimeShort } from './date';

function escapeCsvCell(val: string | number | boolean | undefined): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildRecordsCsv(records: HealthRecord[]): string {
  const header = [
    '日期',
    '时间',
    '类型',
    '水量/尿量(ml)',
    '颜色/饮品/场景',
    '清澈度',
    '泡沫',
    '是否夜尿',
    '症状标签',
    '备注',
  ];

  const colorMap = new Map(URINE_COLOR_SCALE.map((c) => [c.id, `${c.code}-${c.label}`]));

  const rows = [...records]
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .map((r) => {
      if (r.type === 'urination') {
        return [
          r.dateKey,
          formatTimeShort(r.timestamp),
          '排尿',
          r.volumeMl,
          colorMap.get(r.color) ?? r.color,
          CLARITY_LABELS[r.clarity],
          FOAM_LABELS[r.foam],
          r.isNocturia ? '是' : '否',
          r.symptoms.map((s) => URINATION_SYMPTOM_LABELS[s]).join(' / '),
          r.note ?? '',
        ];
      }
      if (r.type === 'hydration') {
        return [
          r.dateKey,
          formatTimeShort(r.timestamp),
          '饮水',
          r.amountMl,
          DRINK_TYPE_LABELS[r.drinkType],
          '',
          '',
          '',
          '',
          r.note ?? '',
        ];
      }
      return [
        r.dateKey,
        formatTimeShort(r.timestamp),
        '排精',
        '',
        EJACULATION_CONTEXT_LABELS[r.context],
        '',
        '',
        '',
        r.symptoms.map((s) => EJACULATION_SYMPTOM_LABELS[s]).join(' / '),
        r.note ?? '',
      ];
    });

  // Add UTF-8 BOM for Excel on Windows
  return `\uFEFF${[header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n')}`;
}

export function buildDoctorSummaryText(
  records: HealthRecord[],
  windowDays: StatsWindow,
  goals: UserGoals
): string {
  const stats = computeWindowStats(records, windowDays, goals);
  const symptomEntries = Object.entries(stats.symptomCounts);
  const symptomSummary =
    symptomEntries.length > 0
      ? symptomEntries
          .map(([k, v]) => {
            if (k.startsWith('ejac_')) {
              const key = k.replace('ejac_', '') as keyof typeof EJACULATION_SYMPTOM_LABELS;
              return `${EJACULATION_SYMPTOM_LABELS[key] ?? k}（${v}次）`;
            }
            const key = k as keyof typeof URINATION_SYMPTOM_LABELS;
            return `${URINATION_SYMPTOM_LABELS[key] ?? k}（${v}次）`;
          })
          .join('、')
      : '无明显异常症状记录';

  const lines = [
    `【个人泌尿与生殖健康记录摘要（近 ${windowDays} 天）】`,
    `生成日期：${formatDateCN(new Date().toISOString().slice(0, 10))}`,
    `数据覆盖：共 ${stats.totalRecordedDays} / ${windowDays} 天有记录（未记录日期不按零值统计）`,
    `----------------------------------------`,
    `1. 排尿情况（有效记录 ${stats.urinationRecordedDays} 天）：`,
    `   - 有记录日均排尿次数：${stats.avgDailyUrinationCount ?? '数据不足'} 次/日`,
    `   - 有记录日均排尿总量：${stats.avgDailyUrineVolumeMl ?? '数据不足'} ml/日`,
    `   - 有记录日均夜尿次数：${stats.avgNocturiaOnRecordedDays ?? '数据不足'} 次/夜`,
    `   - 久不消散泡沫记录：${stats.persistentFoamCount} 次`,
    `2. 饮水情况（有效记录 ${stats.hydrationRecordedDays} 天）：`,
    `   - 有记录日均饮水量：${stats.avgDailyWaterMl ?? '数据不足'} ml/日（个人目标 ${goals.dailyWaterMl} ml）`,
    `3. 排精记录：`,
    `   - 窗口内记录次数：${stats.ejaculationEventCount} 次${stats.ejaculationMedianIntervalDays ? `（个人历史间隔中位数约 ${stats.ejaculationMedianIntervalDays} 天）` : ''}`,
    `4. 症状与异常观察：`,
    `   - ${symptomSummary}`,
    `----------------------------------------`,
    `说明：本摘要由用户本地记录自动汇总，仅作就诊沟通参考，不构成医疗诊断。`,
  ];

  return lines.join('\n');
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
