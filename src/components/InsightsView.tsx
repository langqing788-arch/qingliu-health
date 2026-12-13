import React, { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Compass,
  FileText,
  Info,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  Minus,
} from 'lucide-react';
import {
  HEALTH_KNOWLEDGE_ARTICLES,
  type HealthRecord,
  type UserGoals,
} from '../types/health';
import { type HealthInsight, type TrendForecast } from '../utils/analytics';
import { buildDoctorSummaryText, downloadTextFile } from '../utils/exportFormats';

interface InsightsViewProps {
  records: HealthRecord[];
  goals: UserGoals;
  insights: HealthInsight[];
  forecast: TrendForecast;
  privacyBlur: boolean;
}

export const InsightsView: React.FC<InsightsViewProps> = ({
  records,
  goals,
  insights,
  forecast,
  privacyBlur,
}) => {
  const [openArticleId, setOpenArticleId] = useState<string | null>(
    HEALTH_KNOWLEDGE_ARTICLES[0]?.id ?? null
  );
  const handleExportDoctorSummary = () => {
    const text = buildDoctorSummaryText(records, 30, goals);
    downloadTextFile(
      `qingliu-doctor-summary-${new Date().toISOString().slice(0, 10)}.txt`,
      text,
      'text/plain;charset=utf-8'
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">健康提示与趋势参考</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            以症状观察与就医安全边界为主，不做医疗诊断或疾病概率预测
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportDoctorSummary}
          className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-200"
        >
          <FileText className="h-3.5 w-3.5" />
          导出近 30 天就医摘要
        </button>
      </div>

      {/* Mandatory Medical Safety Boundary Box */}
      <section
        aria-label="医学安全边界声明"
        className="rounded-2xl border border-teal-200/90 bg-teal-50/70 p-4 text-xs leading-relaxed text-teal-950 dark:border-teal-900 dark:bg-teal-950/30 dark:text-teal-100"
      >
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" />
          <div className="space-y-1">
            <p className="font-semibold">安全边界与非诊断声明</p>
            <p>
              本工具仅用于个人日常记录、趋势整理与就医前信息准备，<strong>不提供医疗诊断、不替代医生面诊，也绝不预测任何具体疾病的患病概率</strong>。如出现血尿、血精、持续排尿痛/射精痛、排尿困难、发热伴腰痛等情况，请及时前往泌尿外科或男科就诊。
            </p>
          </div>
        </div>
      </section>

      {/* Symptom-first Health Insights */}
      <section aria-label="症状与习惯观察提示" className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          症状与日常观察提示
        </h2>

        {insights.length === 0 ? (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
            记录几条日常数据后，这里会基于您的症状与饮水/夜尿情况提供温和的观察提示。未记录期间不做假设。
          </div>
        ) : (
          insights.map((item) => {
            const styles = {
              urgent:
                'border-rose-200 bg-rose-50/90 text-rose-950 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-100',
              caution:
                'border-amber-200 bg-amber-50/90 text-amber-950 dark:border-amber-900/70 dark:bg-amber-950/35 dark:text-amber-100',
              observe:
                'border-sky-200 bg-sky-50/70 text-sky-950 dark:border-sky-900/70 dark:bg-sky-950/30 dark:text-sky-100',
              positive:
                'border-emerald-200 bg-emerald-50/70 text-emerald-950 dark:border-emerald-900/70 dark:bg-emerald-950/30 dark:text-emerald-100',
            }[item.severity];

            return (
              <article key={item.id} className={`rounded-2xl border p-4 ${styles}`}>
                <div className="flex items-start gap-2.5">
                  {item.severity === 'urgent' || item.severity === 'caution' ? (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : item.severity === 'positive' ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : (
                    <Info className="mt-0.5 h-4 w-4 shrink-0" />
                  )}
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold">{item.title}</h3>
                      {item.isMedicalAlert && (
                        <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                          建议就医评估
                        </span>
                      )}
                    </div>
                    <p className={`text-xs leading-relaxed ${privacyBlur ? 'privacy-blur' : ''}`}>
                      {item.summary}
                    </p>
                    <p className="text-xs leading-relaxed opacity-90">{item.guidance}</p>
                    <p className="text-[11px] opacity-75">{item.evidenceNote}</p>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </section>

      {/* Behavioral Trend Forecast (Gated by Data Sufficiency) */}
      <section
        aria-label="行为趋势参考（数据充分时显示）"
        className="glass-card rounded-3xl p-5"
      >
        <div className="mb-3 flex items-center gap-2">
          <Compass className="h-5 w-5 text-teal-600 dark:text-teal-400" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              行为趋势参考（区间估计）
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              仅在数据充分（≥ {forecast.requiredDays} 个有效记录日）时启用，明确呈现不确定性
            </p>
          </div>
        </div>

        {!forecast.sufficientData ? (
          <div className="space-y-3 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-200">
                数据充分度校验：暂未达到展示门槛
              </span>
              <span className="font-semibold tabular-nums text-teal-700 dark:text-teal-300">
                {forecast.recordedDays} / {forecast.requiredDays} 天
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
              <div
                className="h-full rounded-full bg-teal-600 transition-all"
                style={{
                  width: `${Math.min(100, Math.round((forecast.recordedDays / forecast.requiredDays) * 100))}%`,
                }}
              />
            </div>
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              为避免样本过少造成误导，系统在累积至少 {forecast.requiredDays} 个有效记录日前不会生成行为趋势区间。缺失日期不按 0 补齐。
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            <div className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${privacyBlur ? 'privacy-blur' : ''}`}>
              {/* Water Trend */}
              <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    未来一周饮水惯性区间
                  </span>
                  {forecast.waterTrend.direction === 'up' ? (
                    <TrendingUp className="h-4 w-4 text-sky-600" />
                  ) : forecast.waterTrend.direction === 'down' ? (
                    <TrendingDown className="h-4 w-4 text-amber-600" />
                  ) : (
                    <Minus className="h-4 w-4 text-slate-400" />
                  )}
                </div>
                <p className="mt-1.5 text-lg font-bold text-slate-900 dark:text-slate-100">
                  {forecast.waterTrend.projectedDailyRangeMl
                    ? `${forecast.waterTrend.projectedDailyRangeMl[0]}–${forecast.waterTrend.projectedDailyRangeMl[1]} ml/日`
                    : '饮水记录日不足'}
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  {forecast.waterTrend.note}
                </p>
              </div>

              {/* Urination Trend */}
              <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    未来一周排尿频次区间
                  </span>
                  {forecast.urinationTrend.direction === 'up' ? (
                    <TrendingUp className="h-4 w-4 text-teal-600" />
                  ) : forecast.urinationTrend.direction === 'down' ? (
                    <TrendingDown className="h-4 w-4 text-amber-600" />
                  ) : (
                    <Minus className="h-4 w-4 text-slate-400" />
                  )}
                </div>
                <p className="mt-1.5 text-lg font-bold text-slate-900 dark:text-slate-100">
                  {forecast.urinationTrend.projectedDailyRangeCount
                    ? `${forecast.urinationTrend.projectedDailyRangeCount[0]}–${forecast.urinationTrend.projectedDailyRangeCount[1]} 次/日`
                    : '排尿记录日不足'}
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  {forecast.urinationTrend.note}
                </p>
              </div>
            </div>

            {/* Ejaculation Rhythm Box with Explicit Non-Fixed Cycle Boundary */}
            <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/50 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/25">
              <p className="text-xs font-semibold text-indigo-950 dark:text-indigo-200">
                个人排精节奏历史区间（无固定正常周期）
              </p>
              <p className={`mt-1.5 text-base font-bold text-indigo-900 dark:text-indigo-100 ${privacyBlur ? 'privacy-blur' : ''}`}>
                {forecast.ejaculationRhythm.available && forecast.ejaculationRhythm.intervalRangeDays
                  ? `历史常见间隔：约 ${forecast.ejaculationRhythm.intervalRangeDays[0]}–${forecast.ejaculationRhythm.intervalRangeDays[1]} 天（距上次约 ${forecast.ejaculationRhythm.daysSinceLast ?? '—'} 天）`
                  : '排精样本尚不充分，暂不显示区间'}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-indigo-900/80 dark:text-indigo-200/80">
                {forecast.ejaculationRhythm.uncertaintyNote}
              </p>
              <p className="mt-1.5 rounded-xl bg-white/70 p-2.5 text-[11px] leading-relaxed text-slate-700 dark:bg-slate-900/70 dark:text-slate-300">
                {forecast.ejaculationRhythm.medicalBoundaryNote}
              </p>
            </div>

            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              {forecast.globalDisclaimer}
            </p>
          </div>
        )}
      </section>

      {/* Curated Health Knowledge Encyclopedia (Meiyou-style zero-social encyclopedia) */}
      <section aria-label="男性泌尿与生殖健康小百科" className="glass-card rounded-3xl p-5">
        <div className="mb-3 flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-teal-600 dark:text-teal-400" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              精选健康小百科（离线可读）
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              科学克制的日常观察参考，减少焦虑、明确何时该就医
            </p>
          </div>
        </div>

        <div className="space-y-2">
          {HEALTH_KNOWLEDGE_ARTICLES.map((art) => {
            const expanded = openArticleId === art.id;
            return (
              <div
                key={art.id}
                className="overflow-hidden rounded-2xl border border-white/60 bg-white/55 dark:border-white/10 dark:bg-slate-800/50"
              >
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setOpenArticleId(expanded ? null : art.id)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                >
                  <div className="min-w-0 flex-1">
                    <span className="mr-2 inline-block rounded-full bg-teal-500/15 px-2 py-0.5 text-[10px] font-semibold text-teal-800 dark:text-teal-300">
                      {art.tag}
                    </span>
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {art.title}
                    </span>
                  </div>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                      expanded ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {expanded && (
                  <div className="space-y-2 border-t border-white/50 px-4 py-3 text-xs leading-relaxed text-slate-600 dark:border-white/10 dark:text-slate-300">
                    <p className="font-medium text-slate-800 dark:text-slate-100">{art.summary}</p>
                    <ul className="list-disc space-y-1 pl-4">
                      {art.points.map((pt, idx) => (
                        <li key={idx}>{pt}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
