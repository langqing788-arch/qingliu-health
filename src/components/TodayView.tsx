import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Database,
  Droplets,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Sun,
} from 'lucide-react';
import {
  type DailyCheckin,
  type EjaculationRecord,
  type HealthRecord,
  type HydrationRecord,
  type RecordType,
  type UrinationRecord,
  type UserGoals,
} from '../types/health';
import { type HealthInsight } from '../utils/analytics';
import { daysBetweenIso, formatDateCN, toLocalDateKey } from '../utils/date';
import { DailyCheckinCard } from './DailyCheckinCard';
import { RecordRow } from './RecordRow';

interface TodayViewProps {
  records: HealthRecord[];
  checkins: DailyCheckin[];
  goals: UserGoals;
  insights: HealthInsight[];
  privacyBlur: boolean;
  onQuickAddWater: (amountMl: number) => Promise<void>;
  onSaveCheckin: (checkin: DailyCheckin) => Promise<void>;
  onOpenNewModal: (type: RecordType, dateKey?: string) => void;
  onEditRecord: (record: HealthRecord) => void;
  onDeleteRecord: (record: HealthRecord) => void;
  onLoadDemo: () => Promise<void>;
  onJumpInsights: () => void;
}

export const TodayView: React.FC<TodayViewProps> = ({
  records,
  checkins,
  goals,
  insights,
  privacyBlur,
  onQuickAddWater,
  onSaveCheckin,
  onOpenNewModal,
  onEditRecord,
  onDeleteRecord,
  onLoadDemo,
  onJumpInsights,
}) => {
  const [ringMode, setRingMode] = useState<'hydration' | 'rhythm'>('hydration');

  const now = new Date();
  const todayKey = toLocalDateKey(now);
  const hour = now.getHours();

  const todayRecords = records
    .filter((r) => r.dateKey === todayKey)
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  const todayCheckin = checkins.find((c) => c.dateKey === todayKey);

  const todayWater = todayRecords
    .filter((r): r is HydrationRecord => r.type === 'hydration')
    .reduce((sum, h) => sum + h.amountMl, 0);

  const todayUrinations = todayRecords.filter(
    (r): r is UrinationRecord => r.type === 'urination'
  );
  const todayNocturia = todayUrinations.filter((u) => u.isNocturia).length;
  const todayEjaculations = todayRecords.filter((r) => r.type === 'ejaculation').length;

  const daysSinceLastEjac = useMemo(() => {
    const ejacs = records
      .filter((r): r is EjaculationRecord => r.type === 'ejaculation')
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
    if (ejacs.length === 0) return null;
    return Math.floor(daysBetweenIso(ejacs[0].timestamp, now.toISOString()));
  }, [records]);

  const waterProgress = Math.min(
    100,
    Math.round((todayWater / Math.max(1, goals.dailyWaterMl)) * 100)
  );
  const urgentAlerts = insights.filter((i) => i.severity === 'urgent');

  // Time-of-day gentle contextual tip (Meiyou-style daily care)
  const contextualTip =
    hour < 10
      ? '早间贴士：晨起可先补充 250–300ml 温水，并留意晨尿颜色与泡沫状态。'
      : hour >= goals.eveningCutoffHour
        ? `晚间控水提示：已过 ${goals.eveningCutoffHour}:00，睡前 2 小时减少大量饮水与茶/咖啡有助于减少夜尿。`
        : todayWater < goals.dailyWaterMl * 0.5 && hour >= 14
          ? '午后补水提示：今日饮水尚未过半，建议少量多次补水，避免久坐憋尿。'
          : '日间观察：保持规律排尿与分次饮水，有新发不适随时一键打卡记录。';

  // Ring geometry
  const ringRadius = 74;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const rhythmRefMax = goals.ejaculationRhythmDaysMax ?? 7;
  const ringPct =
    ringMode === 'hydration'
      ? waterProgress
      : daysSinceLastEjac !== null
        ? Math.min(100, Math.round((daysSinceLastEjac / Math.max(1, rhythmRefMax)) * 100))
        : 0;
  const dashOffset = ringCircumference * (1 - ringPct / 100);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-end justify-between">
        <div>
          <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
            {formatDateCN(todayKey)}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            今日健康概览
          </h1>
        </div>
        <span className="glass-pill inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-teal-800 dark:text-teal-200">
          <ShieldCheck className="h-3.5 w-3.5" />
          本地隐私
        </span>
      </div>

      {/* Urgent Red-Flag Banner */}
      {urgentAlerts.length > 0 && (
        <div
          role="alert"
          className="rounded-3xl border border-rose-300/80 bg-rose-50/90 p-4 text-rose-950 backdrop-blur-md dark:border-rose-800/70 dark:bg-rose-950/60 dark:text-rose-100"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
            <div className="flex-1">
              <h2 className="text-sm font-semibold">{urgentAlerts[0].title}</h2>
              <p className="mt-1 text-xs leading-relaxed opacity-90">{urgentAlerts[0].guidance}</p>
              <button
                type="button"
                onClick={onJumpInsights}
                className="mt-2 text-xs font-semibold text-rose-700 underline underline-offset-2 dark:text-rose-300"
              >
                查看全部症状提示与就医摘要导出 →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Meiyou-Inspired Liquid Glass Interactive Hero Ring */}
      <section
        aria-label="今日状态大圆环"
        className="glass-hero relative overflow-hidden rounded-[32px] p-5 text-white"
      >
        <div className="flex items-center justify-between">
          <span className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-medium backdrop-blur-xs">
            {ringMode === 'hydration' ? '水合与泌尿状态环' : '个人排精节奏观察环'}
          </span>
          <button
            type="button"
            onClick={() => setRingMode((m) => (m === 'hydration' ? 'rhythm' : 'hydration'))}
            className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-medium text-white/95 transition hover:bg-white/25"
          >
            <RefreshCw className="h-3 w-3" />
            切换视图
          </button>
        </div>

        {/* Center Circular Ring */}
        <div className="my-4 flex flex-col items-center justify-center">
          <button
            type="button"
            onClick={() => setRingMode((m) => (m === 'hydration' ? 'rhythm' : 'hydration'))}
            aria-label="点击切换饮水环与个人节奏环"
            className="relative flex h-44 w-44 items-center justify-center rounded-full focus-visible:outline-white"
          >
            <svg viewBox="0 0 180 180" className="h-full w-full -rotate-90">
              <circle
                cx="90"
                cy="90"
                r={ringRadius}
                fill="none"
                stroke="rgba(255,255,255,0.2)"
                strokeWidth="12"
              />
              <circle
                cx="90"
                cy="90"
                r={ringRadius}
                fill="none"
                stroke="rgba(255,255,255,0.92)"
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={dashOffset}
                className="transition-all duration-500 ease-out"
              />
            </svg>

            <div className={`absolute inset-0 flex flex-col items-center justify-center text-center ${privacyBlur ? 'privacy-blur' : ''}`}>
              {ringMode === 'hydration' ? (
                <>
                  <span className="text-[11px] text-teal-100">今日饮水</span>
                  <span className="mt-0.5 text-3xl font-bold tabular-nums tracking-tight">
                    {todayWater}
                  </span>
                  <span className="text-xs text-teal-100/90">
                    / {goals.dailyWaterMl} ml ({waterProgress}%)
                  </span>
                  <span className="mt-1.5 rounded-full bg-white/18 px-2.5 py-0.5 text-[10px] font-medium">
                    排尿 {todayUrinations.length} 次 · 夜尿 {todayNocturia} 次
                  </span>
                </>
              ) : (
                <>
                  <span className="text-[11px] text-teal-100">距上次排精</span>
                  <span className="mt-0.5 text-3xl font-bold tabular-nums tracking-tight">
                    {daysSinceLastEjac !== null ? `${daysSinceLastEjac} 天` : '暂无'}
                  </span>
                  <span className="mt-1 max-w-[120px] text-[10px] leading-tight text-teal-100/90">
                    无固定正常周期，以个人舒适为准
                  </span>
                </>
              )}
            </div>
          </button>
        </div>

        {/* Quick Thumb-Friendly Action Pills */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => onQuickAddWater(250)}
            className="flex items-center justify-center gap-1 rounded-2xl bg-white/20 py-2.5 text-xs font-semibold text-white backdrop-blur-xs transition hover:bg-white/30 active:scale-[0.98]"
          >
            <Plus className="h-3.5 w-3.5" />
            喝水 250ml
          </button>
          <button
            type="button"
            onClick={() => onOpenNewModal('urination', todayKey)}
            className="flex items-center justify-center gap-1 rounded-2xl bg-white py-2.5 text-xs font-bold text-teal-800 shadow-xs transition hover:bg-teal-50 active:scale-[0.98]"
          >
            <Activity className="h-3.5 w-3.5" />
            记排尿
          </button>
          <button
            type="button"
            onClick={() => onOpenNewModal('ejaculation', todayKey)}
            className="flex items-center justify-center gap-1 rounded-2xl bg-white/20 py-2.5 text-xs font-semibold text-white backdrop-blur-xs transition hover:bg-white/30 active:scale-[0.98]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            记排精
          </button>
        </div>
      </section>

      {/* Time-of-Day Contextual Care Strip */}
      <div className="glass-card flex items-start gap-2.5 rounded-2xl px-4 py-3 text-xs text-slate-700 dark:text-slate-200">
        <Sun className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
        <p className="leading-relaxed">{contextualTip}</p>
      </div>

      {/* 3-Card Quick Overview */}
      <section aria-label="今日三项数据" className="grid grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => onOpenNewModal('urination', todayKey)}
          className="glass-card flex flex-col items-center justify-center gap-1 rounded-3xl p-3.5 text-center transition active:scale-[0.98]"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-teal-500/15 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
            <Activity className="h-4 w-4" />
          </span>
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">排尿/夜尿</span>
          <span className={`text-[11px] text-slate-500 dark:text-slate-400 ${privacyBlur ? 'privacy-blur' : ''}`}>
            {todayUrinations.length} 次 / 夜 {todayNocturia}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onOpenNewModal('hydration', todayKey)}
          className="glass-card flex flex-col items-center justify-center gap-1 rounded-3xl p-3.5 text-center transition active:scale-[0.98]"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300">
            <Droplets className="h-4 w-4" />
          </span>
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">自定义饮水</span>
          <span className={`text-[11px] text-slate-500 dark:text-slate-400 ${privacyBlur ? 'privacy-blur' : ''}`}>
            {todayWater} ml
          </span>
        </button>

        <button
          type="button"
          onClick={() => onOpenNewModal('ejaculation', todayKey)}
          className="glass-card flex flex-col items-center justify-center gap-1 rounded-3xl p-3.5 text-center transition active:scale-[0.98]"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300">
            <Sparkles className="h-4 w-4" />
          </span>
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">排精记录</span>
          <span className={`text-[11px] text-slate-500 dark:text-slate-400 ${privacyBlur ? 'privacy-blur' : ''}`}>
            今日 {todayEjaculations} 次
          </span>
        </button>
      </section>

      {/* Meiyou-Style Daily Body & Habit Light Check-in */}
      <DailyCheckinCard
        dateKey={todayKey}
        checkin={todayCheckin}
        privacyBlur={privacyBlur}
        onChange={onSaveCheckin}
      />

      {/* Empty Welcome + Demo Data Option */}
      {records.length === 0 && (
        <div className="glass-card rounded-3xl border-dashed border-teal-400/60 p-5 text-center">
          <Database className="mx-auto h-7 w-7 text-teal-600 dark:text-teal-400" />
          <h2 className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            欢迎使用清流健康（液态玻璃离线 PWA）
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            无社交、不强制注册、所有数据 100% 存于当前设备 IndexedDB。您可以直接开始打卡，或加载 24 天模拟示例数据预览趋势图、个人基线、习惯关联与预测门控（随时可清除）。
          </p>
          <button
            type="button"
            onClick={onLoadDemo}
            className="glass-hero mt-3 rounded-2xl px-4 py-2 text-xs font-semibold text-white"
          >
            加载 24 天示例数据体验
          </button>
        </div>
      )}

      {/* Today Timeline */}
      <section aria-label="今日时间线">
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            今日记录明细 ({todayRecords.length})
          </h2>
        </div>
        {todayRecords.length === 0 ? (
          <div className="glass-card rounded-3xl p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            今天还没有事件记录。点击上方大圆环下方的按钮即可秒记，也可前往「日历」补录历史日期。
          </div>
        ) : (
          <div className="space-y-2.5">
            {todayRecords.map((rec) => (
              <RecordRow
                key={rec.id}
                record={rec}
                privacyBlur={privacyBlur}
                onEdit={onEditRecord}
                onDelete={onDeleteRecord}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
