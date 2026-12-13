import React from 'react';
import { Sparkles, Check } from 'lucide-react';
import {
  ENERGY_LABELS,
  HABIT_LABELS,
  SLEEP_LABELS,
  type DailyCheckin,
  type DailyHabitTag,
  type EnergyLevel,
  type SleepQuality,
} from '../types/health';

interface DailyCheckinCardProps {
  dateKey: string;
  checkin?: DailyCheckin;
  privacyBlur: boolean;
  compact?: boolean;
  onChange: (next: DailyCheckin) => Promise<void>;
}

export const DailyCheckinCard: React.FC<DailyCheckinCardProps> = ({
  dateKey,
  checkin,
  privacyBlur,
  compact = false,
  onChange,
}) => {
  const current: DailyCheckin = checkin ?? {
    dateKey,
    habits: [],
    updatedAt: new Date().toISOString(),
  };

  const update = (patch: Partial<DailyCheckin>) => {
    void onChange({
      ...current,
      ...patch,
      dateKey,
      updatedAt: new Date().toISOString(),
    });
  };

  const toggleHabit = (tag: DailyHabitTag) => {
    const exists = current.habits.includes(tag);
    const nextHabits = exists
      ? current.habits.filter((h) => h !== tag)
      : [...current.habits, tag];
    update({ habits: nextHabits });
  };

  const hasAny = Boolean(current.energy || current.sleep || current.habits.length > 0);

  return (
    <section
      aria-label="当日身心与习惯轻打卡"
      className="glass-card space-y-3.5 rounded-3xl p-4"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {compact ? '当日状态与生活习惯' : '今日身心与习惯轻打卡'}
          </h2>
        </div>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          {hasAny ? '已自动本地保存' : '点选即可记录，无需打字'}
        </span>
      </div>

      {/* Energy */}
      <div className={privacyBlur ? 'privacy-blur' : ''}>
        <p className="mb-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          精力体感
        </p>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(ENERGY_LABELS) as EnergyLevel[]).map((k) => {
            const active = current.energy === k;
            return (
              <button
                key={k}
                type="button"
                aria-pressed={active}
                onClick={() => update({ energy: active ? undefined : k })}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'bg-teal-700 text-white shadow-xs dark:bg-teal-500 dark:text-slate-950'
                    : 'glass-pill text-slate-700 hover:text-teal-800 dark:text-slate-300'
                }`}
              >
                {ENERGY_LABELS[k]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Sleep */}
      <div className={privacyBlur ? 'privacy-blur' : ''}>
        <p className="mb-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          昨晚睡眠
        </p>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(SLEEP_LABELS) as SleepQuality[]).map((k) => {
            const active = current.sleep === k;
            return (
              <button
                key={k}
                type="button"
                aria-pressed={active}
                onClick={() => update({ sleep: active ? undefined : k })}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'bg-indigo-600 text-white shadow-xs dark:bg-indigo-400 dark:text-slate-950'
                    : 'glass-pill text-slate-700 hover:text-indigo-800 dark:text-slate-300'
                }`}
              >
                {SLEEP_LABELS[k]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Lifestyle Influence Tags */}
      <div className={privacyBlur ? 'privacy-blur' : ''}>
        <p className="mb-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          生活影响因子（用于个人夜尿/体感关联观察）
        </p>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(HABIT_LABELS) as DailyHabitTag[]).map((tag) => {
            const active = current.habits.includes(tag);
            const isPositive = tag === 'exercise';
            return (
              <button
                key={tag}
                type="button"
                aria-pressed={active}
                onClick={() => toggleHabit(tag)}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? isPositive
                      ? 'bg-emerald-600 text-white shadow-xs dark:bg-emerald-500 dark:text-slate-950'
                      : 'bg-amber-600 text-white shadow-xs dark:bg-amber-500 dark:text-slate-950'
                    : 'glass-pill text-slate-700 dark:text-slate-300'
                }`}
              >
                {active && <Check className="h-3 w-3" />}
                {HABIT_LABELS[tag]}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
