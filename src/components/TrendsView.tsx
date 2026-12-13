import React, { useMemo, useState } from 'react';
import { BarChart3, Info, Sparkles } from 'lucide-react';
import {
  URINE_COLOR_SCALE,
  type DailyCheckin,
  type HealthRecord,
  type UserGoals,
} from '../types/health';
import {
  computeHabitCorrelations,
  computePersonalBaseline,
  computeWindowStats,
  type StatsWindow,
} from '../utils/analytics';
import { TrendChart } from './TrendChart';

interface TrendsViewProps {
  records: HealthRecord[];
  checkins: DailyCheckin[];
  goals: UserGoals;
  privacyBlur: boolean;
}

const WINDOWS: StatsWindow[] = [7, 30, 90];

export const TrendsView: React.FC<TrendsViewProps> = ({
  records,
  checkins,
  goals,
  privacyBlur,
}) => {
  const [windowDays, setWindowDays] = useState<StatsWindow>(30);

  const stats = useMemo(
    () => computeWindowStats(records, windowDays, goals),
    [records, windowDays, goals]
  );
  const baseline = useMemo(() => computePersonalBaseline(records), [records]);
  const habitObs = useMemo(
    () => computeHabitCorrelations(records, checkins),
    [records, checkins]
  );

  const totalColorLogs = Object.values(stats.colorDistribution).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">统计与个人基线</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            所有均值仅按有记录日计算，未记录日期绝不按 0 计入
          </p>
        </div>

        {/* 7 / 30 / 90 Window Switcher */}
        <div
          className="inline-flex rounded-2xl bg-slate-100 p-1 dark:bg-slate-800"
          role="tablist"
          aria-label="统计时间窗口"
        >
          {WINDOWS.map((w) => (
            <button
              key={w}
              type="button"
              role="tab"
              aria-selected={windowDays === w}
              onClick={() => setWindowDays(w)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                windowDays === w
                  ? 'bg-white text-teal-700 shadow-xs dark:bg-slate-900 dark:text-teal-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              近 {w} 天
            </button>
          ))}
        </div>
      </div>

      {/* Coverage Banner */}
      <div className="glass-card flex items-center justify-between rounded-2xl px-4 py-3 text-xs">
        <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
          <Info className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          有效记录覆盖率
        </span>
        <span className="font-semibold text-slate-900 dark:text-slate-100">
          {stats.totalRecordedDays} / {stats.windowDays} 天（{Math.round(stats.coverageRate * 100)}%）
        </span>
      </div>

      {/* KPI Grid */}
      <section aria-label="核心统计指标" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="glass-card rounded-3xl p-4">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">有记录日均饮水</p>
          <p className={`mt-1 text-xl font-bold tabular-nums text-sky-700 dark:text-sky-300 ${privacyBlur ? 'privacy-blur' : ''}`}>
            {stats.avgDailyWaterMl !== null ? `${stats.avgDailyWaterMl} ml` : '—'}
          </p>
          <p className="mt-1 text-[10px] text-slate-400">
            {stats.hydrationRecordedDays} 天有记录 · 达标 {stats.goalMetWaterDays} 天
          </p>
        </div>

        <div className="glass-card rounded-3xl p-4">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">有记录日均排尿</p>
          <p className={`mt-1 text-xl font-bold tabular-nums text-teal-700 dark:text-teal-300 ${privacyBlur ? 'privacy-blur' : ''}`}>
            {stats.avgDailyUrinationCount !== null ? `${stats.avgDailyUrinationCount} 次` : '—'}
          </p>
          <p className="mt-1 text-[10px] text-slate-400">
            日均尿量约 {stats.avgDailyUrineVolumeMl ?? '—'} ml
          </p>
        </div>

        <div className="glass-card rounded-3xl p-4">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">有记录日均夜尿</p>
          <p className={`mt-1 text-xl font-bold tabular-nums text-indigo-700 dark:text-indigo-300 ${privacyBlur ? 'privacy-blur' : ''}`}>
            {stats.avgNocturiaOnRecordedDays !== null ? `${stats.avgNocturiaOnRecordedDays} 次` : '—'}
          </p>
          <p className="mt-1 text-[10px] text-slate-400">
            目标关注阈值 ≤ {goals.nocturiaMaxPerNight} 次
          </p>
        </div>

        <div className="glass-card rounded-3xl p-4">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">窗口内排精记录</p>
          <p className={`mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100 ${privacyBlur ? 'privacy-blur' : ''}`}>
            {stats.ejaculationEventCount} 次
          </p>
          <p className="mt-1 text-[10px] text-slate-400">
            {stats.ejaculationMedianIntervalDays !== null
              ? `间隔中位数 ${stats.ejaculationMedianIntervalDays} 天`
              : '个人节奏无固定标准'}
          </p>
        </div>
      </section>

      {/* Trend Charts */}
      <TrendChart
        title="每日饮水量趋势"
        unit="ml"
        points={stats.series.map((d) => ({ dateKey: d.dateKey, value: d.waterMl }))}
        accentColor="#0284c7"
        goalLine={goals.dailyWaterMl}
        goalLabel={`目标 ${goals.dailyWaterMl}ml`}
        baselineBand={baseline.waterMl ? [baseline.waterMl.p25, baseline.waterMl.p75] : null}
        privacyBlur={privacyBlur}
      />

      <TrendChart
        title="每日排尿次数与夜尿趋势"
        unit="次"
        points={stats.series.map((d) => ({
          dateKey: d.dateKey,
          value: d.urinationCount,
          secondaryValue: d.nocturiaCount,
        }))}
        accentColor="#0f766e"
        secondaryColor="#6366f1"
        secondaryLabel="夜尿"
        baselineBand={
          baseline.urinationCount
            ? [baseline.urinationCount.p25, baseline.urinationCount.p75]
            : null
        }
        privacyBlur={privacyBlur}
      />

      <TrendChart
        title="每日最高尿色等级变化（1 透明 → 8 异常）"
        unit="级"
        points={stats.series.map((d) => ({
          dateKey: d.dateKey,
          value: d.maxColorSeverity,
        }))}
        accentColor="#d97706"
        goalLine={4}
        goalLabel="常规浅黄线(4级)"
        privacyBlur={privacyBlur}
      />

      {/* Urine Color Distribution */}
      <section className="glass-card rounded-3xl p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            尿液颜色分布（近 {windowDays} 天）
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">共 {totalColorLogs} 次排尿</span>
        </div>
        {totalColorLogs === 0 ? (
          <p className="py-4 text-center text-xs text-slate-500 dark:text-slate-400">
            暂无排尿颜色记录
          </p>
        ) : (
          <div className={`space-y-2 ${privacyBlur ? 'privacy-blur' : ''}`}>
            {URINE_COLOR_SCALE.filter((c) => stats.colorDistribution[c.id] > 0).map((c) => {
              const count = stats.colorDistribution[c.id];
              const pct = Math.round((count / totalColorLogs) * 100);
              return (
                <div key={c.id} className="flex items-center gap-3 text-xs">
                  <span
                    className="h-4 w-4 shrink-0 rounded-full border border-slate-300"
                    style={{ backgroundColor: c.swatchHex }}
                  />
                  <span className="w-24 shrink-0 text-slate-700 dark:text-slate-300">
                    {c.code}·{c.label}
                  </span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: c.alertLevel === 'warning' ? '#f43f5e' : '#0f766e',
                      }}
                    />
                  </div>
                  <span className="w-16 text-right tabular-nums text-slate-500 dark:text-slate-400">
                    {count}次 ({pct}%)
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Personal Baseline Card */}
      <section className="glass-card rounded-3xl p-5">
        <div className="mb-3 flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-teal-600 dark:text-teal-400" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              个人基线（与自己的常态相比）
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              基于您自身历史有效记录日的中位数与四分位区间（P25–P75），不套用僵化人群标准
            </p>
          </div>
        </div>

        {!baseline.readyForUrinaryHydration ? (
          <div className="rounded-2xl bg-slate-50 p-4 text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
            <p>
              当前已累积 <strong>{baseline.urinaryDaysCount}</strong> 个排尿记录日、
              <strong>{baseline.hydrationDaysCount}</strong> 个饮水记录日。任一类别满{' '}
              <strong>{baseline.urinaryDaysRequired} 天</strong>后将自动建立个人基线。
            </p>
          </div>
        ) : (
          <div className={`grid grid-cols-1 gap-3 sm:grid-cols-3 ${privacyBlur ? 'privacy-blur' : ''}`}>
            <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800/60">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">饮水个人常态区间</p>
              <p className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
                {baseline.waterMl
                  ? `${Math.round(baseline.waterMl.p25)}–${Math.round(baseline.waterMl.p75)} ml`
                  : '记录不足 7 天'}
              </p>
              {baseline.waterMl && (
                <p className="mt-0.5 text-[10px] text-slate-400">
                  中位数 {Math.round(baseline.waterMl.median)} ml（样本 {baseline.waterMl.sampleSize} 天）
                </p>
              )}
            </div>

            <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800/60">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">排尿频次个人常态</p>
              <p className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
                {baseline.urinationCount
                  ? `${baseline.urinationCount.p25}–${baseline.urinationCount.p75} 次/日`
                  : '记录不足 7 天'}
              </p>
              {baseline.urinationCount && (
                <p className="mt-0.5 text-[10px] text-slate-400">
                  中位数 {baseline.urinationCount.median} 次 · 夜尿中位数 {baseline.nocturiaCount?.median ?? 0} 次
                </p>
              )}
            </div>

            <div className="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800/60">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">排精历史间隔参考</p>
              <p className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
                {baseline.ejaculationIntervalDays
                  ? `${baseline.ejaculationIntervalDays.p25}–${baseline.ejaculationIntervalDays.p75} 天`
                  : `还需 ${Math.max(0, baseline.ejaculationIntervalsRequired - baseline.ejaculationIntervalsCount)} 段间隔`}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-400">
                仅为个人历史习惯，医学上无固定正常周期
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Lifestyle Habit Correlation Observations (Meiyou-style personal pattern report) */}
      <section className="glass-card rounded-3xl p-5">
        <div className="mb-3 flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-teal-600 dark:text-teal-400" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              生活习惯与夜尿关联观察（个人历史对比）
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              对比您自己“有/无某项生活习惯”记录日的夜尿均值，仅作生活复盘，非医学诊断
            </p>
          </div>
        </div>

        {habitObs.length === 0 ? (
          <p className="rounded-2xl bg-white/50 p-4 text-xs text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
            当某项生活习惯（如晚间茶/咖啡、熬夜、饮酒、运动）的“有记录日”和“无记录日”各累积满 3 天后，系统将自动呈现个人习惯关联观察。
          </p>
        ) : (
          <div className={`space-y-2.5 ${privacyBlur ? 'privacy-blur' : ''}`}>
            {habitObs.slice(0, 4).map((obs) => (
              <div
                key={obs.habit}
                className="rounded-2xl bg-white/55 p-3.5 text-xs dark:bg-slate-800/55"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {obs.label}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      obs.deltaNocturia >= 0.3
                        ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                        : obs.deltaNocturia <= -0.3
                          ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                          : 'bg-slate-500/15 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    夜尿差值 {obs.deltaNocturia > 0 ? `+${obs.deltaNocturia}` : obs.deltaNocturia} 次/夜
                  </span>
                </div>
                <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-300">
                  {obs.summary}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
